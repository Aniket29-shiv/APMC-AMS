"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AssetCombobox, type AssetOption } from "@/components/movement/asset-combobox";
import { formatDateIN } from "@/lib/format";
import { Trash2, X } from "lucide-react";

const FIELD =
  "h-8 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL = "mb-0.5 block text-xs font-medium text-muted-foreground";

export function DisposalForm({ initialAsset }: { initialAsset: AssetOption | null }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [items, setItems] = useState<AssetOption[]>(initialAsset ? [initialAsset] : []);
  const [picker, setPicker] = useState<AssetOption | null>(null);
  const [reason, setReason] = useState("OBSOLETE");
  const [method, setMethod] = useState("SCRAP_SALE");
  const [reservePrice, setReservePrice] = useState("");
  const [committeeRemark, setCommitteeRemark] = useState("");
  const [saving, setSaving] = useState(false);

  function addPicked(asset: AssetOption | null) {
    if (asset && !items.some((i) => i.id === asset.id)) {
      if (items.length && items[0].orgId !== asset.orgId) {
        toast.error(t("common.error"));
        return;
      }
      setItems((prev) => [...prev, asset]);
    }
    setPicker(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!items.length) {
      toast.error(t("disposal.noAssets"));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/v1/disposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetIds: items.map((i) => i.id),
          reason,
          method,
          reservePrice: reservePrice || null,
          committeeRemark: committeeRemark || null,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        if (body.error === "FY_LOCKED") toast.error(t("period.fyLockedError", { fy: body.fy }));
        else if (body.error === "DATE_LOCKED") toast.error(t("period.dateLockedError", { date: formatDateIN(body.date) }));
        else toast.error(body.error ?? t("common.error"));
        return;
      }
      toast.success(t("disposal.created", { no: body.requestNo }));
      router.push(`/disposals/${body.id}` as any);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="rounded-md border bg-card p-4">
        <label className={LABEL}>{t("disposal.items")} *</label>
        <ul className="mb-2 space-y-1.5">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between rounded border bg-muted/30 px-2 py-1.5 text-sm">
              <span className="truncate">
                <span className="font-mono text-xs text-primary">{item.assetCode}</span>{" "}
                — {locale === "mr" ? item.nameMr : item.name}
              </span>
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                aria-label={t("common.delete")}
                className="text-muted-foreground hover:text-destructive"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        <AssetCombobox value={picker} onChange={addPicked} autoFocus={!items.length} />

        <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2">
          <div>
            <label className={LABEL} htmlFor="d-reason">{t("disposal.reason")} *</label>
            <select id="d-reason" className={FIELD} value={reason} onChange={(e) => setReason(e.target.value)}>
              {(["OBSOLETE", "BEYOND_ECONOMIC_REPAIR", "DAMAGED", "LOST", "SURPLUS"] as const).map((r) => (
                <option key={r} value={r}>{t(`disposal.reasons.${r}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL} htmlFor="d-method">{t("disposal.method")} *</label>
            <select id="d-method" className={FIELD} value={method} onChange={(e) => setMethod(e.target.value)}>
              {(["SCRAP_SALE", "AUCTION", "E_AUCTION", "BUYBACK", "TRANSFER", "WRITE_OFF"] as const).map((m) => (
                <option key={m} value={m}>{t(`disposal.methods.${m}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL} htmlFor="d-reserve">{t("disposal.reservePrice")}</label>
            <input id="d-reserve" type="number" min="0" step="0.01" className={FIELD} value={reservePrice} onChange={(e) => setReservePrice(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL} htmlFor="d-remark">{t("disposal.committeeRemark")}</label>
            <textarea id="d-remark" rows={2} className="w-full rounded-md border border-input bg-card px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" value={committeeRemark} onChange={(e) => setCommitteeRemark(e.target.value)} />
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{t("disposal.boardNote")}</p>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>{t("common.cancel")}</Button>
        <Button type="submit" disabled={saving || !items.length} className="bg-accent hover:bg-accent/90">
          <Trash2 className="mr-1.5 h-4 w-4" />
          {t("common.submit")}
        </Button>
      </div>
    </form>
  );
}
