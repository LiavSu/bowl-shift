import { Users, FileDown } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { Employee } from "@/lib/types";
import { EmployeeCard } from "./employee-card";
import { EmployeeFormDialog } from "./employee-form-dialog";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .select("*")
    .order("is_active", { ascending: false })
    .order("full_name");

  const employees = (data ?? []) as Employee[];
  const activeCount = employees.filter((e) => e.is_active).length;

  return (
    <>
      <AppHeader />
      <main className="flex-1 w-full max-w-5xl mx-auto p-4 sm:p-6 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-2">
          <div>
            <h1 className="text-3xl font-black">ניהול עובדים</h1>
            <p className="text-lg text-muted-foreground mt-1">
              {employees.length > 0
                ? `${employees.length} עובדים ברשימה, מתוכם ${activeCount} פעילים`
                : "הרשימה ריקה - הוסיפו את העובד הראשון"}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              asChild
              variant="outline"
              className="h-16 px-6 text-lg font-bold border-2"
            >
              <a href="/api/availability-form">
                <FileDown className="size-6" />
                הורד טופס הגשה (Excel)
              </a>
            </Button>
            <EmployeeFormDialog />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="text-destructive text-xl font-bold bg-destructive/10 rounded-xl p-5 text-center"
          >
            שגיאה בטעינת רשימת העובדים. ודאו שהחיבור ל-Supabase מוגדר ושסקריפט
            ה-SQL הורץ.
          </p>
        )}

        {!error && employees.length === 0 && (
          <div className="flex flex-col items-center gap-4 py-16 text-muted-foreground">
            <Users className="size-20" strokeWidth={1} />
            <p className="text-xl">עדיין אין עובדים במערכת</p>
          </div>
        )}

        <div className="flex flex-col gap-4 pb-8">
          {employees.map((employee) => (
            <EmployeeCard key={employee.id} employee={employee} />
          ))}
        </div>
      </main>
    </>
  );
}
