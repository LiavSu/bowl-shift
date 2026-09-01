import { AlertCircle, CheckCircle2, FileSpreadsheet } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { getWorkerAvailability } from "@/lib/availability";
import { DownloadAvailabilityButton } from "./download-button";

export default async function AvailabilityPage() {
  const result = await getWorkerAvailability();

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 pb-10 sm:p-7">
        <section className="rounded-3xl border-2 bg-white p-6 text-center shadow-sm sm:p-8">
          <FileSpreadsheet className="mx-auto size-14 text-green-700" />
          <h1 className="mt-3 text-3xl font-black sm:text-4xl">קובץ זמינות עובדים</h1>
          <p className="mt-3 text-lg font-medium leading-relaxed text-muted-foreground">
            הורידו PDF מוכן להדפסה או קובץ Excel לעריכה, עם הזמינות של כל העובדים.
          </p>
        </section>

        {result.status !== "ready" ? (
          <section
            role="alert"
            className="flex items-start gap-4 rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 text-amber-950"
          >
            <AlertCircle className="mt-1 size-8 shrink-0" />
            <div>
              <h2 className="text-2xl font-black">לא ניתן ליצור את הקובץ</h2>
              <p className="mt-2 text-lg font-bold">{result.message}</p>
            </div>
          </section>
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border-2 bg-primary p-5 text-primary-foreground">
                <p className="text-base font-bold opacity-90">השבוע בקובץ</p>
                <p className="mt-1 text-3xl font-black">{result.week || "השבוע הנוכחי"}</p>
              </div>
              <div className="rounded-2xl border-2 bg-white p-5">
                <p className="text-base font-bold text-muted-foreground">מילאו את הטופס</p>
                <p className="mt-1 text-3xl font-black">
                  {result.workers.filter((worker) => worker.responded).length} מתוך{" "}
                  {result.workers.length}
                </p>
              </div>
            </section>

            <DownloadAvailabilityButton />

            <section className="rounded-2xl border-2 border-green-200 bg-green-50 p-5 text-green-950">
              <h2 className="flex items-center gap-2 text-xl font-black">
                <CheckCircle2 className="size-7" />
                מה יהיה בקובץ?
              </h2>
              <ul className="mt-3 list-inside list-disc space-y-2 text-lg font-bold leading-relaxed">
                <li>כל העובדים בטבלה אחת</li>
                <li>זמינות בוקר וערב לכל יום</li>
                <li>סימון ברור של מי שעדיין לא מילא את הטופס</li>
                <li>PDF מוכן להדפסה בעמוד אחד לרוחב</li>
              </ul>
            </section>
          </>
        )}
      </main>
    </>
  );
}
