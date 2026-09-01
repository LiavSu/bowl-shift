import "server-only";

import ExcelJS from "exceljs";
import { DAY_KEYS, DAY_NAMES_HE, type DayKey } from "@/lib/week";
import type { WorkerAvailability } from "@/lib/availability";

export type AvailabilityWorkbookData = {
  week: string;
  workers: WorkerAvailability[];
  loadedAt: string;
};

const HEADER_FILL = "243F7D";
const LIGHT_BLUE_FILL = "DDE8FA";
const VERY_LIGHT_BLUE_FILL = "F2F6FC";
const GREEN_FILL = "E7F5EC";
const GREEN_TEXT = "17633A";
const AMBER_FILL = "FFF1CC";
const AMBER_TEXT = "765500";
const LIGHT_GREY_FILL = "F4F7FB";
const BORDER_COLOR = "D5DCE8";
const TEXT_COLOR = "172033";
const PHYSICAL_DAY_KEYS: DayKey[] = [...DAY_KEYS].reverse();

function shiftLabel(
  availability: WorkerAvailability["availability"][DayKey]
): string {
  const selected = [
    availability.morning ? "בוקר" : "",
    availability.evening ? "ערב" : "",
    availability.double ? "כפולה" : "",
  ].filter(Boolean);
  return selected.length ? selected.join(" + ") : "—";
}

function solidFill(color: string): ExcelJS.Fill {
  return {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: color },
  };
}

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: BORDER_COLOR } },
  left: { style: "thin", color: { argb: BORDER_COLOR } },
  bottom: { style: "thin", color: { argb: BORDER_COLOR } },
  right: { style: "thin", color: { argb: BORDER_COLOR } },
};

