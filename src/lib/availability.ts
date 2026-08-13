import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { DayKey } from "@/lib/week";

export type ShiftAvailability = {
  morning: boolean;
  evening: boolean;
  double: boolean;
};

export type WorkerAvailability = {
  name: string;
  responded: boolean;
  availability: Record<DayKey, ShiftAvailability>;
};

export type AvailabilityResult =
  | {
      status: "ready";
      week: string;
      workers: WorkerAvailability[];
      loadedAt: string;
    }
  | {
      status: "error" | "unconfigured" | "unauthorized";
      message: string;
    };

type FormsShift = { b?: unknown; e?: unknown; d?: unknown };
type FormsEmployee = {
  name?: unknown;
  avail?: Partial<Record<DayKey, FormsShift>>;
};

const DAY_KEYS: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function emptyAvailability(): Record<DayKey, ShiftAvailability> {
  return Object.fromEntries(
    DAY_KEYS.map((day) => [day, { morning: false, evening: false, double: false }])
  ) as Record<DayKey, ShiftAvailability>;
}

function normalizedName(value: unknown): string {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

function responseToAvailability(
  avail: FormsEmployee["avail"]
): Record<DayKey, ShiftAvailability> {
  const result = emptyAvailability();
  for (const day of DAY_KEYS) {
    result[day] = {
      morning: avail?.[day]?.b === true,
      evening: avail?.[day]?.e === true,
      double: avail?.[day]?.d === true,
    };
  }
  return result;
}

/**
 * Reads the manager's private Google Forms responses and returns only the
 * minimal display data needed by the availability screen.
 */
export async function getWorkerAvailability(): Promise<AvailabilityResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "unauthorized",
      message: "החיבור למערכת הסתיים. יש להיכנס מחדש.",
    };
  }

  const scriptUrl = process.env.FORMS_SCRIPT_URL;
  const sharedSecret = process.env.FORMS_SHARED_SECRET;
  if (!scriptUrl || !sharedSecret || scriptUrl.includes("example.com")) {
    return {
      status: "unconfigured",
      message: "החיבור לטופס הזמינות עדיין לא הוגדר. יש לפנות למי שהקים את המערכת.",
    };
  }

  try {
    const responsesUrl = new URL(scriptUrl);
    responsesUrl.searchParams.set("action", "responses");
    responsesUrl.searchParams.set("secret", sharedSecret);

    const [rosterResult, response] = await Promise.all([
      supabase
        .from("employees")
        .select("full_name")
        .eq("is_active", true)
        .order("full_name"),
      fetch(responsesUrl, {
        cache: "no-store",
        signal: AbortSignal.timeout(60_000),
      }),
    ]);

    if (rosterResult.error || !response.ok) {
      return {
        status: "error",
        message: "לא הצלחנו לטעון את הזמינות כרגע. נסו שוב בעוד רגע.",
      };
    }

    const raw = (await response.json()) as {
      ok?: unknown;
      week?: unknown;
      employees?: unknown;
    };

    if (raw.ok !== true || !Array.isArray(raw.employees)) {
      return {
        status: "error",
        message: "הטופס החזיר תשובה לא תקינה. נסו לעדכן את הטופס ולפתוח שוב.",
      };
    }

    const responseByName = new Map<string, FormsEmployee>();
    for (const item of raw.employees) {
      if (!item || typeof item !== "object") continue;
      const employee = item as FormsEmployee;
      const name = normalizedName(employee.name);
      if (name) responseByName.set(name, employee);
    }

    const rosterNames = (rosterResult.data ?? [])
      .map((employee) => normalizedName(employee.full_name))
      .filter(Boolean);

    const workers: WorkerAvailability[] = rosterNames.map((name) => {
      const submitted = responseByName.get(name);
      responseByName.delete(name);
      return {
        name,
        responded: Boolean(submitted),
        availability: responseToAvailability(submitted?.avail),
      };
    });

    // Do not silently hide a submitted response if the employee was made
    // inactive after the form was created.
    for (const [name, submitted] of responseByName) {
      workers.push({
        name,
        responded: true,
        availability: responseToAvailability(submitted.avail),
      });
    }

    return {
      status: "ready",
      week: normalizedName(raw.week),
      workers,
      loadedAt: new Date().toISOString(),
    };
  } catch {
    return {
      status: "error",
      message: "לא הצלחנו להתחבר לטופס הזמינות. בדקו את החיבור לאינטרנט ונסו שוב.",
    };
  }
}
