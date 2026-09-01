"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

function filenameFromHeader(disposition: string | null, fallback: string): string {
  const match = disposition?.match(/filename\*=UTF-8''([^;]+)/i);
  if (!match) return fallback;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return fallback;
  }
}

export function DownloadAvailabilityButton() {
  const [downloading, setDownloading] = useState<"pdf" | "xlsx" | null>(null);

  async function downloadFile(format: "pdf" | "xlsx") {
    setDownloading(format);
    try {
      const response = await fetch(`/api/availability-${format}`, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        toast.error(body?.error ?? "לא הצלחנו ליצור את הקובץ. נסו שוב.");
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filenameFromHeader(
        response.headers.get("content-disposition"),
        `זמינות-עובדים.${format}`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(
        format === "pdf"
          ? "קובץ ה-PDF להדפסה הורד בהצלחה"
          : "קובץ ה-Excel הורד בהצלחה"
      );
    } catch {
      toast.error("לא הצלחנו להוריד את הקובץ. בדקו את החיבור ונסו שוב.");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      <Button
        type="button"
        onClick={() => downloadFile("pdf")}
        disabled={downloading !== null}
        className="h-36 flex-col gap-3 rounded-3xl bg-green-700 text-2xl font-black text-white shadow-xl hover:bg-green-800 sm:h-40"
      >
        {downloading === "pdf" ? (
          <Loader2 className="size-14 animate-spin" />
        ) : (
          <span className="relative">
            <FileText className="size-14" strokeWidth={1.8} />
            <Download className="absolute -bottom-1 -left-3 size-7 rounded-full bg-white p-1 text-green-800" />
          </span>
        )}
        {downloading === "pdf" ? "מכין את הקובץ..." : "הורד PDF להדפסה"}
      </Button>

      <Button
        type="button"
        variant="outline"
        onClick={() => downloadFile("xlsx")}
        disabled={downloading !== null}
        className="h-36 flex-col gap-3 rounded-3xl border-2 border-green-700 bg-white text-xl font-black text-green-800 shadow-md hover:bg-green-50 sm:h-40"
      >
        {downloading === "xlsx" ? (
          <Loader2 className="size-14 animate-spin" />
        ) : (
          <span className="relative">
            <FileSpreadsheet className="size-14" strokeWidth={1.8} />
            <Download className="absolute -bottom-1 -left-3 size-7 rounded-full bg-green-700 p-1 text-white" />
          </span>
        )}
        {downloading === "xlsx" ? "מכין את הקובץ..." : "הורד Excel לעריכה"}
      </Button>
    </section>
  );
}
