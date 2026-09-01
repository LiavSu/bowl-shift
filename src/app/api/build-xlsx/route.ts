import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  buildScheduleXlsx,
  buildScheduleHtml,
  type ScheduleData,
} from "@/lib/build-schedule-xlsx";
import { assignSchedule, type ExtractedData } from "@/lib/assign-schedule";
import {
  availabilityFilename,
  buildAvailabilityXlsx,
  type AvailabilityWorkbookData,
} from "@/lib/build-availability-xlsx";
import {
  availabilityPdfFilename,
  buildAvailabilityPdf,
} from "@/lib/build-availability-pdf";
import type { WorkerAvailability } from "@/lib/availability";
import { DAY_KEYS, type DayKey } from "@/lib/week";

export const runtime = "nodejs";

// מאובטח בסוד משותף כדי שרק ה-Webhook שלנו יוכל לקרוא
function authorized(req: Request): boolean {
  const secret = process.env.BUILD_XLSX_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  return req.headers.get("x-build-secret") === secret;
}

function normName(s: unknown): string {
  return String(s ?? "").trim().replace(/\s+/g, " ");
}

/** נרמול עברי לצורך התאמה מטושטשת: הסרת ניקוד, איחוד אותיות סופיות, ללא רווחים */
function hebNorm(s: unknown): string {
  return String(s ?? "")
    .replace(/[֑-ׇ]/g, "") // ניקוד וטעמים
    .replace(/ך/g, "כ")
    .replace(/ם/g, "מ")
    .replace(/ן/g, "נ")
    .replace(/ף/g, "פ")
    .replace(/ץ/g, "צ")
    .replace(/["'`.\-]/g, "")
    .replace(/\s+/g, "")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

type RosterEntry = { name: string; hnorm: string; priorities: string[] };

function availabilityFor(
  employee: NonNullable<ExtractedData["employees"]>[number] | undefined
): WorkerAvailability["availability"] {
  return Object.fromEntries(
    DAY_KEYS.map((day) => {
      const shift = employee?.avail?.[day as DayKey];
      return [
        day,
        {
          morning: shift?.b === true,
          evening: shift?.e === true,
          double: shift?.d === true,
        },
      ];
    })
  ) as WorkerAvailability["availability"];
}

function buildAvailabilityData(
  week: string,
  employees: NonNullable<ExtractedData["employees"]>,
  roster: RosterEntry[]
): AvailabilityWorkbookData {
  const responseByName = new Map<string, (typeof employees)[number]>();
  for (const employee of employees) {
    const name = normName(employee.name);
    if (name) responseByName.set(name, employee);
  }

  const rosterNames = roster.length
    ? roster.map((employee) => employee.name)
    : Array.from(responseByName.keys());
  const workers: WorkerAvailability[] = rosterNames.map((name) => {
    const response = responseByName.get(name);
    responseByName.delete(name);
    return {
      name,
      responded: Boolean(response),
      availability: availabilityFor(response),
    };
  });

  // תשובה של עובד שהושבת אחרי יצירת הטופס עדיין צריכה להופיע בקובץ.
  for (const [name, response] of responseByName) {
    workers.push({
      name,
      responded: true,
      availability: availabilityFor(response),
    });
  }

  return {
    week: normName(week),
    workers,
    loadedAt: new Date().toISOString(),
  };
}

/**
 * שולף את רשימת העובדים הסמכותית מ-Supabase (שם + עדיפויות תפקיד).
 * ריק אם אין service key.
 */
async function fetchRosterFromSupabase(): Promise<RosterEntry[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return [];

  const supabase = createSupabaseClient(url, key, {
    auth: { persistSession: false },
  });
  const { data } = await supabase
    .from("employees")
    .select("full_name, role_priority_1, role_priority_2, role_priority_3")
    .eq("is_active", true);

  return (data ?? []).map((e) => ({
    name: normName(e.full_name),
    hnorm: hebNorm(e.full_name),
    priorities: [e.role_priority_1, e.role_priority_2, e.role_priority_3].filter(
      (p): p is string => Boolean(p)
    ),
  }));
}

/**
 * מתאים שם שה-AI קרא לעובד אמיתי ברשימה - קודם התאמה מדויקת, אחרת מטושטשת
 * (סבילה לטעות קריאה של אות-שתיים). מחזיר את רשומת העובד או null.
 */
function matchEmployee(read: string, roster: RosterEntry[]): RosterEntry | null {
  const target = hebNorm(read);
  if (!target) return null;

  const exact = roster.find((r) => r.hnorm === target);
  if (exact) return exact;

  // הכלה (שם פרטי בלבד מול שם מלא וכד')
  const contained = roster.filter(
    (r) => r.hnorm.includes(target) || target.includes(r.hnorm)
  );
  if (contained.length === 1) return contained[0];

  // מרחק עריכה - מקבלים עד ~רבע מאורך השם (לפחות 1, לכל היותר 2)
  let best: RosterEntry | null = null;
  let bestDist = Infinity;
  for (const r of roster) {
    const d = levenshtein(target, r.hnorm);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  if (best) {
    const tol = Math.min(2, Math.max(1, Math.floor(best.hnorm.length / 4)));
    if (bestDist <= tol) return best;
  }
  return null;
}

export async function POST(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let raw: ExtractedData & Partial<ScheduleData>;
  try {
    // עמיד גם אם המקור עטף ב-```json ... ```
    const text = (await req.text())
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();
    raw = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  // שני מצבים: זמינות גולמית (employees) -> שיבוץ דטרמיניסטי, או assignments מוכן
  let data: ScheduleData;
  let availabilityData: AvailabilityWorkbookData | undefined;
  if (raw && Array.isArray(raw.employees)) {
    // השמות והעדיפויות הסמכותיים מגיעים מ-Supabase, לא ממה ש-Claude קרא.
    // התאמה מטושטשת מונעת "נפילה שקטה" של עובד בגלל טעות קריאה באות אחת.
    const roster = await fetchRosterFromSupabase();
    if (roster.length > 0) {
      for (const emp of raw.employees) {
        const match = matchEmployee(emp.name, roster);
        if (match) {
          emp.name = match.name; // שם קנוני לתצוגה בשיבוץ
          emp.priorities = match.priorities;
        }
      }
    }
    data = assignSchedule(raw);
    availabilityData = buildAvailabilityData(data.week, raw.employees, roster);
  } else if (raw && raw.assignments) {
    data = { week: raw.week ?? "", assignments: raw.assignments };
  } else {
    return NextResponse.json(
      { error: "missing employees or assignments" },
      { status: 400 }
    );
  }

  try {
    const xlsx = await buildScheduleXlsx(data);
    const availabilityXlsx = availabilityData
      ? await buildAvailabilityXlsx(availabilityData)
      : undefined;
    const availabilityPdf = availabilityData
      ? await buildAvailabilityPdf(availabilityData)
      : undefined;
    const html = buildScheduleHtml(data);
    return NextResponse.json({
      filename: "שיבוץ-משמרות.xlsx",
      week: data.week,
      xlsx_base64: xlsx.toString("base64"),
      // Keep the existing Make field names so the current email scenario sends
      // the print-ready PDF without requiring a mapping change.
      availability_filename: availabilityData
        ? availabilityPdfFilename(availabilityData.week)
        : undefined,
      availability_xlsx_base64: availabilityPdf?.toString("base64"),
      availability_pdf_filename: availabilityData
        ? availabilityPdfFilename(availabilityData.week)
        : undefined,
      availability_pdf_base64: availabilityPdf?.toString("base64"),
      availability_excel_filename: availabilityData
        ? availabilityFilename(availabilityData.week)
        : undefined,
      availability_excel_base64: availabilityXlsx?.toString("base64"),
      html,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "build failed", detail: String(err) },
      { status: 500 }
    );
  }
}
