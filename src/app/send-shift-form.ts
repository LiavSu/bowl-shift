"use server";

import { createClient } from "@/lib/supabase/server";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8MB

export type SendResult = {
  success: boolean;
  error?: string;
};

type ActiveEmployee = {
  id: string;
  full_name: string;
  role_priority_1: string;
  role_priority_2: string | null;
  role_priority_3: string | null;
};

/** רשימת עובדים קריאה ל-AI: שם — עדיפות 1 / 2 / 3 */
function buildEmployeesText(employees: ActiveEmployee[]): string {
  if (employees.length === 0) return "אין עובדים פעילים.";
  const lines = employees.map((e) => {
    const prios = [e.role_priority_1, e.role_priority_2, e.role_priority_3]
      .map((p) => p ?? "—")
      .join(" / ");
    return `- ${e.full_name} — עדיפויות תפקיד: ${prios}`;
  });
  return `סה""כ ${employees.length} עובדים פעילים.\n${lines.join("\n")}`;
}

export async function sendShiftForm(formData: FormData): Promise<SendResult> {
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

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) {
    return { success: false, error: "לא התקבלה תמונה. נסו לצלם שוב." };
  }
  if (image.size > MAX_IMAGE_BYTES) {
    return { success: false, error: "התמונה גדולה מדי. נסו לצלם שוב." };
  }

  const { data: employees, error: dbError } = await supabase
    .from("employees")
    .select("id, full_name, role_priority_1, role_priority_2, role_priority_3")
    .eq("is_active", true)
    .order("full_name");

  if (dbError) {
    return { success: false, error: "שגיאה בשליפת רשימת העובדים. נסו שוב." };
  }

  const activeEmployees = (employees ?? []) as ActiveEmployee[];
  const buffer = Buffer.from(await image.arrayBuffer());

  // JSON: התמונה כ-base64 (Make יפענח ל-binary), העובדים כטקסט מוכן + JSON
  const payload = {
    image_base64: buffer.toString("base64"),
    mime_type: image.type || "image/jpeg",
    sent_at: new Date().toISOString(),
    employees_count: activeEmployees.length,
    employees_text: buildEmployeesText(activeEmployees),
    employees_json: activeEmployees,
  };

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(60_000),
    });

    if (!response.ok) {
      return {
        success: false,
        error: `השליחה נכשלה (קוד ${response.status}). נסו שוב.`,
      };
    }
  } catch {
    return {
      success: false,
      error: "לא ניתן היה להתחבר ליעד השליחה. בדקו את החיבור לאינטרנט ונסו שוב.",
    };
  }

  return { success: true };
}
