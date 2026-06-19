// ימי השבוע במפתחות המשמשים את השיבוץ (sun..sat) + שם עברי
export const DAY_KEYS = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
] as const;

export type DayKey = (typeof DAY_KEYS)[number];

export const DAY_NAMES_HE: Record<DayKey, string> = {
  sun: "ראשון",
  mon: "שני",
  tue: "שלישי",
  wed: "רביעי",
  thu: "חמישי",
  fri: "שישי",
  sat: "שבת",
};

export type WeekDay = {
  key: DayKey;
  /** שם היום בעברית, למשל "ראשון" */
  name: string;
  /** תאריך קצר DD/MM */
  date: string;
  /** תווית מלאה לשורת הטופס, למשל "ראשון 21/06" */
  label: string;
};

/**
 * מחזיר את 7 ימי השבוע הקרוב (ראשון עד שבת).
 * label = טווח התאריכים (DD/MM-DD/MM), days = פירוט יום-יום.
 */
export function upcomingWeekDates(from = new Date()): {
  label: string;
  days: WeekDay[];
} {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  // היום הקרוב שהוא ראשון (0). אם היום ראשון - השבוע הזה.
  const offset = (7 - d.getDay()) % 7;
  const sunday = new Date(d);
  sunday.setDate(d.getDate() + offset);

  const fmt = (x: Date) =>
    `${String(x.getDate()).padStart(2, "0")}/${String(
      x.getMonth() + 1
    ).padStart(2, "0")}`;

  const days: WeekDay[] = DAY_KEYS.map((key, i) => {
    const x = new Date(sunday);
    x.setDate(sunday.getDate() + i);
    const date = fmt(x);
    const name = DAY_NAMES_HE[key];
    return { key, name, date, label: `${name} ${date}` };
  });

  const end = new Date(sunday);
  end.setDate(sunday.getDate() + 6);
  return { label: `${fmt(sunday)}-${fmt(end)}`, days };
}
