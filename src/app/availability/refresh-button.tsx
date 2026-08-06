"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RefreshButton() {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      disabled={refreshing}
      onClick={() => startRefresh(() => router.refresh())}
      className="h-14 rounded-xl border-2 px-6 text-lg font-black"
    >
      {refreshing ? (
        <Loader2 className="size-6 animate-spin" />
      ) : (
        <RefreshCw className="size-6" />
      )}
      {refreshing ? "מעדכן..." : "רענון התשובות"}
    </Button>
  );
}
