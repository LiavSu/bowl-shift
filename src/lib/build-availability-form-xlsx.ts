import ExcelJS from "exceljs";

const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

const NAVY = "FF1F4E79";
const LIGHT = "FFE7F0F7";

/** מחזיר את 7 תאריכי השבוע הקרוב (ראשון עד שבת) כ-DD/MM */
export function upcomingWeekDates(from = new Date()): {
  label: string;
  days: string[];
} {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  // היום הקרוב שהוא ראשון (0). אם היום ראשון - השבוע הזה.
  const offset = (7 - d.getDay()) % 7;
  const sunday = new Date(d);
  sunday.setDate(d.getDate() + offset);
  const fmt = (x: Date) =>
    `${String(x.getDate()).padStart(2, "0")}/${String(x.getMonth() + 1).padStart(2, "0")}`;
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const x = new Date(sunday);
    x.setDate(sunday.getDate() + i);
    days.push(fmt(x));
  }
  const end = new Date(sunday);
  end.setDate(sunday.getDate() + 6);
  return { label: `${fmt(sunday)}-${fmt(end)}`, days };
}

/** בונה טופס הגשת זמינות ריק: שמות מודפסים × 7 ימים × בוקר/ערב */
export async function buildAvailabilityFormXlsx(
  employeeNames: string[],
  weekLabel: string,
  dayDates: string[]
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("טופס הגשה", {
    views: [{ rightToLeft: true }],
    pageSetup: {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      horizontalCentered: true,
      margins: {
        top: 0.4,
        bottom: 0.4,
        left: 0.3,
        right: 0.3,
        header: 0.2,
        footer: 0.2,
      },
    },
  });

  const totalCols = 1 + 7 * 2; // שם + 7 ימים × (בוקר/ערב)

  // כותרת עליונה
  ws.mergeCells(1, 1, 1, totalCols);
  const title = ws.getCell(1, 1);
  title.value = `טופס הגשת משמרות · שבוע ${weekLabel}`;
  title.font = { bold: true, size: 18, color: { argb: NAVY } };
  title.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 30;

  // שורת ימים (2) + שורת בוקר/ערב (3)
  ws.mergeCells(2, 1, 3, 1);
  const nameHead = ws.getCell(2, 1);
  nameHead.value = "שם עובד";

  for (let i = 0; i < 7; i++) {
    const startCol = 2 + i * 2;
    ws.mergeCells(2, startCol, 2, startCol + 1);
    const dh = ws.getCell(2, startCol);
    dh.value = `${DAY_NAMES[i]}\n${dayDates[i] ?? ""}`;
    ws.getCell(3, startCol).value = "בוקר";
    ws.getCell(3, startCol + 1).value = "ערב";
  }

  // עיצוב כותרות
  for (let r = 2; r <= 3; r++) {
    for (let c = 1; c <= totalCols; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: r === 2 ? NAVY : LIGHT },
      };
      cell.font = {
        bold: true,
        size: r === 2 ? 12 : 11,
        color: { argb: r === 2 ? "FFFFFFFF" : NAVY },
      };
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      };
    }
  }

  // שורות עובדים
  const names = employeeNames.length ? employeeNames : [""];
  names.forEach((name, idx) => {
    const r = 4 + idx;
    const nameCell = ws.getCell(r, 1);
    nameCell.value = name;
    nameCell.font = { size: 12, bold: true };
    nameCell.alignment = { horizontal: "right", vertical: "middle" };
    ws.getRow(r).height = 24;
  });

  // גבולות לכל הטבלה
  const lastRow = 3 + names.length;
  const thin = { style: "thin" as const, color: { argb: "FF333333" } };
  for (let r = 2; r <= lastRow; r++) {
    for (let c = 1; c <= totalCols; c++) {
      ws.getCell(r, c).border = {
        top: thin,
        bottom: thin,
        left: thin,
        right: thin,
      };
    }
  }

  // רוחב עמודות
  ws.getColumn(1).width = 22;
  for (let c = 2; c <= totalCols; c++) ws.getColumn(c).width = 7;

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}
