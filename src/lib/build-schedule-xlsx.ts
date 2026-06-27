import path from "node:path";
import ExcelJS from "exceljs";

const TEMPLATE_PATH = path.join(
  process.cwd(),
  "templates",
  "סידור-ריק-תבנית.xlsx"
);

// עמודות הימים בתבנית (RTL): ראשון מימין (I) עד שבת (C)
const DAY_COLUMNS = {
  sun: "I",
  mon: "H",
  tue: "G",
  wed: "F",
  thu: "E",
  fri: "D",
  sat: "C",
} as const;

export type DayKey = keyof typeof DAY_COLUMNS;

// כל שורת תפקיד/משמרת והתא העליון שלה בתבנית
const ROLE_ROWS = {
  delpek_boker: { row: 5, label: "דלפק בוקר" },
  cafeteria_boker: { row: 6, label: "קפיטריה בוקר" },
  delpek_erev: { row: 8, label: "דלפק ערב" },
  cafeteria_erev: { row: 10, label: "קפיטריה ערב" },
  meltzar_boker: { row: 12, label: "מלצר/ית בוקר" },
  meltzar_bowling: { row: 14, label: "מלצר/ית באולינג" },
  piccolo: { row: 16, label: "פיקולו" },
  mitbach: { row: 18, label: "מטבח" },
  laser_boker: { row: 20, label: "לייזר בוקר" },
  laser_erev: { row: 22, label: "לייזר ערב" },
} as const;

export type RoleKey = keyof typeof ROLE_ROWS;

export type Assignments = Partial<Record<RoleKey, Partial<Record<DayKey, string>>>>;

export type ScheduleData = {
  week: string;
  assignments: Assignments;
};

const DAY_ORDER: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_LABELS: Record<DayKey, string> = {
  sun: "ראשון",
  mon: "שני",
  tue: "שלישי",
  wed: "רביעי",
  thu: "חמישי",
  fri: "שישי",
  sat: "שבת",
};

export const ROLE_KEYS = Object.keys(ROLE_ROWS) as RoleKey[];

function cleanName(value: unknown): string {
  const s = String(value ?? "").trim();
  if (!s || s === "-" || s === "—") return "";
  return s;
}

/** ממלא את התבנית המקורית ומחזיר buffer של קובץ xlsx אמיתי */
export async function buildScheduleXlsx(data: ScheduleData): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(TEMPLATE_PATH);
  const ws = wb.worksheets[0];

  // exceljs לא תמיד משמר את דגל ה-RTL מהתבנית בקריאה/כתיבה - מכריחים ימין-לשמאל
  ws.views = (ws.views ?? [{}]).map((v) => ({ ...v, rightToLeft: true }));

  if (data.week) {
    ws.getCell("E2").value = data.week;
  }

  for (const roleKey of ROLE_KEYS) {
    const spec = ROLE_ROWS[roleKey];
    const dayMap = data.assignments[roleKey];
    if (!dayMap) continue;
    for (const day of DAY_ORDER) {
      const name = cleanName(dayMap[day]);
      if (!name) continue;
      const cell = ws.getCell(`${DAY_COLUMNS[day]}${spec.row}`);
      cell.value = name;
      // טקסט עברי - יישור לימין וסדר קריאה RTL (exceljs לא תמיד שומר את היישור מהתבנית)
      cell.alignment = {
        ...cell.alignment,
        horizontal: "right",
        vertical: "middle",
        readingOrder: "rtl",
      };
    }
  }

  // הגדרות הדפסה נוחות (לרוחב, התאמה לעמוד אחד) בלי לשנות את העיצוב
  ws.pageSetup = {
    ...ws.pageSetup,
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 1,
    horizontalCentered: true,
  };

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

/** תצוגת HTML (RTL) לגוף המייל - מאותם נתונים */
export function buildScheduleHtml(data: ScheduleData): string {
  const headerCells = DAY_ORDER.map(
    (d) => `<th style="${TH}">${DAY_LABELS[d]}</th>`
  ).join("");

  const rows = ROLE_KEYS.map((roleKey) => {
    const spec = ROLE_ROWS[roleKey];
    const dayMap = data.assignments[roleKey] ?? {};
    const cells = DAY_ORDER.map((d) => {
      const name = cleanName(dayMap[d]);
      return `<td style="${TD}">${name || "—"}</td>`;
    }).join("");
    return `<tr><td style="${TD};background:#e7f0f7;font-weight:bold">${spec.label}</td>${cells}</tr>`;
  }).join("");

  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;direction:rtl">
<h2 style="text-align:center;color:#1f4e79">שיבוץ משמרות שבועי${data.week ? ` · ${data.week}` : ""}</h2>
<table style="width:100%;border-collapse:collapse">
<thead><tr><th style="${TH}">תפקיד</th>${headerCells}</tr></thead>
<tbody>${rows}</tbody>
</table>
</body></html>`;
}

const TH =
  "background:#1f4e79;color:#fff;border:1px solid #333;padding:8px;text-align:center;font-weight:bold";
const TD = "border:1px solid #333;padding:8px;text-align:center";
