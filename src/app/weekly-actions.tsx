"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  FilePlus2,
  Loader2,
  Share2,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createAvailabilityForm, buildSchedule } from "./shift-actions";
import { DownloadScheduleButton } from "./schedule-download-button";

export function WeeklyActions() {
  const [formUrl, setFormUrl] = useState<string | null>(null);
  const [weekLabel, setWeekLabel] = useState<string | null>(null);
  const [scheduleSent, setScheduleSent] = useState(false);
  const [creating, startCreate] = useTransition();
  const [building, startBuild] = useTransition();

  function onCreateForm() {
    setScheduleSent(false);
    startCreate(async () => {
      const result = await createAvailabilityForm();
      if (result.success && result.formUrl) {
        setFormUrl(result.formUrl);
        setWeekLabel(result.weekLabel ?? null);
        toast.success("הטופס מוכן לשיתוף!");
      } else {
        toast.error(result.error ?? "אירעה שגיאה ביצירת הטופס.");
      }
    });
  }

  function onBuildSchedule() {
    startBuild(async () => {
      const result = await buildSchedule();
      if (result.success) {
        setScheduleSent(true);
        toast.success("הבקשה נשלחה! הסידור וקובץ הזמינות יישלחו למייל.");
      } else {
        toast.error(result.error ?? "אירעה שגיאה בבניית הסידור.");
      }
    });
  }

  async function copyLink() {
    if (!formUrl) return;
    try {
      await navigator.clipboard.writeText(formUrl);
      toast.success("הקישור הועתק");
    } catch {
      toast.error("לא ניתן להעתיק. סמנו והעתיקו ידנית.");
    }
  }

  const whatsappHref = formUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `טופס הגשת משמרות${weekLabel ? ` לשבוע ${weekLabel}` : ""}:\n${formUrl}`
      )}`
    : "#";

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-8 p-6 w-full max-w-xl mx-auto">
      <h1 className="text-3xl font-black text-center">ניהול משמרות שבועי</h1>

      {/* שלב 1: יצירת טופס ההגשה ושיתופו */}
      <div className="w-full flex flex-col gap-4">
        <Button
          onClick={onCreateForm}
          disabled={creating}
          className="w-full h-44 sm:h-52 text-3xl font-black flex-col gap-4 rounded-3xl shadow-xl active:scale-[0.98] transition-transform"
        >
          {creating ? (
            <>
              <Loader2 className="size-16 animate-spin" />
              יוצר טופס...
            </>
          ) : (
            <>
              <FilePlus2 className="size-16" strokeWidth={1.8} />
              צור / עדכן טופס הגשה
            </>
          )}
        </Button>
        <p className="text-lg text-muted-foreground text-center leading-relaxed">
          יוצר טופס Google בעברית עם רשימת העובדים הפעילים ותאריכי השבוע הקרוב,
          ומחזיר קישור לשיתוף בוואטסאפ.
        </p>
      </div>

      {formUrl && (
        <div className="w-full flex flex-col gap-3 rounded-2xl border-2 border-border bg-muted/40 p-5">
          <div className="flex items-center gap-2 text-green-700 font-black text-xl">
            <CheckCircle2 className="size-6" />
            הטופס מוכן{weekLabel ? ` · שבוע ${weekLabel}` : ""}
          </div>
          <a
            href={formUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-base font-bold text-primary underline break-all flex items-center gap-2"
          >
            <ExternalLink className="size-5 shrink-0" />
            {formUrl}
          </a>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Button
              asChild
              className="h-14 flex-1 text-lg font-bold rounded-xl bg-[#25D366] hover:bg-[#1ebe5b] text-white"
            >
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                <Share2 className="size-6" />
                שיתוף בוואטסאפ
              </a>
            </Button>
            <Button
              onClick={copyLink}
              variant="outline"
              className="h-14 flex-1 text-lg font-bold rounded-xl border-2"
            >
              <ClipboardCopy className="size-6" />
              העתק קישור
            </Button>
          </div>
        </div>
      )}

      <div className="w-full border-t-2 border-dashed border-border" />

      <div className="w-full flex flex-col gap-4">
        <DownloadScheduleButton />
        <Button
          asChild
          variant="outline"
          className="h-28 w-full flex-col gap-3 rounded-3xl border-2 text-2xl font-black shadow-md"
        >
          <Link href="/availability">
            <UsersRound className="size-12" strokeWidth={1.8} />
            הורד קובץ זמינות עובדים
          </Link>
        </Button>
        <p className="text-center text-lg leading-relaxed text-muted-foreground">
          אפשר להוריד ישירות את הסידור המוכן או את קובץ הזמינות המלא.
        </p>
      </div>

      <div className="w-full border-t-2 border-dashed border-border" />

      {/* שלב 2: בניית הסידור אחרי שהעובדים מילאו את הטופס */}
      <div className="w-full flex flex-col gap-4">
        <Button
          onClick={onBuildSchedule}
          disabled={building}
          variant="secondary"
          className="w-full h-32 sm:h-36 text-2xl font-black flex-col gap-3 rounded-3xl border-2 border-border shadow-lg active:scale-[0.98] transition-transform"
        >
          {building ? (
            <>
              <Loader2 className="size-12 animate-spin" />
              שולח בקשה...
            </>
          ) : scheduleSent ? (
            <>
              <CheckCircle2 className="size-12 text-green-600" />
              נשלח! הקבצים בדרך למייל
            </>
          ) : (
            <>
              <CalendarCheck className="size-12" strokeWidth={1.8} />
              בנה סידור משמרות
            </>
          )}
        </Button>
        <p className="text-lg text-muted-foreground text-center leading-relaxed">
          לאחר שכל העובדים מילאו את הטופס - לחצו כאן. המערכת תקרא את התשובות,
          תבנה את הסידור ותשלח למייל גם אותו וגם את קובץ זמינות העובדים.
        </p>
      </div>
    </div>
  );
}
