"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Check, X, Banknote } from "lucide-react";

const FIELD =
  "h-8 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL = "mb-0.5 block text-xs font-medium text-muted-foreground";

export function DisposalStepActions({ requestId }: { requestId: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [remark, setRemark] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(action: "approve" | "reject") {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/disposals/${requestId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, remark: remark || null }),
      });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? t("common.error"));
        return;
      }
      toast.success(t("disposal.actioned"));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-2 rounded-md border bg-card p-4">
      <div className="min-w-[240px] flex-1">
        <label className={LABEL} htmlFor="da-remark">{t("disposal.actionRemark")}</label>
        <input id="da-remark" className={FIELD} value={remark} onChange={(e) => setRemark(e.target.value)} />
      </div>
      <Button size="sm" disabled={busy} onClick={() => act("approve")} className="bg-success text-white hover:bg-success/90">
        <Check className="mr-1.5 h-4 w-4" /> {t("disposal.approve")}
      </Button>
      <Button size="sm" variant="destructive" disabled={busy} onClick={() => act("reject")}>
        <X className="mr-1.5 h-4 w-4" /> {t("disposal.reject")}
      </Button>
    </div>
  );
}

export function RealisationForm({ requestId }: { requestId: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [saleDate, setSaleDate] = useState(new Date().toISOString().slice(0, 10));
  const [buyerName, setBuyerName] = useState("");
  const [buyerGstin, setBuyerGstin] = useState("");
  const [realisedAmount, setRealisedAmount] = useState("");
  const [receiptNo, setReceiptNo] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/disposals/${requestId}/realise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          saleDate,
          buyerName,
          buyerGstin: buyerGstin || null,
          realisedAmount,
          receiptNo: receiptNo || null,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? t("common.error"));
        return;
      }
      toast.success(t("disposal.realised"));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-md border bg-card p-4">
      <h2 className="mb-3 text-sm font-semibold">{t("disposal.realisation")}</h2>
      <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor="r-date">{t("disposal.saleDate")} *</label>
          <input id="r-date" type="date" className={FIELD} value={saleDate} onChange={(e) => setSaleDate(e.target.value)} required />
        </div>
        <div>
          <label className={LABEL} htmlFor="r-buyer">{t("disposal.buyerName")} *</label>
          <input id="r-buyer" className={FIELD} value={buyerName} onChange={(e) => setBuyerName(e.target.value)} required />
        </div>
        <div>
          <label className={LABEL} htmlFor="r-gstin">{t("disposal.buyerGstin")}</label>
          <input id="r-gstin" className={FIELD} value={buyerGstin} onChange={(e) => setBuyerGstin(e.target.value)} />
        </div>
        <div>
          <label className={LABEL} htmlFor="r-amount">{t("disposal.realisedAmount")} *</label>
          <input id="r-amount" type="number" min="0" step="0.01" className={FIELD} value={realisedAmount} onChange={(e) => setRealisedAmount(e.target.value)} required />
        </div>
        <div>
          <label className={LABEL} htmlFor="r-receipt">{t("disposal.receiptNo")}</label>
          <input id="r-receipt" className={FIELD} value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} />
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <Button type="submit" disabled={busy || !buyerName || !realisedAmount} className="bg-accent hover:bg-accent/90">
          <Banknote className="mr-1.5 h-4 w-4" />
          {t("disposal.recordRealisation")}
        </Button>
      </div>
    </form>
  );
}
