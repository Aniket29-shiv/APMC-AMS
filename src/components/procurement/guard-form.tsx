"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatINR, formatINRCompact } from "@/lib/format";
import { ShieldCheck, ArrowLeftRight, FileText } from "lucide-react";

type Option = { id: string; label: string; labelMr: string };
type Match = {
  id: string;
  assetCode: string;
  name: string;
  nameMr: string;
  status: string;
  apmc: string;
  apmcMr: string;
  idleDays: number | null;
  bookValue: number | null;
};

const FIELD =
  "h-8 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL = "mb-0.5 block text-xs font-medium text-muted-foreground";

export function GuardForm({ categories }: { categories: Option[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [item, setItem] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [estCost, setEstCost] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ id: string; intentNo: string; matches: Match[] } | null>(null);
  const [justification, setJustification] = useState("");

  async function check(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/procurement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestedItem: item,
          categoryId,
          quantity,
          estimatedUnitCost: estCost || null,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? t("common.error"));
        return;
      }
      setResult(body);
      toast.success(t("guard.intentCreated", { no: body.intentNo }));
    } finally {
      setBusy(false);
    }
  }

  async function act(action: "convert" | "justify", assetId?: string) {
    if (!result) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/procurement/${result.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, assetId, justification: justification || null }),
      });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? t("common.error"));
        return;
      }
      if (action === "convert") {
        toast.success(
          t("guard.transferRequested", {
            no: body.transferNo,
            amount: formatINRCompact(body.suppressed).replace("₹", ""),
          }),
          { duration: 8000 }
        );
      } else {
        toast.success(t("guard.justified", { no: result.intentNo }));
      }
      router.push("/procurement" as any);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
  const td = "px-3 py-1.5 text-sm";

  return (
    <div className="space-y-4">
      <form onSubmit={check} className="rounded-md border bg-card p-4">
        <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={LABEL} htmlFor="g-item">{t("guard.item")} *</label>
            <input id="g-item" className={FIELD} value={item} onChange={(e) => setItem(e.target.value)} required autoFocus />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL} htmlFor="g-cat">{t("guard.category")} *</label>
            <select id="g-cat" className={FIELD} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
              <option value="">{t("common.select")}…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{locale === "mr" ? c.labelMr : c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL} htmlFor="g-qty">{t("guard.quantity")} *</label>
            <input id="g-qty" type="number" min="1" className={FIELD} value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
          </div>
          <div>
            <label className={LABEL} htmlFor="g-cost">{t("guard.estCost")}</label>
            <input id="g-cost" type="number" min="0" step="0.01" className={FIELD} value={estCost} onChange={(e) => setEstCost(e.target.value)} />
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <Button type="submit" disabled={busy || !item || !categoryId || !!result} className="bg-accent hover:bg-accent/90">
            <ShieldCheck className="mr-1.5 h-4 w-4" />
            {t("guard.check")}
          </Button>
        </div>
      </form>

      {result && (
        <div className="space-y-3">
          {result.matches.length > 0 ? (
            <>
              <div className="rounded-md border border-warning/60 bg-amber-50 p-3 text-sm font-medium text-amber-900">
                {t("guard.matches", { count: result.matches.length })}
              </div>
              <div className="overflow-x-auto rounded-md border bg-card">
                <table className="w-full">
                  <thead className="border-b bg-muted/60">
                    <tr>
                      <th className={th}>{t("assets.columns.code")}</th>
                      <th className={th}>{t("assets.columns.name")}</th>
                      <th className={th}>{t("guard.custodian")}</th>
                      <th className={th}>{t("guard.idleDays")}</th>
                      <th className={th}>{t("assets.columns.bookValue")}</th>
                      <th className={th}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.matches.map((m) => (
                      <tr key={m.id} className="border-b last:border-0">
                        <td className={`${td} font-mono text-xs`}>{m.assetCode}</td>
                        <td className={td}>{locale === "mr" ? m.nameMr : m.name}</td>
                        <td className={td}>{locale === "mr" ? m.apmcMr : m.apmc}</td>
                        <td className={`${td} tabular-nums font-medium text-destructive`}>{m.idleDays ?? "—"}</td>
                        <td className={`${td} tabular-nums`}>{formatINR(m.bookValue)}</td>
                        <td className={`${td} text-right`}>
                          <Button size="sm" className="h-7 bg-accent text-xs hover:bg-accent/90" disabled={busy} onClick={() => act("convert", m.id)}>
                            <ArrowLeftRight className="mr-1 h-3.5 w-3.5" />
                            {t("guard.convert")}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
              {t("guard.noMatches")}
            </div>
          )}

          <div className="rounded-md border bg-card p-4">
            <label className={LABEL} htmlFor="g-just">{t("guard.justification")}</label>
            <textarea
              id="g-just"
              rows={2}
              className="w-full rounded-md border border-input bg-card px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
            />
            <div className="mt-2 flex justify-end">
              <Button variant="outline" size="sm" disabled={busy || justification.trim().length < 10} onClick={() => act("justify")}>
                <FileText className="mr-1.5 h-3.5 w-3.5" />
                {t("guard.justify")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
