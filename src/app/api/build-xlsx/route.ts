import { NextResponse } from "next/server";
import {
  buildScheduleXlsx,
  buildScheduleHtml,
  type ScheduleData,
} from "@/lib/build-schedule-xlsx";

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

  let body: ScheduleData;
  try {
    // עמיד גם אם המקור עטף ב-```json ... ```
    const raw = (await req.text())
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();
    body = JSON.parse(raw) as ScheduleData;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || !body.assignments) {
    return NextResponse.json(
      { error: "missing assignments" },
      { status: 400 }
    );
  }

  try {
    const [xlsx, html] = await Promise.all([
      buildScheduleXlsx(body),
      Promise.resolve(buildScheduleHtml(body)),
    ]);
    return NextResponse.json({
      filename: "שיבוץ-משמרות.xlsx",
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