/** Builds a compact RTL workbook designed to print on one A4 landscape page. */
export async function buildAvailabilityXlsx(
  data: AvailabilityWorkbookData
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "מערכת ניהול משמרות";
  workbook.created = new Date(data.loadedAt);

  const worksheet = workbook.addWorksheet("זמינות עובדים", {
    // Keep ExcelJS's complete printer metadata (DPI + cached scale) alongside
    // the fit-to-page flags. Some Excel/print-preview versions fall back to
    // portrait when pageSetup is replaced later with a partial object.
    pageSetup: {
      paperSize: 9, // A4 (ExcelJS PaperSize.A4; numeric form supports isolatedModules)
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      pageOrder: "overThenDown",
      horizontalCentered: true,
      verticalCentered: false,
      showGridLines: false,
      showRowColHeaders: false,
      margins: {
        left: 0.2,
        right: 0.2,
        top: 0.25,
        bottom: 0.25,
        header: 0.1,
        footer: 0.1,
      },
    },
    views: [
      {
        state: "frozen",
        ySplit: 4,
        activeCell: "G5",
        rightToLeft: false,
        showGridLines: false,
      },
    ],
  });
  worksheet.headerFooter.oddFooter = "&Rעמוד &P מתוך &N";

  worksheet.columns = [
    ...PHYSICAL_DAY_KEYS.map((day) => ({ key: day, width: 15 })),
    { key: "status", width: 16 },
    { key: "name", width: 24 },
  ];

  worksheet.mergeCells("A1:I1");
  const titleCell = worksheet.getCell("A1");
  titleCell.value = "זמינות עובדים שבועית";
  titleCell.fill = solidFill(HEADER_FILL);
  titleCell.font = { name: "Arial", size: 22, bold: true, color: { argb: "FFFFFF" } };
  titleCell.alignment = { horizontal: "center", vertical: "middle", readingOrder: "rtl" };
  worksheet.getRow(1).height = 38;

  worksheet.mergeCells("A2:I2");
  const weekCell = worksheet.getCell("A2");
  weekCell.value = data.week ? `שבוע ${data.week}` : "השבוע הנוכחי";
  weekCell.fill = solidFill(LIGHT_BLUE_FILL);
  weekCell.font = { name: "Arial", size: 15, bold: true, color: { argb: TEXT_COLOR } };
  weekCell.alignment = { horizontal: "center", vertical: "middle", readingOrder: "rtl" };
  worksheet.getRow(2).height = 28;

  const submittedCount = data.workers.filter((worker) => worker.responded).length;
  worksheet.mergeCells("A3:I3");
  const summaryCell = worksheet.getCell("A3");
  summaryCell.value = `${submittedCount} מתוך ${data.workers.length} עובדים מילאו את הטופס`;
  summaryCell.fill = solidFill(VERY_LIGHT_BLUE_FILL);
  summaryCell.font = { name: "Arial", size: 12, bold: true, color: { argb: HEADER_FILL } };
  summaryCell.alignment = { horizontal: "center", vertical: "middle", readingOrder: "rtl" };
  worksheet.getRow(3).height = 24;

  const headers = [
    ...PHYSICAL_DAY_KEYS.map((day) =>
      `יום ${DAY_NAMES_HE[day]}`.replace("יום שבת", "שבת")
    ),
    "מצב",
    "שם העובד",
  ];
  const headerRow = worksheet.getRow(4);
  headerRow.values = headers;
  headerRow.height = 30;
  headerRow.eachCell((cell) => {
    cell.fill = solidFill(HEADER_FILL);
    cell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FFFFFF" } };
    cell.alignment = { horizontal: "center", vertical: "middle", readingOrder: "rtl" };
    cell.border = thinBorder;
  });

  const workers = data.workers.length
    ? data.workers
    : [
        {
          name: "אין עובדים להצגה",
          responded: false,
          availability: Object.fromEntries(
            DAY_KEYS.map((day) => [
              day,
              { morning: false, evening: false, double: false },
            ])
          ) as WorkerAvailability["availability"],
        },
      ];

  workers.forEach((worker, index) => {
    const row = worksheet.getRow(5 + index);
    row.values = [
      ...PHYSICAL_DAY_KEYS.map((day) =>
        worker.responded ? shiftLabel(worker.availability[day]) : "—"
      ),
      worker.responded ? "הוגש" : "טרם מילא/ה",
      worker.name,
    ];
    row.height = 28;
    row.eachCell((cell, columnNumber) => {
      cell.font = {
        name: "Arial",
        size: columnNumber === 9 ? 12 : 11,
        bold: columnNumber >= 8,
        color: { argb: TEXT_COLOR },
      };
      cell.alignment = {
        horizontal: columnNumber === 9 ? "right" : "center",
        vertical: "middle",
        readingOrder: "rtl",
        wrapText: true,
      };
      cell.border = thinBorder;
      if (columnNumber === 9) cell.fill = solidFill(LIGHT_GREY_FILL);
    });

    const statusCell = row.getCell(8);
    statusCell.fill = solidFill(worker.responded ? GREEN_FILL : AMBER_FILL);
    statusCell.font = {
      ...statusCell.font,
      color: { argb: worker.responded ? GREEN_TEXT : AMBER_TEXT },
    };
  });

  const lastDataRow = 4 + workers.length;
  const legendRowNumber = lastDataRow + 2;
  worksheet.mergeCells(`A${legendRowNumber}:I${legendRowNumber}`);
  const legendCell = worksheet.getCell(`A${legendRowNumber}`);
  legendCell.value =
    "מקרא: בוקר/ערב = זמינות למשמרת שסומנה | כפולה = אפשר לשבץ בשתי המשמרות באותו יום אם אין אפשרות אחרת | — = לא פנוי";
  legendCell.fill = solidFill(AMBER_FILL);
  legendCell.font = { name: "Arial", size: 11, bold: true, color: { argb: AMBER_TEXT } };
  legendCell.alignment = {
    horizontal: "center",
    vertical: "middle",
    readingOrder: "rtl",
    wrapText: true,
  };
  legendCell.border = thinBorder;
  worksheet.getRow(legendRowNumber).height = 32;

  const loadedRowNumber = legendRowNumber + 1;
  worksheet.mergeCells(`A${loadedRowNumber}:I${loadedRowNumber}`);
  const loadedCell = worksheet.getCell(`A${loadedRowNumber}`);
  loadedCell.value = `הנתונים הופקו בתאריך ${new Intl.DateTimeFormat("he-IL", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Jerusalem",
  }).format(new Date(data.loadedAt))}`;
  loadedCell.font = { name: "Arial", size: 9, color: { argb: "667085" } };
  loadedCell.alignment = { horizontal: "center", vertical: "middle", readingOrder: "rtl" };

  worksheet.pageSetup.printArea = `A1:I${loadedRowNumber}`;
  worksheet.pageSetup.printTitlesRow = "1:4";

  const output = await workbook.xlsx.writeBuffer();
  return Buffer.from(output);
}

export function availabilityFilename(week: string): string {
  const safeWeek = week
    .trim()
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "-");
  return safeWeek ? `זמינות-עובדים-${safeWeek}.xlsx` : "זמינות-עובדים.xlsx";
}
