"use client";

import { useTransition } from "react";
import { FilePlus2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createAvailabilityForm } from "@/app/shift-actions";

export function CreateFormButton() {
  const [pending, start] = useTransition();

  function onClick() {
    start(async () => {
      const result = await createAvailabilityForm();
      if (!result.success || !result.formUrl) {
        toast.error(result.error ?? "אירעה שגיאה ביצירת הטופס.");
        return;
      }
      const url = result.formUrl;
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        // ההעתקה עלולה להיכשל בהקשר לא מאובטח - לא קריטי
      }
      toast.success("הטופס מוכן! הקישור הועתק", {
        description: url,
        duration: 10_000,
        action: {
          label: "שיתוף בוואטסאפ",
          onClick: () =>
            window.open(
              `https://wa.me/?text=${encodeURIComponent(
                `טופס הגשת משמרות${
                  result.weekLabel ? ` לשבוע ${result.weekLabel}` : ""
                }:\n${url}`
              )}`,
              "_blank"
            ),
        },
      });
    });
  }

  return (
    <Button
      onClick={onClick}
      disabled={pending}
      variant="outline"
      className="h-16 px-6 text-lg font-bold border-2"
    >
      {pending ? (
        <>
          <Loader2 className="size-6 animate-spin" />
          יוצר טופס...
        </>
      ) : (
        <>
          <FilePlus2 className="size-6" />
          צור / עדכן טופס הגשה
        </>
      )}
    </Button>
  );
}
