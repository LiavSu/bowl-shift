import { createClient } from "@/lib/supabase/server";
import {
  buildAvailabilityFormXlsx,
  upcomingWeekDates,
} from "@/lib/build-availability-form-xlsx";

export const runtime = "nodejs";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response("unauthorized", { status: 401 });
  }

  const { data: employees } = await supabase
    .from("employees")
    .select("full_name")
    .eq("is_active", true)
    .order("full_name");

  const names = (employees ?? []).map((e) => e.full_name as string);
  const { label, days } = upcomingWeekDates();
  const xlsx = await buildAvailabilityFormXlsx(names, label, days);

  return new Response(new Uint8Array(xlsx), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="availability-form.xlsx"`,
    },
  });
}
