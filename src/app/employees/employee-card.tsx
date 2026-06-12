"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import type { Employee } from "@/lib/types";
import { setEmployeeActive } from "./actions";
import { EmployeeFormDialog } from "./employee-form-dialog";

export function EmployeeCard({ employee }: { employee: Employee }) {
  const [pending, startTransition] = useTransition();

  function onToggleActive(checked: boolean) {
    startTransition(async () => {
      const result = await setEmployeeActive(employee.id, checked);
      if (result.success) {
        toast.success(
          checked
            ? `${employee.full_name} סומן כפעיל`
            : `${employee.full_name} סומן כלא פעיל`
        );
      } else {
        toast.error(result.error ?? "אירעה שגיאה");
      }
    });
  }

  const roles = [
    employee.role_priority_1,
    employee.role_priority_2,
    employee.role_priority_3,
  ].filter(Boolean) as string[];

  return (
    <div
      className={`bg-card rounded-2xl border-2 p-5 flex flex-col sm:flex-row sm:items-center gap-4 shadow-sm ${
        employee.is_active ? "" : "opacity-60 bg-muted"
      }`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="text-2xl font-black truncate">{employee.full_name}</h3>
          {!employee.is_active && (
            <Badge variant="secondary" className="text-base font-bold">
              לא פעיל
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          {roles.map((role, i) => (
            <Badge
              key={role}
              variant={i === 0 ? "default" : "outline"}
              className="text-base font-bold px-3 py-1"
            >
              {i + 1}. {role}
            </Badge>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4 justify-between sm:justify-end shrink-0">
        <div className="flex items-center gap-2">
          <Label
            htmlFor={`active-${employee.id}`}
            className="text-base font-bold text-muted-foreground"
          >
            פעיל
          </Label>
          <Switch
            id={`active-${employee.id}`}
            checked={employee.is_active}
            onCheckedChange={onToggleActive}
            disabled={pending}
            className="scale-125"
          />
        </div>
        <EmployeeFormDialog employee={employee} />
      </div>
    </div>
  );
}
