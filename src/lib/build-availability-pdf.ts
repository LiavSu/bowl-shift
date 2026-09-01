import "server-only";

import path from "node:path";
import PDFDocument from "pdfkit";
import { DAY_KEYS, DAY_NAMES_HE, type DayKey } from "@/lib/week";
import type { AvailabilityWorkbookData } from "@/lib/build-availability-xlsx";

const PAGE_WIDTH = 841.89;
const PAGE_HEIGHT = 595.28;
const PAGE_MARGIN = 24;
const HEADER_FILL = "#243F7D";
const LIGHT_BLUE_FILL = "#DDE8FA";
const VERY_LIGHT_BLUE_FILL = "#F2F6FC";
const LIGHT_GREY_FILL = "#F4F7FB";
const BORDER_COLOR = "#D5DCE8";
const TEXT_COLOR = "#172033";
const AMBER_FILL = "#FFF1CC";
const AMBER_TEXT = "#765500";
function shiftLabel(
  availability: AvailabilityWorkbookData["workers"][number]["availability"][keyof AvailabilityWorkbookData["workers"][number]["availability"]]
): string {
  const selected = [
    availability.morning ? "בוקר" : "",
    availability.evening ? "ערב" : "",
    availability.double ? "כפולה" : "",
  ].filter(Boolean);
  return selected.length ? selected.join(" + ") : "—";
}

function drawCell(
  doc: PDFKit.PDFDocument,
  value: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options: {
    fill?: string;
    color?: string;
    fontSize: number;
    align?: "center" | "right";
  }
) {
  doc.rect(x, y, width, height).fillAndStroke(options.fill ?? "#FFFFFF", BORDER_COLOR);
  doc.fillColor(options.color ?? TEXT_COLOR).fontSize(options.fontSize);

  // PDFKit renders each Hebrew word correctly but does not order mixed RTL
  // words and numbers as a full line. Position the tokens from right to left
  // ourselves so dates and counts remain in their original order.
  const tokens = String(value).trim().split(/\s+/);
  const gap = doc.widthOfString(" ");
  const tokenWidths = tokens.map((token) => doc.widthOfString(token));
  const textWidth = tokenWidths.reduce((sum, tokenWidth) => sum + tokenWidth, 0) +
    gap * Math.max(0, tokens.length - 1);
  let cursorRight =
    options.align === "right" ? x + width - 4 : x + (width + textWidth) / 2;
  const textY = y + Math.max(1, (height - options.fontSize * 1.2) / 2);

  tokens.forEach((token, index) => {
    const tokenX = cursorRight - tokenWidths[index];
    doc.text(token, tokenX, textY, { lineBreak: false });
    cursorRight = tokenX - gap;
  });
}

/** Builds an A4 landscape PDF that is already fixed to exactly one page. */
export async function buildAvailabilityPdf(
  data: AvailabilityWorkbookData
): Promise<Buffer> {
  const doc = new PDFDocument({
    autoFirstPage: false,
    bufferPages: false,
    compress: true,
    info: {
      Title: "זמינות עובדים שבועית",
      Author: "מערכת ניהול משמרות",
      CreationDate: new Date(data.loadedAt),
    },
  });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.addPage({ size: "A4", layout: "landscape", margin: PAGE_MARGIN });
  doc.font(path.join(process.cwd(), "public", "fonts", "NotoSansHebrew.ttf"));

  const x = PAGE_MARGIN;
  const contentWidth = PAGE_WIDTH - PAGE_MARGIN * 2;
  let y = PAGE_MARGIN;

  drawCell(doc, "זמינות עובדים שבועית", x, y, contentWidth, 38, {
    fill: HEADER_FILL,
    color: "#FFFFFF",
    fontSize: 22,
  });
  y += 38;
  drawCell(doc, data.week ? `שבוע ${data.week}` : "השבוע הנוכחי", x, y, contentWidth, 28, {
    fill: LIGHT_BLUE_FILL,
    fontSize: 15,
  });
  y += 28;

  const submittedCount = data.workers.filter((worker) => worker.responded).length;
  drawCell(
    doc,
    `${submittedCount} מתוך ${data.workers.length} עובדים מילאו את הטופס`,
    x,
    y,
    contentWidth,
    24,
    { fill: VERY_LIGHT_BLUE_FILL, color: HEADER_FILL, fontSize: 11 }
  );
  y += 24;

  const nameWidth = 116;
  const statusWidth = 70;
  const dayWidth = (contentWidth - nameWidth - statusWidth) / 7;
  const dayColumns = [...DAY_KEYS].reverse().map((day) => ({
    label: `יום ${DAY_NAMES_HE[day]}`.replace("יום שבת", "שבת"),
    width: dayWidth,
    day,
  }));
  const columns = [
    ...dayColumns,
    { label: "מצב", width: statusWidth },
    { label: "שם העובד", width: nameWidth },
  ];

  let cellX = x;
  for (const column of columns) {
    drawCell(doc, column.label, cellX, y, column.width, 28, {
      fill: HEADER_FILL,
      color: "#FFFFFF",
      fontSize: 11,
    });
    cellX += column.width;
  }
  y += 28;

  const workers: AvailabilityWorkbookData["workers"] = data.workers.length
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
          ) as AvailabilityWorkbookData["workers"][number]["availability"],
        },
      ];
  const reservedBottom = 58;
  const rowHeight = (PAGE_HEIGHT - PAGE_MARGIN - reservedBottom - y) / workers.length;
  const rowFontSize = Math.max(4.5, Math.min(10, rowHeight * 0.48));

  for (const worker of workers) {
    cellX = x;
    for (const column of dayColumns) {
      const availability = worker.availability[column.day as DayKey];
      drawCell(
        doc,
        worker.responded && availability ? shiftLabel(availability) : "—",
        cellX,
        y,
        column.width,
        rowHeight,
        { fontSize: rowFontSize }
      );
      cellX += column.width;
    }
    drawCell(doc, worker.responded ? "הוגש" : "טרם מילא/ה", cellX, y, statusWidth, rowHeight, {
      fill: worker.responded ? "#E7F5EC" : AMBER_FILL,
      color: worker.responded ? "#17633A" : AMBER_TEXT,
      fontSize: rowFontSize,
    });
    cellX += statusWidth;
    drawCell(doc, worker.name, cellX, y, nameWidth, rowHeight, {
      fill: LIGHT_GREY_FILL,
      fontSize: rowFontSize,
      align: "right",
    });
    y += rowHeight;
  }

  y += 8;
  drawCell(
    doc,
    "מקרא: בוקר/ערב = זמינות למשמרת שסומנה | כפולה = אפשר לשבץ בשתי המשמרות באותו יום אם אין אפשרות אחרת | — = לא פנוי",
    x,
    y,
    contentWidth,
    25,
    { fill: AMBER_FILL, color: AMBER_TEXT, fontSize: 8.5 }
  );

  doc.end();
  return finished;
}

export function availabilityPdfFilename(week: string): string {
  const safeWeek = week
    .trim()
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "-");
  return safeWeek ? `זמינות-עובדים-${safeWeek}.pdf` : "זמינות-עובדים.pdf";
}
