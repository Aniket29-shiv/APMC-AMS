"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AssetCombobox, type AssetOption } from "./asset-combobox";
import { formatDateIN } from "@/lib/format";
import { ArrowLeftRight } from "lucide-react";

type Option = { id: string; label: string; labelMr: string };

export function TransferForm({ initialAsset }: { initialAsset: AssetOption | null }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [asset, setAsset] = useState<AssetOption | null>(initialAsset);
  const [orgs, setOrgs] = useState<Option[]>([]);
  const [toOrgId, setToOrgId] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/v1/masters/options?type=organisations-all")
      .then((r) => r.json())
      .then(setOrgs)
      .catch(() => setOrgs([]));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!asset || !toOrgId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId: asset.id, toOrgId, reason: reason || null }),
      });
      const body = await res.json();
      if (!res.ok) {
        if (body.error === "FY_LOCKED") toast.error(t("period.fyLockedError", { fy: body.fy }));
        else if (body.error === "DATE_LOCKED") toast.error(t("period.dateLockedError", { date: formatDateIN(body.date) }));
        else if (body.error === "SAME_ORG") toast.error(t("movement.sameOrgError"));
        else if (body.error === "TRANSFER_OPEN") toast.error(`${t("common.error")}: ${body.transferNo}`);
        else toast.error(t("common.error"));
        return;
      }
      toast.success(t("movement.transferCreated", { no: body.transferNo }));
      router.push(`/transfers/${body.id}` as any);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="rounded-md border bg-card p-4">
        <div className="space-y-3">
          <div>
            <label className="mb-0.5 block text-xs font-medium text-muted-foreground">
              {t("movement.selectAsset")} *
            </label>
            <AssetCombobox value={asset} onChange={setAsset} autoFocus={!initialAsset} />
          </div>
          <div>
            <label className="mb-0.5 block text-xs font-medium text-muted-foreground" htmlFor="t-org">
              {t("movement.toOrg")} *
            </label>
            <select
              id="t-org"
              className="h-8 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={toOrgId}
              onChange={(e) => setToOrgId(e.target.value)}
              required
            >
              <option value="">{t("common.select")}…</option>
              {orgs
                .filter((o) => o.id !== asset?.orgId)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {locale === "mr" ? o.labelMr : o.label}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="mb-0.5 block text-xs font-medium text-muted-foreground" htmlFor="t-reason">
              {t("movement.reason")}
            </label>
            <textarea
              id="t-reason"
              rows={2}
              className="w-full rounded-md border border-input bg-card px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!asset || !toOrgId || saving} className="bg-accent hover:bg-accent/90">
          <ArrowLeftRight className="mr-1.5 h-4 w-4" />
          {t("common.submit")}
        </Button>
      </div>
    </form>
  );
}
