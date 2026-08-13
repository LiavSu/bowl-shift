"use server";

import { createClient } from "@/lib/supabase/server";
import { upcomingWeekDates } from "@/lib/week";

export type CreateFormResult = {
  success: boolean;
  formUrl?: string;
  weekLabel?: string;
  error?: string;
};

export type BuildScheduleResult = {
  success: boolean;
  error?: string;
};

/**
 * יוצר/מעדכן את טופס ההגשה ב-Google Forms (דרך ה-Apps Script):
 * רשימת העובדים הפעילים מ-Supabase + תאריכי השבוע הקרוב.
 * מחזיר קישור לשיתוף. הטופס עצמו נשאר קבוע - רק תוכנו מתעדכן בכל שבוע.
 */
export async function createAvailabilityForm(): Promise<CreateFormResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "אין הרשאה. יש להתחבר מחדש." };
  }

  const scriptUrl = process.env.FORMS_SCRIPT_URL;
  if (!scriptUrl || scriptUrl.includes("example.com")) {
    return {
      success: false,
      error: "כתובת שירות הטפסים עדיין לא הוגדרה במערכת (FORMS_SCRIPT_URL).",
    };
  }

  const { data: employees, error: dbError } = await supabase
    .from("employees")
    .select("full_name")
    .eq("is_active", true)
    .order("full_name");

  if (dbError) {
    return { success: false, error: "שגיאה בשליפת רשימת העובדים. נסו שוב." };
  }

  const names = (employees ?? []).map((e) => e.full_name as string);
  if (names.length === 0) {
    return {
      success: false,
      error: "אין עובדים פעילים. הוסיפו עובדים לפני יצירת הטופס.",
    };
  }

  const { label, days } = upcomingWeekDates();

  try {
    const response = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "build",
        secret: process.env.FORMS_SHARED_SECRET ?? "",
        week: label,
        days: days.map((d) => ({ key: d.key, label: d.label })),
        employees: names,
      }),
      // Apps Script יכול להגיב באיטיות בקריאה ראשונה
      signal: AbortSignal.timeout(60_000),
    });

    if (!response.ok) {
      return {
        success: false,
        error: `יצירת הטופס נכשלה (קוד ${response.status}). נסו שוב.`,
      };
    }

    const data = (await response.json()) as {
      ok?: boolean;
      formUrl?: string;
      error?: string;
    };
    if (!data.ok || !data.formUrl) {
      return {
        success: false,
        error: data.error ?? "שירות הטפסים החזיר תשובה לא תקינה.",
      };
    }

    return { success: true, formUrl: data.formUrl, weekLabel: label };
  } catch {
    return {
      success: false,
      error: "לא ניתן היה להתחבר לשירות הטפסים. בדקו את החיבור ונסו שוב.",
    };
  }
}

/**
 * מפעיל את אוטומציית בניית הסידור (Make): Make קורא את תשובות הטופס,
 * בונה את קובצי הסידור והזמינות ושולח אותם במייל. כאן רק נשלח אות הפעלה.
 */
export async function buildSchedule(): Promise<BuildScheduleResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "אין הרשאה. יש להתחבר מחדש." };
  }

  const webhookUrl = process.env.WEBHOOK_URL;
  if (!webhookUrl || webhookUrl.includes("example.com")) {
    return {
      success: false,
      error: "כתובת ה-Webhook עדיין לא הוגדרה במערכת (WEBHOOK_URL).",
    };
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "build_schedule",
        triggered_at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!response.ok) {
      return {
        success: false,
        error: `הבקשה נכשלה (קוד ${response.status}). נסו שוב.`,
      };
    }
  } catch {
    return {
      success: false,
      error: "לא ניתן היה להתחבר לאוטומציה. בדקו את החיבור ונסו שוב.",
    };
  }

  return { success: true };
}
