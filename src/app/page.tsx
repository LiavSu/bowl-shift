import { AppHeader } from "@/components/app-header";
import { WeeklyActions } from "./weekly-actions";

export default function HomePage() {
  return (
    <>
      <AppHeader />
      <main className="flex-1 flex flex-col">
        <WeeklyActions />
      </main>
    </>
  );
}
