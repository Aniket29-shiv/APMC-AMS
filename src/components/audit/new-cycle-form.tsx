"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ClipboardCheck } from "lucide-react";

type Option = { id: string; label: string; labelMr: string };

const FIELD =
  "h-8 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const LABEL = "mb-0.5 block text-xs font-medium text-muted-foreground";

export function NewCycleForm({
  organisations,
  categories,
}: {
  organisations: Option[];
  categories: Option[];
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [name, setName] = useState("");
  const [orgId, setOrgId] = useState(organisations.length === 1 ? organisations[0].id : "");
  const [locations, setLocations] = useState<Option[]>([]);
  const [scopeLocationId, setScopeLocationId] = useState("");
  const [scopeCategoryId, setScopeCategoryId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!orgId) return setLocations([]);
    fetch(`/api/v1/masters/options?type=locations&orgId=${orgId}`)
      .then((r) => r.json())
      .then((d) => setLocations(Array.isArray(d) ? d : []))
      .catch(() => setLocations([]));
  }, [orgId]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/audits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          organisationId: orgId,
          scopeLocationId: scopeLocationId || null,
          scopeCategoryId: scopeCategoryId || null,
          startDate,
          endDate,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? t("common.error"));
        return;
      }
      toast.success(t("verification.created", { count: body.lines }));
      router.push(`/audits/${body.id}` as any);
    } finally {
      setSaving(false);
    }
  }

  const optLabel = (o: Option) => (locale === "mr" ? o.labelMr : o.label);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 rounded-md border bg-card p-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor="ac-name">{t("verification.cycleName")} *</label>
          <input id="ac-name" className={FIELD} value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </div>
        <div>
          <label className={LABEL} htmlFor="ac-org">{t("assets.filters.apmc")} *</label>
          <select id="ac-org" className={FIELD} value={orgId} onChange={(e) => setOrgId(e.target.value)} required>
            <option value="">{t("common.select")}…</option>
            {organisations.map((o) => (
              <option key={o.id} value={o.id}>{optLabel(o)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="ac-loc">{t("verification.scopeLocation")}</label>
          <select id="ac-loc" className={FIELD} value={scopeLocationId} onChange={(e) => setScopeLocationId(e.target.value)} disabled={!locations.length}>
            <option value="">{t("common.all")}</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{optLabel(l)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="ac-cat">{t("verification.scopeCategory")}</label>
          <select id="ac-cat" className={FIELD} value={scopeCategoryId} onChange={(e) => setScopeCategoryId(e.target.value)}>
            <option value="">{t("common.all")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{optLabel(c)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="ac-start">{t("verification.startDate")} *</label>
          <input id="ac-start" type="date" className={FIELD} value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </div>
        <div>
          <label className={LABEL} htmlFor="ac-end">{t("verification.endDate")} *</label>
          <input id="ac-end" type="date" className={FIELD} value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>{t("common.cancel")}</Button>
        <Button type="submit" disabled={saving || !name || !orgId || !endDate} className="bg-accent hover:bg-accent/90">
          <ClipboardCheck className="mr-1.5 h-4 w-4" />
          {t("common.submit")}
        </Button>
      </div>
    </form>
  );
}
