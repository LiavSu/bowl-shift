import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  buildScheduleXlsx,
  buildScheduleHtml,
  type ScheduleData,
} from "@/lib/build-schedule-xlsx";
import { assignSchedule, type ExtractedData } from "@/lib/assign-schedule";

export const runtime = "nodejs";

// מאובטח בסוד משותף כדי שרק ה-Webhook שלנו יוכל לקרוא
function authorized(req: Request): boolean {
  const secret = process.env.BUILD_XLSX_SECRET;
  if (!secret) return true; // אם לא הוגדר סוד - לא חוסמים (סביבת פיתוח)
  return req.headers.get("x-build-secret") === secret;
}

function normName(s: unknown): string {
  return String(s ?? "").trim().replace(/\s+/g, " ");
}

/**
 * שולף את העדיפויות הסמכותיות מ-Supabase (לפי העדפות המנהל).
 * מחזיר מפה: שם עובד -> מערך תפקידים. ריק אם אין service key.
 */
async function fetchPrioritiesFromSupabase(): Promise<Map<string, string[]>> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const map = new Map<string, string[]>();
  if (!url || !key) return map;

  const supabase = createSupabaseClient(url, key, {
    auth: { persistSession: false },
  });
  const { data } = await supabase
    .from("employees")
    .select("full_name, role_priority_1, role_priority_2, role_priority_3")
    .eq("is_active", true);

  for (const e of data ?? []) {
    const priorities = [
      e.role_priority_1,
      e.role_priority_2,
      e.role_priority_3,
    ].filter((p): p is string => Boolean(p));
    map.set(normName(e.full_name), priorities);
  }
  return map;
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
  if (raw && Array.isArray(raw.employees)) {
    // התפקידים הסמכותיים מגיעים מ-Supabase, לא ממה ש-Claude קרא
    const prefMap = await fetchPrioritiesFromSupabase();
    if (prefMap.size > 0) {
      for (const emp of raw.employees) {
        const fromDb = prefMap.get(normName(emp.name));
        if (fromDb) emp.priorities = fromDb;
      }
    }
    data = assignSchedule(raw);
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
    const html = buildScheduleHtml(data);
    return NextResponse.json({
      filename: "שיבוץ-משמרות.xlsx",
      week: data.week,
      xlsx_base64: xlsx.toString("base64"),
      html,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "build failed", detail: String(err) },
      { status: 500 }
    );
  }
}
