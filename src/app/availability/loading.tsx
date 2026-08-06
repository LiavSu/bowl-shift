import { AppHeader } from "@/components/app-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function AvailabilityLoading() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 p-4 sm:p-7">
        <div className="rounded-3xl border-2 bg-white p-6">
          <h1 className="text-3xl font-black">טוען את זמינות העובדים...</h1>
          <p className="mt-2 text-lg text-muted-foreground">נא להמתין רגע.</p>
        </div>
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-56 w-full rounded-3xl" />
        ))}
      </main>
    </>
  );
}
