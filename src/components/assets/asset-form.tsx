"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { assetInputSchema, type AssetInput } from "@/lib/validators/asset";
import { Button } from "@/components/ui/button";
import { formatDateIN } from "@/lib/format";
import { AlertTriangle, Save } from "lucide-react";

type Option = { id: string; label: string; labelMr: string };

const FIELD =
  "h-8 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const LABEL = "mb-0.5 block text-xs font-medium text-muted-foreground";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-md border bg-card p-4">
      <legend className="px-1.5 text-sm font-semibold text-primary">{title}</legend>
      <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {children}
      </div>
    </fieldset>
  );
}

export function AssetForm({
  organisations,
  categories,
  departments,
  vendors,
  defaultOrgId,
  initial,
  assetId,
}: {
  organisations: Option[];
  categories: Option[];
  departments: Option[];
  vendors: Option[];
  defaultOrgId?: string;
  initial?: Partial<AssetInput>;
  assetId?: string; // present = edit mode
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [locations, setLocations] = useState<Option[]>([]);
  const [duplicate, setDuplicate] = useState<{ assetCode: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const addAnotherRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    getValues,
    formState: { errors },
  } = useForm<AssetInput>({
    resolver: zodResolver(assetInputSchema) as any,
    defaultValues: {
      status: "IN_STORE",
      condition: "GOOD",
      criticality: "MEDIUM",
      fundingSource: "APMC_OWN_FUND",
      depreciationMethod: "SLM",
      organisationId: defaultOrgId,
      ...initial,
    } as any,
  });

  const orgId = watch("organisationId");

  useEffect(() => {
    if (!orgId) return setLocations([]);
    fetch(`/api/v1/masters/options?type=locations&orgId=${orgId}`)
      .then((r) => r.json())
      .then(setLocations)
      .catch(() => setLocations([]));
  }, [orgId]);

  // Duplicate detection on serial+model (§5.1)
  const checkDuplicate = useCallback(async () => {
    const serialNo = getValues("serialNo");
    const model = getValues("model");
    if (!serialNo || assetId) return setDuplicate(null);
    const res = await fetch(
      `/api/v1/assets/duplicate-check?serialNo=${encodeURIComponent(serialNo)}${model ? `&model=${encodeURIComponent(model)}` : ""}`
    );
    const data = await res.json();
    setDuplicate(data.duplicate);
  }, [getValues, assetId]);

  // Keyboard-first entry (§2.1 item 3): Enter = next field, Ctrl+S = save, Esc = close
  function onKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      formRef.current?.requestSubmit();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      router.back();
      return;
    }
    if (e.key === "Enter") {
      const el = e.target as HTMLElement;
      if (el.tagName === "TEXTAREA" || el.tagName === "BUTTON") return;
      e.preventDefault();
      const focusables = Array.from(
        formRef.current?.querySelectorAll<HTMLElement>(
          "input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button[type=submit]"
        ) ?? []
      );
      const idx = focusables.indexOf(el);
      focusables[idx + 1]?.focus();
    }
  }

  async function onSubmit(data: AssetInput) {
    setSaving(true);
    try {
      const res = await fetch(assetId ? `/api/v1/assets/${assetId}` : "/api/v1/assets", {
        method: assetId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = await res.json();
      if (!res.ok) {
        if (body.error === "FY_LOCKED") {
          toast.error(t("period.fyLockedError", { fy: body.fy }));
        } else if (body.error === "DATE_LOCKED") {
          toast.error(t("period.dateLockedError", { date: formatDateIN(body.date) }));
        } else {
          toast.error(t("common.error"));
        }
        return;
      }
      if (assetId) {
        toast.success(t("assets.form.updated"));
        router.push(`/assets/${assetId}` as any);
        router.refresh();
      } else {
        toast.success(t("assets.form.created", { code: body.assetCode }));
        if (addAnotherRef.current) {
          const keep = getValues();
          reset({
            ...keep,
            name: "",
            nameMr: "",
            serialNo: "",
          } as any);
          formRef.current?.querySelector<HTMLElement>("input[name=name]")?.focus();
        } else {
          router.push(`/assets/${body.id}` as any);
        }
      }
    } finally {
      setSaving(false);
      addAnotherRef.current = false;
    }
  }

  function err(field: keyof AssetInput) {
    return errors[field] ? (
      <p className="mt-0.5 text-[11px] text-destructive">{t("common.required")}</p>
    ) : null;
  }

  const tf = (k: string) => t(`assets.form.fields.${k}`);

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit(onSubmit as any)}
      onKeyDown={onKeyDown}
      className="space-y-4"
      noValidate
    >
      {/* Identification */}
      <Section title={t("assets.form.sections.identification")}>
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor="f-name">{tf("name")} *</label>
          <input id="f-name" className={FIELD} autoFocus {...register("name")} />
          {err("name")}
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor="f-nameMr">{tf("nameMr")} *</label>
          <input id="f-nameMr" className={FIELD} {...register("nameMr")} />
          {err("nameMr")}
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor="f-category">{tf("category")} *</label>
          <select id="f-category" className={FIELD} {...register("categoryId")}>
            <option value="">{t("common.select")}…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{locale === "mr" ? c.labelMr : c.label}</option>
            ))}
          </select>
          {err("categoryId")}
        </div>
        <div>
          <label className={LABEL} htmlFor="f-serial">{tf("serialNo")}</label>
          <input id="f-serial" className={FIELD} {...register("serialNo")} onBlur={checkDuplicate} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-model">{tf("model")}</label>
          <input id="f-model" className={FIELD} {...register("model")} onBlur={checkDuplicate} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-manufacturer">{tf("manufacturer")}</label>
          <input id="f-manufacturer" className={FIELD} {...register("manufacturer")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-criticality">{tf("criticality")}</label>
          <select id="f-criticality" className={FIELD} {...register("criticality")}>
            {(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const).map((c) => (
              <option key={c} value={c}>{t(`enums.criticality.${c}`)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="f-condition">{tf("condition")}</label>
          <select id="f-condition" className={FIELD} {...register("condition")}>
            {(["NEW", "GOOD", "FAIR", "POOR", "UNSERVICEABLE"] as const).map((c) => (
              <option key={c} value={c}>{t(`enums.condition.${c}`)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="f-status">{tf("status")}</label>
          <select id="f-status" className={FIELD} {...register("status")}>
            {(["IN_STORE", "ASSIGNED", "IN_USE", "UNDER_MAINTENANCE", "IDLE"] as const).map((s) => (
              <option key={s} value={s}>{t(`enums.status.${s}`)}</option>
            ))}
          </select>
        </div>
        {duplicate && (
          <div className="col-span-full flex items-center gap-2 rounded-md border border-warning/50 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden />
            {t("assets.form.duplicateWarning", { code: duplicate.assetCode })}
          </div>
        )}
      </Section>

      {/* Financial */}
      <Section title={t("assets.form.sections.financial")}>
        <div>
          <label className={LABEL} htmlFor="f-pdate">{tf("purchaseDate")}</label>
          <input id="f-pdate" type="date" className={FIELD} {...register("purchaseDate")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-po">{tf("purchaseOrderNo")}</label>
          <input id="f-po" className={FIELD} {...register("purchaseOrderNo")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-inv">{tf("invoiceNo")}</label>
          <input id="f-inv" className={FIELD} {...register("invoiceNo")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-cost">{tf("purchaseCost")}</label>
          <input id="f-cost" type="number" step="0.01" min="0" className={FIELD} {...register("purchaseCost")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-gst">{tf("gstAmount")}</label>
          <input id="f-gst" type="number" step="0.01" min="0" className={FIELD} {...register("gstAmount")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-cap">{tf("capitalisedValue")}</label>
          <input id="f-cap" type="number" step="0.01" min="0" className={FIELD} {...register("capitalisedValue")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-vendor">{tf("vendor")}</label>
          <select id="f-vendor" className={FIELD} {...register("vendorId")}>
            <option value="">{t("common.select")}…</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>{v.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="f-fund">{tf("fundingSource")}</label>
          <select id="f-fund" className={FIELD} {...register("fundingSource")}>
            {(["APMC_OWN_FUND", "STATE_PLAN", "CENTRAL_SCHEME", "RKVY", "AMRUT", "CSR", "OTHER"] as const).map((f) => (
              <option key={f} value={f}>{t(`enums.fundingSource.${f}`)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="f-wstart">{tf("warrantyStart")}</label>
          <input id="f-wstart" type="date" className={FIELD} {...register("warrantyStart")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-wend">{tf("warrantyEnd")}</label>
          <input id="f-wend" type="date" className={FIELD} {...register("warrantyEnd")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-amcs">{tf("amcStart")}</label>
          <input id="f-amcs" type="date" className={FIELD} {...register("amcStart")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-amce">{tf("amcEnd")}</label>
          <input id="f-amce" type="date" className={FIELD} {...register("amcEnd")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-life">{tf("usefulLifeYears")}</label>
          <input id="f-life" type="number" min="1" max="60" className={FIELD} {...register("usefulLifeYears")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-salvage">{tf("salvageValue")}</label>
          <input id="f-salvage" type="number" step="0.01" min="0" className={FIELD} {...register("salvageValue")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-dep">{tf("depreciationMethod")}</label>
          <select id="f-dep" className={FIELD} {...register("depreciationMethod")}>
            <option value="SLM">{t("enums.depreciationMethod.SLM")}</option>
            <option value="WDV">{t("enums.depreciationMethod.WDV")}</option>
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor="f-ins">{tf("insurancePolicyNo")}</label>
          <input id="f-ins" className={FIELD} {...register("insurancePolicyNo")} />
        </div>
        <div>
          <label className={LABEL} htmlFor="f-inse">{tf("insuranceExpiry")}</label>
          <input id="f-inse" type="date" className={FIELD} {...register("insuranceExpiry")} />
        </div>
      </Section>

      {/* Location & custody */}
      <Section title={t("assets.form.sections.locationCustody")}>
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor="f-org">{tf("organisation")} *</label>
          <select id="f-org" className={FIELD} {...register("organisationId")}>
            <option value="">{t("common.select")}…</option>
            {organisations.map((o) => (
              <option key={o.id} value={o.id}>{locale === "mr" ? o.labelMr : o.label}</option>
            ))}
          </select>
          {err("organisationId")}
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor="f-loc">{tf("location")}</label>
          <select id="f-loc" className={FIELD} {...register("locationId")} disabled={!locations.length}>
            <option value="">{t("common.select")}…</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{locale === "mr" ? l.labelMr : l.label}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor="f-dept">{tf("department")}</label>
          <select id="f-dept" className={FIELD} {...register("departmentId")}>
            <option value="">{t("common.select")}…</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{locale === "mr" ? d.labelMr : d.label}</option>
            ))}
          </select>
        </div>
      </Section>

      {/* Review & save */}
      <div className="sticky bottom-8 flex items-center justify-end gap-2 rounded-md border bg-card p-3 shadow-sm">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          {t("common.cancel")}
        </Button>
        {!assetId && (
          <Button
            type="submit"
            variant="outline"
            disabled={saving}
            onClick={() => (addAnotherRef.current = true)}
          >
            {t("common.saveAndAddAnother")}
          </Button>
        )}
        <Button type="submit" disabled={saving} className="bg-accent hover:bg-accent/90">
          <Save className="mr-1.5 h-4 w-4" />
          {t("assets.form.reviewAndSave")}
        </Button>
      </div>
    </form>
  );
}
