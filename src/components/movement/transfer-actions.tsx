"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDateIN } from "@/lib/format";
import { Check, X, Truck, PackageCheck } from "lucide-react";

type Option = { id: string; label: string; labelMr: string };

export function TransferActions({
  transferId,
  actions,
  dispatchCondition,
  toOrgId,
}: {
  transferId: string;
  actions: string[];
  dispatchCondition: string | null;
  toOrgId: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [condition, setCondition] = useState(dispatchCondition ?? "GOOD");
  const [locations, setLocations] = useState<Option[]>([]);
  const [toLocationId, setToLocationId] = useState("");
  const [discrepancyNote, setDiscrepancyNote] = useState("");

  const canReceive = actions.includes("receive");

  useEffect(() => {
    if (!canReceive) return;
    fetch(`/api/v1/masters/options?type=locations&orgId=${toOrgId}`)
      .then((r) => r.json())
      .then((data) => setLocations(Array.isArray(data) ? data : []))
      .catch(() => setLocations([]));
  }, [canReceive, toOrgId]);

  const discrepancyNeeded =
    canReceive && !!dispatchCondition && condition !== dispatchCondition;

  async function act(action: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/transfers/${transferId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          condition: action === "dispatch" || action === "receive" ? condition : undefined,
          toLocationId: action === "receive" && toLocationId ? toLocationId : undefined,
          discrepancyNote: discrepancyNote || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        if (body.error === "FY_LOCKED") toast.error(t("period.fyLockedError", { fy: body.fy }));
        else if (body.error === "DATE_LOCKED") toast.error(t("period.dateLockedError", { date: formatDateIN(body.date) }));
        else if (body.error === "DISCREPANCY_NOTE_REQUIRED") toast.error(t("movement.discrepancyRequired"));
        else toast.error(body.error ?? t("common.error"));
        return;
      }
      toast.success(t("movement.actionDone"));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!actions.length) return null;

  const FIELD =
    "h-8 rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="space-y-3 rounded-md border bg-card p-4">
      {(actions.includes("dispatch") || canReceive) && (
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-0.5 block text-xs font-medium text-muted-foreground" htmlFor="ta-cond">
              {canReceive ? t("movement.receivedCondition") : t("movement.dispatchCondition")}
            </label>
            <select id="ta-cond" className={FIELD} value={condition} onChange={(e) => setCondition(e.target.value)}>
              {(["NEW", "GOOD", "FAIR", "POOR", "UNSERVICEABLE"] as const).map((c) => (
                <option key={c} value={c}>{t(`enums.condition.${c}`)}</option>
              ))}
            </select>
          </div>
          {canReceive && (
            <div>
              <label className="mb-0.5 block text-xs font-medium text-muted-foreground" htmlFor="ta-loc">
                {t("movement.receiveLocation")}
              </label>
              <select id="ta-loc" className={`${FIELD} max-w-[240px]`} value={toLocationId} onChange={(e) => setToLocationId(e.target.value)}>
                <option value="">{t("common.select")}…</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>{locale === "mr" ? l.labelMr : l.label}</option>
                ))}
              </select>
            </div>
          )}
          {discrepancyNeeded && (
            <div className="w-full">
              <label className="mb-0.5 block text-xs font-medium text-warning" htmlFor="ta-disc">
                {t("movement.discrepancy")} *
              </label>
              <input
                id="ta-disc"
                className={`${FIELD} w-full`}
                value={discrepancyNote}
                onChange={(e) => setDiscrepancyNote(e.target.value)}
                placeholder={t("movement.discrepancyRequired")}
              />
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {actions.includes("approve") && (
          <Button size="sm" disabled={busy} onClick={() => act("approve")} className="bg-success text-white hover:bg-success/90">
            <Check className="mr-1.5 h-4 w-4" /> {t("movement.approve")}
          </Button>
        )}
        {actions.includes("reject") && (
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => act("reject")}>
            <X className="mr-1.5 h-4 w-4" /> {t("movement.reject")}
          </Button>
        )}
        {actions.includes("dispatch") && (
          <Button size="sm" disabled={busy} onClick={() => act("dispatch")} className="bg-accent hover:bg-accent/90">
            <Truck className="mr-1.5 h-4 w-4" /> {t("movement.dispatch")}
          </Button>
        )}
        {canReceive && (
          <Button
            size="sm"
            disabled={busy || (discrepancyNeeded && !discrepancyNote.trim())}
            onClick={() => act("receive")}
            className="bg-accent hover:bg-accent/90"
          >
            <PackageCheck className="mr-1.5 h-4 w-4" /> {t("movement.receive")}
          </Button>
        )}
      </div>
    </div>
  );
}
