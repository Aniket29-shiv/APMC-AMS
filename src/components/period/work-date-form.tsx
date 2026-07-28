"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDateIN } from "@/lib/format";

export function WorkDateForm({ current }: { current: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [date, setDate] = useState(current.slice(0, 10));
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/me/work-date", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date }),
      });
      const body = await res.json();
      if (!res.ok) {
        if (body.error === "FY_LOCKED") toast.error(t("period.fyLockedError", { fy: body.fy }));
        else if (body.error === "DATE_LOCKED")
          toast.error(t("period.dateLockedError", { date: formatDateIN(body.date) }));
        else toast.error(t("common.error"));
        return;
      }
      toast.success(t("period.workDateChanged", { date: formatDateIN(date) }));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-end gap-2">
      <div>
        <label htmlFor="work-date" className="mb-0.5 block text-xs font-medium text-muted-foreground">
          {t("period.workDateTitle")}
        </label>
        <input
          id="work-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-9 rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      <Button onClick={save} disabled={busy}>
        {t("common.save")}
      </Button>
    </div>
  );
}
