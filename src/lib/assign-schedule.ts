import type { Assignments, RoleKey, DayKey } from "./build-schedule-xlsx";

// מבנה הקלט מ-Claude: לכל עובד - עדיפויות תפקיד + זמינות (✓) לכל יום/משמרת
export type ShiftAvail = { b?: boolean; e?: boolean; d?: boolean };
export type EmployeeInput = {
  name: string;
  priorities?: string[];
  avail?: Partial<Record<DayKey, ShiftAvail>>;
};
export type ExtractedData = {
  week?: string;
  employees?: EmployeeInput[];
};

const ALL_DAYS: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

type Shift = "b" | "e";
type SlotSpec = { role: string; shift: Shift; days: DayKey[] };

// מיפוי כל שורת תבנית: איזה תפקיד, איזו משמרת, ובאילו ימים מאיישים
const SLOTS: Record<RoleKey, SlotSpec> = {
  delpek_boker: { role: "דלפק", shift: "b", days: ALL_DAYS },
  cafeteria_boker: { role: "קפיטריה", shift: "b", days: ALL_DAYS },
  delpek_erev: { role: "דלפק", shift: "e", days: ALL_DAYS },
  cafeteria_erev: { role: "קפיטריה", shift: "e", days: ALL_DAYS },
  meltzar_boker: { role: "מלצר", shift: "b", days: ["fri", "sat"] },
  meltzar_bowling: { role: "מלצר", shift: "e", days: ALL_DAYS },
  piccolo: { role: "פיקולו", shift: "e", days: ALL_DAYS },
  mitbach: { role: "מטבח", shift: "e", days: ALL_DAYS },
  laser_boker: { role: "לייזר", shift: "b", days: ["fri", "sat"] },
  laser_erev: { role: "לייזר", shift: "e", days: ALL_DAYS },
};

// סדר איוש: התפקידים החשובים מאוישים קודם, מלצר אחרון (מותר להישאר ריק אם אין עובדים)
const ROLE_FILL_ORDER = ["דלפק", "קפיטריה", "לייזר", "מטבח", "פיקולו", "מלצר"];

const SLOT_KEYS = (Object.keys(SLOTS) as RoleKey[]).sort((a, b) => {
  const ra = ROLE_FILL_ORDER.indexOf(SLOTS[a].role);
  const rb = ROLE_FILL_ORDER.indexOf(SLOTS[b].role);
  if (ra !== rb) return ra - rb;
  // אותו תפקיד: בוקר לפני ערב (סדר דטרמיניסטי)
  if (SLOTS[a].shift !== SLOTS[b].shift) return SLOTS[a].shift === "b" ? -1 : 1;
  return 0;
});

function norm(s: unknown): string {
  return String(s ?? "").trim();
}

/** האם תפקיד מסוים נמצא בעדיפויות העובד (התאמה גמישה למשל "מלצר/ית") */
function priorityRank(priorities: string[], role: string): number {
  for (let i = 0; i < priorities.length; i++) {
    const p = priorities[i];
    if (p === role || p.includes(role) || role.includes(p)) return i;
  }
  return -1;
}

/**
 * שיבוץ דטרמיניסטי: עובד משובץ למשבצת רק אם סימן זמינות למשמרת,
 * התפקיד נמצא בעדיפויות שלו, והוא לא כבר משובץ באותו יום+משמרת.
 * בין מועמדים שווים - מי שעדיפות התפקיד גבוהה יותר, ואז מי שפחות עמוס.
 */
export function assignSchedule(data: ExtractedData): {
  week: string;
  assignments: Assignments;
} {
  const employees = (data.employees ?? [])
    .map((e) => ({
      name: norm(e.name),
      priorities: (e.priorities ?? []).map(norm).filter(Boolean),
      avail: e.avail ?? {},
    }))
    .filter((e) => e.name);

  const load: Record<string, number> = {};
  for (const e of employees) load[e.name] = 0;
  // עובד תפוס פר יום+משמרת
  const taken: Record<string, Set<string>> = {};
  const takenKey = (day: DayKey, shift: Shift) => `${day}_${shift}`;
  // מי כבר משובץ באיזשהי משמרת באותו יום (כדי להימנע ממשמרת כפולה)
  const workingDay: Record<string, Set<string>> = {};

  const assignments: Assignments = {};

  for (const slotKey of SLOT_KEYS) {
    const spec = SLOTS[slotKey];
    assignments[slotKey] = {};
    for (const day of spec.days) {
      const tk = takenKey(day, spec.shift);
      taken[tk] = taken[tk] ?? new Set();
      const wd = (workingDay[day] = workingDay[day] ?? new Set());

      const candidates = employees.filter((e) => {
        const av = e.avail[day];
        // סימון "כפולה" כולל זמינות גם לבוקר וגם לערב.
        const available = av?.d || (spec.shift === "b" ? av?.b : av?.e);
        if (!available) return false;
        if (priorityRank(e.priorities, spec.role) < 0) return false;
        if (taken[tk].has(e.name)) return false;
        // שיבוץ שני באותו יום מותר רק לעובד שסימן במפורש "כפולה".
        if (wd.has(e.name) && av?.d !== true) return false;
        return true;
      });

      if (candidates.length === 0) continue;

      candidates.sort((a, b) => {
        // משמרת כפולה רק אם אין ברירה: מי שכבר עובד היום נדחק לסוף
        const da = wd.has(a.name) ? 1 : 0;
        const db = wd.has(b.name) ? 1 : 0;
        if (da !== db) return da - db;
        const ra = priorityRank(a.priorities, spec.role);
        const rb = priorityRank(b.priorities, spec.role);
        if (ra !== rb) return ra - rb; // עדיפות גבוהה (אינדקס נמוך) קודם
        if (load[a.name] !== load[b.name]) return load[a.name] - load[b.name];
        return a.name.localeCompare(b.name, "he");
      });

      const chosen = candidates[0];
      assignments[slotKey]![day] = chosen.name;
      taken[tk].add(chosen.name);
      wd.add(chosen.name);
      load[chosen.name] += 1;
    }
  }

  return { week: norm(data.week), assignments };
}
