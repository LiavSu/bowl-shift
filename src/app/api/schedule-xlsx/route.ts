import { NextResponse } from "next/server";
import { assignSchedule, type EmployeeInput } from "@/lib/assign-schedule";
import { getWorkerAvailability } from "@/lib/availability";
import {
  buildScheduleXlsx,
  scheduleFilename,
  type DayKey,
} from "@/lib/build-schedule-xlsx";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY_KEYS: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export async function GET() {
  const availability = await getWorkerAvailability();

  if (availability.status !== "ready") {
    const status = availability.status === "unauthorized" ? 401 : 503;
    return NextResponse.json({ error: availability.message }, { status });
  }

  try {
    const supabase = await createClient();
    const { data: roster, error } = await supabase
      .from("employees")
      .select("full_name, role_priority_1, role_priority_2, role_priority_3")
      .eq("is_active", true);

    if (error) {
      return NextResponse.json(
        { error: "לא הצלחנו לטעון את תפקידי העובדים. נסו שוב." },
        { status: 503 }
      );
    }

    const prioritiesByName = new Map(
      (roster ?? []).map((employee) => [
        String(employee.full_name).trim(),
        [
          employee.role_priority_1,
          employee.role_priority_2,
          employee.role_priority_3,
        ].filter((role): role is string => Boolean(role)),
      ])
    );

    const employees: EmployeeInput[] = availability.workers.map((worker) => ({
      name: worker.name,
      priorities: prioritiesByName.get(worker.name) ?? [],
      avail: Object.fromEntries(
        DAY_KEYS.map((day) => [
          day,
          {
            b: worker.availability[day].morning,
            e: worker.availability[day].evening,
            d: worker.availability[day].double,
          },
        ])
      ),
    }));

    const schedule = assignSchedule({ week: availability.week, employees });
    const file = await buildScheduleXlsx(schedule);
    const filename = scheduleFilename(availability.week);

    return new Response(new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="schedule.xlsx"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "יצירת קובץ הסידור נכשלה. נסו שוב." },
      { status: 500 }
    );
  }
}
