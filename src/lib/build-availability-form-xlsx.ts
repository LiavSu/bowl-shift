import ExcelJS from "exceljs";

const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

// מדפסת שחור-לבן: מבדילים בוקר/ערב באפור-מול-לבן (שורד הדפסה בגווני אפור),
// לא בצבעים. בוקר = רקע אפור בהיר, ערב = לבן.
const NAVY = "FF042C53"; // כותרות (מודפס כאפור כהה)
const NAVY_LIGHT = "FF1F4E79";
const AM_FILL = "FFEDEDED"; // בוקר - אפור בהיר
const PM_FILL = "FFFFFFFF"; // ערב - לבן
const AM_HEAD = "FFD9D9D9"; // כותרת "בוקר" - אפור מעט כהה יותר
const SHIFT_TEXT = "FF333333";
const BAND = "FFF2F2F2"; // פס לסירוגין על עמודת השם
const BOX_GRAY = "FF8C8C8C"; // צבע ה-☐ המודפס - אפור ברור כדי לסמן בתוכו
const GRID = "FFB4B2A9";

const thin = { style: "thin" as const, color: { argb: GRID } };
const med = { style: "medium" as const, color: { argb: NAVY } };
const CHECKBOX = "☐"; // ✓ בתוכו = זמין; מילוי מלא בעט = ביטול; ריק = לא זמין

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

// פריסת עמודות: # (ימין) | שם | 7 ימים × (בוקר/ערב) | # (שמאל)
const COL_NUM_R = 1;
const COL_NAME = 2;
const FIRST_SHIFT = 3; // עמודת הבוקר של ראשון
const amCol = (day: number) => FIRST_SHIFT + day * 2; // עמודה אי-זוגית = בוקר
const pmCol = (day: number) => FIRST_SHIFT + day * 2 + 1; // עמודה זוגית = ערב
const TOTAL_COLS = FIRST_SHIFT + 7 * 2; // 17: כולל עמודת # שנייה משמאל
const COL_NUM_L = TOTAL_COLS;

