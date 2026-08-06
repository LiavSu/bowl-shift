import { AlertCircle, Check, CircleHelp, UsersRound } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Badge } from "@/components/ui/badge";
import { getWorkerAvailability } from "@/lib/availability";
import { DAY_KEYS, DAY_NAMES_HE, type DayKey } from "@/lib/week";
import { RefreshButton } from "./refresh-button";

const SHORT_DAY_NAMES: Record<DayKey, string> = {
  sun: "יום ראשון",
  mon: "יום שני",
  tue: "יום שלישי",
  wed: "יום רביעי",
  thu: "יום חמישי",
  fri: "יום שישי",
  sat: "שבת",
};

function ShiftStatus({ available, label }: { available: boolean; label: string }) {
  return (
    <div
      className={
        available
          ? "flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-green-100 px-2 py-2 font-black text-green-900"
          : "flex min-h-11 items-center justify-center rounded-lg bg-slate-100 px-2 py-2 font-bold text-slate-500"
      }
    >
      {available && <Check className="size-5" strokeWidth={3} />}
      <span>{available ? label : `לא ${label}`}</span>
    </div>
  );
}

export default async function AvailabilityPage() {
  const result = await getWorkerAvailability();

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 pb-10 sm:p-7">
        <section className="flex flex-col items-start justify-between gap-4 rounded-3xl border-2 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-7">
          <div>
            <div className="mb-2 flex items-center gap-3">
              <UsersRound className="size-9 text-primary" />
              <h1 className="text-3xl font-black sm:text-4xl">זמינות העובדים</h1>
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              כאן רואים את המשמרות שכל עובד סימן בטופס.
            </p>
          </div>
          <RefreshButton />
        </section>

        {result.status !== "ready" ? (
          <section
            role="alert"
            className="flex items-start gap-4 rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 text-amber-950"
          >
            <AlertCircle className="mt-1 size-8 shrink-0" />
            <div>
              <h2 className="text-2xl font-black">לא ניתן להציג את התשובות</h2>
              <p className="mt-2 text-lg font-bold">{result.message}</p>
            </div>
          </section>
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border-2 bg-primary p-5 text-primary-foreground sm:col-span-2">
                <p className="text-base font-bold opacity-90">השבוע שמוצג</p>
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

            <aside className="flex items-start gap-3 rounded-2xl border-2 border-blue-200 bg-blue-50 p-4 text-blue-950">
              <CircleHelp className="mt-0.5 size-7 shrink-0" />
              <p className="text-lg font-bold leading-relaxed">
                משבצת ירוקה מסמנת שהעובד פנוי. “טרם מילא/ה” אומר שעדיין לא התקבלה תשובה מהעובד.
              </p>
            </aside>

            {result.workers.length === 0 ? (
              <section className="rounded-2xl border-2 border-dashed bg-white p-8 text-center">
                <h2 className="text-2xl font-black">עדיין אין עובדים להצגה</h2>
                <p className="mt-2 text-lg text-muted-foreground">
                  הוסיפו עובדים פעילים וצרו טופס זמינות חדש.
                </p>
              </section>
            ) : (
              <div className="flex flex-col gap-5">
                {result.workers.map((worker) => (
                  <article
                    key={worker.name}
                    className="overflow-hidden rounded-3xl border-2 bg-white shadow-sm"
                  >
                    <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 bg-slate-50 px-5 py-4 sm:px-6">
                      <h2 className="text-2xl font-black sm:text-3xl">{worker.name}</h2>
                      <Badge
                        className={
                          worker.responded
                            ? "bg-green-700 px-4 py-1.5 text-base text-white"
                            : "bg-amber-500 px-4 py-1.5 text-base text-amber-950"
                        }
                      >
                        {worker.responded ? "הטופס מולא" : "טרם מילא/ה"}
                      </Badge>
                    </header>

                    {worker.responded ? (
                      <div className="grid grid-cols-1 gap-3 p-4 min-[480px]:grid-cols-2 sm:p-6 lg:grid-cols-7">
                        {DAY_KEYS.map((day) => (
                          <section key={day} className="rounded-xl border-2 p-3">
                            <h3 className="mb-3 text-center text-lg font-black">
                              {SHORT_DAY_NAMES[day] || DAY_NAMES_HE[day]}
                            </h3>
                            <div className="flex flex-col gap-2">
                              <ShiftStatus
                                available={worker.availability[day].morning}
                                label="בוקר"
                              />
                              <ShiftStatus
                                available={worker.availability[day].evening}
                                label="ערב"
                              />
                            </div>
                          </section>
                        ))}
                      </div>
                    ) : (
                      <p className="p-6 text-center text-xl font-bold text-amber-800">
                        העובד עדיין לא שלח זמינות לשבוע הזה.
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}

            <p className="text-center text-base font-medium text-muted-foreground">
              הנתונים נטענו בשעה{" "}
              {new Intl.DateTimeFormat("he-IL", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Asia/Jerusalem",
              }).format(new Date(result.loadedAt))}
            </p>
          </>
        )}
      </main>
    </>
  );
}
