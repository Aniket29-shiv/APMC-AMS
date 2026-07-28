"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function DateLockForm({ fyCode, current }: { fyCode: string; current: string | null }) {
  const t = useTranslations();
  const router = useRouter();
  const [date, setDate] = useState(current ? current.slice(0, 10) : "");
  const [busy, setBusy] = useState(false);

  async function save(clear = false) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/financial-years", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set-date-lock",
          code: fyCode,
          dateLockBefore: clear ? null : date || null,
        }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      toast.success(t("common.confirm"));
      if (clear) setDate("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-end gap-2">
      <div>
        <label htmlFor="date-lock" className="mb-0.5 block text-xs font-medium text-muted-foreground">
          {t("period.dateLock")} ({fyCode})
        </label>
        <input
          id="date-lock"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-9 rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      <Button onClick={() => save(false)} disabled={busy || !date}>
        {t("common.save")}
      </Button>
      {current && (
        <Button variant="outline" onClick={() => save(true)} disabled={busy}>
          {t("common.clearFilters")}
        </Button>
      )}
    </div>
  );
}