/**
 * בונה טופס הגשת זמינות מותאם לקריאת AI:
 * ריבוע ☐ מודפס בכל תא, צבע נפרד לבוקר/ערב, מספור שורות בשני הצדדים,
 * פסי הפרדה עבים בין ימים, וכותרת כיוון ("ראש הטופס") לזיהוי סיבוב התמונה.
 */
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
        top: 0.3,
        bottom: 0.3,
        left: 0.3,
        right: 0.3,
        header: 0.2,
        footer: 0.2,
      },
    },
  });

  // ---- שורה 1: כותרת כיוון (לזיהוי סיבוב + הוראת צילום) ----
  ws.mergeCells(1, 1, 1, TOTAL_COLS);
  const orient = ws.getCell(1, 1);
  orient.value = "▲  ראש הטופס  ·  צלם ישר מלמעלה, באור טוב  ·  ראש הטופס  ▲";
  orient.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  orient.font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
  orient.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 22;

  // ---- שורה 2: כותרת ראשית ----
  ws.mergeCells(2, 1, 2, TOTAL_COLS);
  const title = ws.getCell(2, 1);
  title.value = `טופס הגשת משמרות · שבוע ${weekLabel}`;
  title.font = { bold: true, size: 18, color: { argb: NAVY_LIGHT } };
  title.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 28;

  // ---- שורה 3: הוראה לעובד ----
  ws.mergeCells(3, 1, 3, TOTAL_COLS);
  const instr = ws.getCell(3, 1);
  instr.value =
    "✓ בתוך המשבצת = זמין למשמרת   •   משבצת ריקה = לא זמין   •   טעית? מַלֵּא את כל המשבצת בעט (שחור מלא) = ביטול";
  instr.font = { size: 12, bold: true, color: { argb: "FF333333" } };
  instr.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  ws.getRow(3).height = 22;

  // ---- שורות 4-5: כותרות הטבלה ----
  const HEAD_TOP = 4;
  const HEAD_BOT = 5;
  ws.getRow(HEAD_TOP).height = 26;
  ws.getRow(HEAD_BOT).height = 18;

  const navyHead = (cell: ExcelJS.Cell, text: string, size = 12) => {
    cell.value = text;
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    cell.font = { bold: true, size, color: { argb: "FFFFFFFF" } };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
  };

  // עמודות # ושם (ממוזגות על שתי שורות הכותרת)
  ws.mergeCells(HEAD_TOP, COL_NUM_R, HEAD_BOT, COL_NUM_R);
  navyHead(ws.getCell(HEAD_TOP, COL_NUM_R), "#", 11);
  ws.mergeCells(HEAD_TOP, COL_NAME, HEAD_BOT, COL_NAME);
  navyHead(ws.getCell(HEAD_TOP, COL_NAME), "שם העובד", 13);
  ws.mergeCells(HEAD_TOP, COL_NUM_L, HEAD_BOT, COL_NUM_L);
  navyHead(ws.getCell(HEAD_TOP, COL_NUM_L), "#", 11);

  // כותרות הימים + תת-כותרת בוקר/ערב
  for (let i = 0; i < 7; i++) {
    ws.mergeCells(HEAD_TOP, amCol(i), HEAD_TOP, pmCol(i));
    navyHead(
      ws.getCell(HEAD_TOP, amCol(i)),
      `${DAY_NAMES[i]}\n${dayDates[i] ?? ""}`,
      12
    );

    const am = ws.getCell(HEAD_BOT, amCol(i));
    am.value = "בוקר";
    am.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AM_HEAD } };
    am.font = { bold: true, size: 11, color: { argb: SHIFT_TEXT } };
    am.alignment = { horizontal: "center", vertical: "middle" };

    const pm = ws.getCell(HEAD_BOT, pmCol(i));
    pm.value = "ערב";
    pm.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PM_FILL } };
    pm.font = { bold: true, size: 11, color: { argb: SHIFT_TEXT } };
    pm.alignment = { horizontal: "center", vertical: "middle" };
  }

  // ---- שורות העובדים ----
  const names = employeeNames.length ? employeeNames : [""];
  const FIRST_DATA = HEAD_BOT + 1;
  names.forEach((name, idx) => {
    const r = FIRST_DATA + idx;
    ws.getRow(r).height = 26;
    const banded = idx % 2 === 1;
    const rowBg = banded ? BAND : "FFFFFFFF";

    // מספור בשני הצדדים
    for (const c of [COL_NUM_R, COL_NUM_L]) {
      const cell = ws.getCell(r, c);
      cell.value = idx + 1;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
      cell.font = { size: 11, color: { argb: "FF5F5E5A" } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    }

    // שם גדול ומודגש
    const nameCell = ws.getCell(r, COL_NAME);
    nameCell.value = name;
    nameCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: rowBg },
    };
    nameCell.font = { size: 13, bold: true, color: { argb: "FF111111" } };
    nameCell.alignment = { horizontal: "right", vertical: "middle", indent: 1 };

    // תאי המשמרות: ריבוע ☐ מודפס, צבע בוקר/ערב קבוע
    for (let i = 0; i < 7; i++) {
      for (const [col, fill] of [
        [amCol(i), AM_FILL] as const,
        [pmCol(i), PM_FILL] as const,
      ]) {
        const cell = ws.getCell(r, col);
        cell.value = CHECKBOX;
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: fill },
        };
        cell.font = { size: 16, color: { argb: BOX_GRAY } };
        cell.alignment = { horizontal: "center", vertical: "middle" };
      }
    }
  });

  // ---- גבולות: דק לכל הטבלה, עבה בין ימים ובמסגרת ----
  const lastRow = FIRST_DATA + names.length - 1;
  for (let r = HEAD_TOP; r <= lastRow; r++) {
    for (let c = 1; c <= TOTAL_COLS; c++) {
      const border: Partial<ExcelJS.Borders> = {
        top: thin,
        bottom: thin,
        left: thin,
        right: thin,
      };
      // קו עבה בתחילת כל יום (צד שמאל לוגי של עמודת הבוקר)
      if (c >= FIRST_SHIFT && (c - FIRST_SHIFT) % 2 === 0) border.left = med;
      // מסגרת חיצונית עבה
      if (r === HEAD_TOP) border.top = med;
      if (r === lastRow) border.bottom = med;
      if (c === 1) border.left = med;
      if (c === TOTAL_COLS) border.right = med;
      ws.getCell(r, c).border = border;
    }
  }

  // ---- רוחב עמודות ----
  ws.getColumn(COL_NUM_R).width = 4;
  ws.getColumn(COL_NAME).width = 20;
  ws.getColumn(COL_NUM_L).width = 4;
  for (let i = 0; i < 7; i++) {
    ws.getColumn(amCol(i)).width = 5.5;
    ws.getColumn(pmCol(i)).width = 5.5;
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}
