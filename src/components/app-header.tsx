import Link from "next/link";
import { CalendarCheck, Users, LogOut, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logout } from "@/app/login/actions";

export function AppHeader() {
  return (
    <header className="bg-primary text-primary-foreground shadow-md">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-4 py-3 sm:flex-row sm:justify-between">
        <Link href="/" className="shrink-0 text-2xl font-black tracking-tight">
          ניהול משמרות
        </Link>
        <nav aria-label="תפריט ראשי" className="grid w-full grid-cols-2 gap-1 sm:flex sm:w-auto sm:items-center sm:gap-2">
          <Button
            asChild
            variant="ghost"
            className="h-12 px-3 text-base font-bold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground sm:px-5 sm:text-lg"
          >
            <Link href="/">
              <CalendarCheck className="size-5" />
              <span>משמרות</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            className="h-12 px-3 text-base font-bold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground sm:px-5 sm:text-lg"
          >
            <Link href="/availability">
              <UsersRound className="size-5" />
              <span>זמינות</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            className="h-12 px-3 text-base font-bold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground sm:px-5 sm:text-lg"
          >
            <Link href="/employees">
              <Users className="size-5" />
              <span>עובדים</span>
            </Link>
          </Button>
          <form action={logout}>
            <Button
              type="submit"
              variant="ghost"
              className="h-12 w-full px-3 text-base font-bold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground sm:px-5 sm:text-lg"
            >
              <LogOut className="size-5" />
              <span>יציאה</span>
            </Button>
          </form>
        </nav>
      </div>
    </header>
  );
}
