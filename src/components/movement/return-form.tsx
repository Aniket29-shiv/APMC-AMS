"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDateIN } from "@/lib/format";
import { Undo2 } from "lucide-react";

export function ReturnForm({
  assignmentId,
  defaultCondition,
}: {
  assignmentId: string;
  defaultCondition: string;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [condition, setCondition] = useState(defaultCondition);
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/assignments/${assignmentId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnCondition: condition, remarks: remarks || null }),
      });
      const body = await res.json();
      if (!res.ok) {
        if (body.error === "FY_LOCKED") toast.error(t("period.fyLockedError", { fy: body.fy }));
        else if (body.error === "DATE_LOCKED") toast.error(t("period.dateLockedError", { date: formatDateIN(body.date) }));
        else toast.error(t("common.error"));
        return;
      }
      toast.success(t("movement.returned"));
      if (body.woNumber) {
        toast.warning(
          t("movement.autoWo", { condition: t(`enums.condition.${condition}`), wo: body.woNumber }),
          { duration: 8000 }
        );
      }
      router.push(`/assignments/${assignmentId}/memo` as any);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <label className="mb-0.5 block text-xs font-medium text-muted-foreground" htmlFor="r-cond">
          {t("movement.returnCondition")} *
        </label>
        <select
          id="r-cond"
          className="h-8 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
          autoFocus
        >
          {(["NEW", "GOOD", "FAIR", "POOR", "UNSERVICEABLE"] as const).map((c) => (
            <option key={c} value={c}>{t(`enums.condition.${c}`)}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-0.5 block text-xs font-medium text-muted-foreground" htmlFor="r-rem">
          {t("movement.remarks")}
        </label>
        <textarea
          id="r-rem"
          rows={2}
          className="w-full rounded-md border border-input bg-card px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={saving} className="bg-accent hover:bg-accent/90">
          <Undo2 className="mr-1.5 h-4 w-4" />
          {t("movement.returnAction")}
        </Button>
      </div>
    </form>
  );
}
