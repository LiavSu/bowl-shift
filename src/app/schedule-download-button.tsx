"use client";

import { useState } from "react";
import { CalendarCheck, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

function filenameFromHeader(disposition: string | null): string {
  const match = disposition?.match(/filename\*=UTF-8''([^;]+)/i);
  if (!match) return "סידור-משמרות.xlsx";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return "סידור-משמרות.xlsx";
  }
}

export function DownloadScheduleButton() {
  const [downloading, setDownloading] = useState(false);

  async function downloadWorkbook() {
    setDownloading(true);
    try {
      const response = await fetch("/api/schedule-xlsx", {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        toast.error(body?.error ?? "לא הצלחנו ליצור את הסידור. נסו שוב.");
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filenameFromHeader(response.headers.get("content-disposition"));
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("קובץ הסידור הורד בהצלחה");
    } catch {
      toast.error("לא הצלחנו להוריד את הסידור. בדקו את החיבור ונסו שוב.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Button
      type="button"
      onClick={downloadWorkbook}
      disabled={downloading}
      className="h-28 w-full flex-col gap-3 rounded-3xl bg-green-700 text-2xl font-black text-white shadow-lg hover:bg-green-800"
    >
      {downloading ? (
        <Loader2 className="size-12 animate-spin" />
      ) : (
        <span className="relative">
          <CalendarCheck className="size-12" strokeWidth={1.8} />
          <Download className="absolute -bottom-1 -left-3 size-7 rounded-full bg-white p-1 text-green-800" />
        </span>
      )}
      {downloading ? "מכין את הסידור..." : "הורד סידור משמרות Excel"}
    </Button>
  );
}
