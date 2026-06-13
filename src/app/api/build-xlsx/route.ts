import { NextResponse } from "next/server";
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
