"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ROLES, type Employee } from "@/lib/types";
import {
  createEmployee,
  updateEmployee,
  deleteEmployee,
} from "./actions";

const NONE = "__none__";

function RoleSelect({
  name,
  label,
  defaultValue,
  required,
}: {
  name: string;
  label: string;
  defaultValue: string | null;
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name} className="text-lg font-bold">
        {label}
      </Label>
      <Select name={name} defaultValue={defaultValue ?? (required ? undefined : NONE)}>
        <SelectTrigger id={name} className="h-14 text-lg w-full" size="default">
          <SelectValue placeholder="בחרו תפקיד..." />
        </SelectTrigger>
        <SelectContent>
          {!required && (
            <SelectItem value={NONE} className="text-lg py-3">
              ללא
            </SelectItem>
          )}
          {ROLES.map((role) => (
            <SelectItem key={role} value={role} className="text-lg py-3">
              {role}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function EmployeeFormDialog({ employee }: { employee?: Employee }) {
  const isEdit = Boolean(employee);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    // "ללא" נחשב כאילו לא נבחר תפקיד
    for (const key of ["role_priority_2", "role_priority_3"]) {
      if (formData.get(key) === NONE) formData.delete(key);
    }
    startTransition(async () => {
      const result = isEdit
        ? await updateEmployee(employee!.id, formData)
        : await createEmployee(formData);
      if (result.success) {
        toast.success(isEdit ? "העובד עודכן בהצלחה" : "העובד נוסף בהצלחה");
        setOpen(false);
      } else {
        toast.error(result.error ?? "אירעה שגיאה");
      }
    });
  }

  function onDelete() {
    startTransition(async () => {
      const result = await deleteEmployee(employee!.id);
      if (result.success) {
        toast.success("העובד נמחק");
        setOpen(false);
      } else {
        toast.error(result.error ?? "אירעה שגיאה");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button
            variant="outline"
            className="h-14 px-6 text-lg font-bold border-2 shrink-0"
          >
            <Pencil className="size-5" />
            עריכה
          </Button>
        ) : (
          <Button className="h-16 px-8 text-xl font-bold shadow-md">
            <Plus className="size-7" />
            הוספת עובד חדש
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black">
            {isEdit ? `עריכת עובד: ${employee!.full_name}` : "הוספת עובד חדש"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-5 mt-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="full_name" className="text-lg font-bold">
              שם מלא
            </Label>
            <Input
              id="full_name"
              name="full_name"
              required
              defaultValue={employee?.full_name ?? ""}
              className="h-14 text-lg"
              placeholder="לדוגמה: ישראל ישראלי"
            />
          </div>

          <RoleSelect
            name="role_priority_1"
            label="תפקיד בעדיפות ראשונה (חובה)"
            defaultValue={employee?.role_priority_1 ?? null}
            required
          />
          <RoleSelect
            name="role_priority_2"
            label="תפקיד בעדיפות שנייה"
            defaultValue={employee?.role_priority_2 ?? null}
          />
          <RoleSelect
            name="role_priority_3"
            label="תפקיד בעדיפות שלישית"
            defaultValue={employee?.role_priority_3 ?? null}
          />

          <div className="flex items-center justify-between rounded-xl border-2 p-4">
            <Label htmlFor="is_active" className="text-lg font-bold">
              עובד פעיל
            </Label>
            <Switch
              id="is_active"
              name="is_active"
              defaultChecked={employee?.is_active ?? true}
              className="scale-125"
            />
          </div>

          <Button
            type="submit"
            disabled={pending}
            className="h-16 text-xl font-bold"
          >
            {pending ? (
              <Loader2 className="size-6 animate-spin" />
            ) : isEdit ? (
              "שמירת שינויים"
            ) : (
              "הוספת העובד"
            )}
          </Button>

          {isEdit && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-14 text-lg font-bold text-destructive border-destructive/40 border-2 hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-5" />
                  מחיקת העובד לצמיתות
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-2xl">
                    למחוק את {employee!.full_name}?
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-lg">
                    פעולה זו תמחק את העובד לצמיתות ולא ניתן לבטל אותה. אם
                    העובד רק הפסיק לעבוד זמנית - עדיף לכבות את &quot;עובד
                    פעיל&quot;.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="h-14 text-lg font-bold">
                    ביטול
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={onDelete}
                    className="h-14 text-lg font-bold bg-destructive hover:bg-destructive/90"
                  >
                    כן, למחוק
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
