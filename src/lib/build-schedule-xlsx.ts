import ExcelJS from "exceljs";

const DAY_COLUMNS = {
  sun: "G",
  mon: "F",
  tue: "E",
  wed: "D",
  thu: "C",
  fri: "B",
  sat: "A",
} as const;

export type DayKey = keyof typeof DAY_COLUMNS;

const ROLE_ROWS = {
  delpek_boker: { row: 4, label: "דלפק בוקר" },
  cafeteria_boker: { row: 5, label: "קפיטריה בוקר" },
  delpek_erev: { row: 6, label: "דלפק ערב" },
  cafeteria_erev: { row: 7, label: "קפיטריה ערב" },
  meltzar_boker: { row: 8, label: "מלצר/ית בוקר" },
  meltzar_bowling: { row: 9, label: "מלצר/ית באולינג" },
  piccolo: { row: 10, label: "פיקולו" },
  mitbach: { row: 11, label: "מטבח" },
  laser_boker: { row: 12, label: "לייזר בוקר" },
  laser_erev: { row: 13, label: "לייזר ערב" },
} as const;

export type RoleKey = keyof typeof ROLE_ROWS;

export type Assignments = Partial<Record<RoleKey, Partial<Record<DayKey, string>>>>;

export type ScheduleData = {
  week: string;
  assignments: Assignments;
};

const DAY_ORDER: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const PHYSICAL_DAY_ORDER: DayKey[] = ["sat", "fri", "thu", "wed", "tue", "mon", "sun"];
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

const COLORS = {
  navy: "1F4E78",
  navyText: "17365D",
  paleBlue: "EAF2F8",
  stripe: "F7FAFC",
  white: "FFFFFF",
  border: "CBD5E1",
} as const;

const TABLE_FONT: Partial<ExcelJS.Font> = {
  name: "Arial",
  size: 11,
  color: { argb: `FF${COLORS.navyText}` },
};

function cleanName(value: unknown): string {
  const s = String(value ?? "").trim();
  if (!s || s === "-" || s === "—") return "";
  return s;
}

function solidFill(argb: string): ExcelJS.Fill {
  return {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: `FF${argb}` },
  };
}

function thinBorder(color = COLORS.border): Partial<ExcelJS.Borders> {
  const edge = { style: "thin" as const, color: { argb: `FF${color}` } };
  return { top: edge, left: edge, bottom: edge, right: edge };
}

export function scheduleFilename(week: string): string {
  const safeWeek = cleanName(week).replace(/[\\/:*?"<>|]/g, "-");
  return safeWeek ? `סידור-משמרות-${safeWeek}.xlsx` : "סידור-משמרות.xlsx";
}

/** Builds a clean, native RTL workbook without relying on the legacy template. */
export async function buildScheduleXlsx(data: ScheduleData): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "BowlShift";
  wb.created = new Date();
  wb.modified = new Date();

  const ws = wb.addWorksheet("סידור משמרות", {
    properties: { defaultRowHeight: 25 },
    views: [
      {
        state: "frozen",
        ySplit: 3,
        topLeftCell: "A4",
        activeCell: "G4",
        rightToLeft: false,
        showGridLines: false,
      },
    ],
  });

  ws.columns = [
    ...PHYSICAL_DAY_ORDER.map((day) => ({ key: day, width: 19 })),
    { key: "role", width: 24 },
  ];

  ws.mergeCells("A1:H1");
  const title = ws.getCell("A1");
  title.value = "סידור משמרות שבועי";
  title.font = {
    name: "Arial",
    size: 18,
    bold: true,
    color: { argb: `FF${COLORS.white}` },
  };
  title.fill = solidFill(COLORS.navy);
  title.alignment = {
    horizontal: "center",
    vertical: "middle",
    readingOrder: "rtl",
  };
  ws.getRow(1).height = 42;

  ws.mergeCells("A2:H2");
  const weekCell = ws.getCell("A2");
  weekCell.value = data.week ? `שבוע ${cleanName(data.week)}` : "";
  weekCell.font = {
    name: "Arial",
    size: 12,
    bold: true,
    color: { argb: `FF${COLORS.navyText}` },
  };
  weekCell.fill = solidFill(COLORS.paleBlue);
  weekCell.alignment = {
    horizontal: "center",
    vertical: "middle",
    readingOrder: "rtl",
  };
  ws.getRow(2).height = 30;

  const headers = [...PHYSICAL_DAY_ORDER.map((day) => DAY_LABELS[day]), "תפקיד"];
  headers.forEach((label, index) => {
    const cell = ws.getCell(3, index + 1);
    cell.value = label;
    cell.font = { ...TABLE_FONT, bold: true };
    cell.fill = solidFill(COLORS.white);
    cell.border = {
      bottom: {
        style: "medium",
        color: { argb: `FF${COLORS.navy}` },
      },
    };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      readingOrder: "rtl",
      wrapText: true,
    };
  });
  ws.getRow(3).height = 32;

  for (const [roleIndex, roleKey] of ROLE_KEYS.entries()) {
    const spec = ROLE_ROWS[roleKey];
    const row = ws.getRow(spec.row);
    row.height = 32;

    const roleCell = ws.getCell(spec.row, 8);
    roleCell.value = spec.label;
    roleCell.font = { ...TABLE_FONT, bold: true };
    roleCell.alignment = {
      horizontal: "right",
      vertical: "middle",
      readingOrder: "rtl",
      wrapText: true,
    };

    for (const day of DAY_ORDER) {
      const cell = ws.getCell(`${DAY_COLUMNS[day]}${spec.row}`);
      const name = cleanName(data.assignments[roleKey]?.[day]);
      cell.value = name || "—";
      cell.font = { ...TABLE_FONT };
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        readingOrder: "rtl",
        wrapText: true,
        shrinkToFit: true,
      };
    }

    const rowFill = roleIndex % 2 === 0 ? COLORS.stripe : COLORS.white;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.fill = solidFill(rowFill);
      cell.border = thinBorder();
    });
  }

  ws.autoFilter = "A3:H13";
  ws.pageSetup = {
    orientation: "landscape",
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 1,
    horizontalCentered: true,
    verticalCentered: false,
    printArea: "A1:H13",
    margins: {
      left: 0.25,
      right: 0.25,
      top: 0.4,
      bottom: 0.4,
      header: 0.15,
      footer: 0.15,
    },
  };
  ws.headerFooter.oddFooter = "&Rנוצר באמצעות BowlShift&Cעמוד &P מתוך &N";

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

/** RTL HTML preview for the email body, generated from the same data. */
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
