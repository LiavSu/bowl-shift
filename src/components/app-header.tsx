import Link from "next/link";
import { CalendarCheck, Users, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logout } from "@/app/login/actions";

export function AppHeader() {
  return (
    <header className="bg-primary text-primary-foreground shadow-md">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
        <Link href="/" className="text-2xl font-black tracking-tight shrink-0">
          BowlShift
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <Button
            asChild
            variant="ghost"
            className="h-12 px-3 sm:px-5 text-base sm:text-lg font-bold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
          >
            <Link href="/">
              <CalendarCheck className="size-5" />
              <span className="hidden sm:inline">משמרות</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            className="h-12 px-3 sm:px-5 text-base sm:text-lg font-bold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
          >
            <Link href="/employees">
              <Users className="size-5" />
              <span className="hidden sm:inline">ניהול עובדים</span>
            </Link>
          </Button>
          <form action={logout}>
            <Button
              type="submit"
              variant="ghost"
              className="h-12 px-3 sm:px-5 text-base sm:text-lg font-bold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
            >
              <LogOut className="size-5" />
              <span className="hidden sm:inline">יציאה</span>
            </Button>
          </form>
        </nav>
      </div>
    </header>
  );
}
