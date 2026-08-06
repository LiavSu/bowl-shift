"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2 } from "lucide-react";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);

  return (
    <Card className="w-full max-w-md shadow-lg border-2">
      <CardHeader className="text-center pb-2">
        <CardTitle className="text-3xl font-black text-primary">
          ניהול משמרות
        </CardTitle>
        <p className="text-lg text-muted-foreground mt-2">
          כניסה למערכת ניהול העובדים
        </p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-6 mt-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="email" className="text-lg font-bold">
              אימייל
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              dir="ltr"
              className="h-14 text-lg text-left"
              placeholder="name@example.com"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password" className="text-lg font-bold">
              סיסמה
            </Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              dir="ltr"
              className="h-14 text-lg text-left"
            />
          </div>

          {state.error && (
            <p
              role="alert"
              className="text-destructive text-lg font-bold bg-destructive/10 rounded-lg p-3 text-center"
            >
              {state.error}
            </p>
          )}

          <Button
            type="submit"
            disabled={pending}
            className="h-16 text-xl font-bold"
          >
            {pending ? (
              <>
                <Loader2 className="size-6 animate-spin" />
                מתחבר...
              </>
            ) : (
              "כניסה"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
