"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ROLES, type Role } from "@/lib/types";

export type ActionResult = {
  success: boolean;
  error?: string;
};

type ParsedEmployee = {
  full_name: string;
  role_priority_1: Role;
  role_priority_2: Role | null;
  role_priority_3: Role | null;
  is_active: boolean;
};

function parseRole(value: FormDataEntryValue | null): Role | null {
  const str = String(value ?? "");
  return (ROLES as readonly string[]).includes(str) ? (str as Role) : null;
}

function parseEmployeeForm(
  formData: FormData
): { ok: true; data: ParsedEmployee } | { ok: false; error: string } {
  const full_name = String(formData.get("full_name") ?? "").trim();
  if (!full_name) {
    return { ok: false, error: "יש למלא שם מלא" };
  }

  const role_priority_1 = parseRole(formData.get("role_priority_1"));
  if (!role_priority_1) {
    return { ok: false, error: "יש לבחור תפקיד בעדיפות ראשונה" };
  }

  const role_priority_2 = parseRole(formData.get("role_priority_2"));
  const role_priority_3 = parseRole(formData.get("role_priority_3"));

  const chosen = [role_priority_1, role_priority_2, role_priority_3].filter(
    (r): r is Role => r !== null
  );
  if (new Set(chosen).size !== chosen.length) {
    return { ok: false, error: "לא ניתן לבחור את אותו תפקיד פעמיים" };
  }

  return {
    ok: true,
    data: {
      full_name,
      role_priority_1,
      role_priority_2,
      role_priority_3,
      is_active: formData.get("is_active") === "on",
    },
  };
}

export async function createEmployee(
  formData: FormData
): Promise<ActionResult> {
  const parsed = parseEmployeeForm(formData);
  if (!parsed.ok) return { success: false, error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.from("employees").insert(parsed.data);

  if (error) {
    return { success: false, error: "שמירת העובד נכשלה. נסו שוב." };
  }

  revalidatePath("/employees");
  return { success: true };
}

export async function updateEmployee(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  if (!id) return { success: false, error: "עובד לא נמצא" };

  const parsed = parseEmployeeForm(formData);
  if (!parsed.ok) return { success: false, error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("employees")
    .update(parsed.data)
    .eq("id", id);

  if (error) {
    return { success: false, error: "עדכון העובד נכשל. נסו שוב." };
  }

  revalidatePath("/employees");
  return { success: true };
}

export async function setEmployeeActive(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  if (!id) return { success: false, error: "עובד לא נמצא" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("employees")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) {
    return { success: false, error: "עדכון הסטטוס נכשל. נסו שוב." };
  }

  revalidatePath("/employees");
  return { success: true };
}

export async function deleteEmployee(id: string): Promise<ActionResult> {
  if (!id) return { success: false, error: "עובד לא נמצא" };

  const supabase = await createClient();
  const { error } = await supabase.from("employees").delete().eq("id", id);

  if (error) {
    return { success: false, error: "מחיקת העובד נכשלה. נסו שוב." };
  }

  revalidatePath("/employees");
  return { success: true };
}
