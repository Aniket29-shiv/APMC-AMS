"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AssetCombobox, type AssetOption } from "./asset-combobox";
import { formatDateIN } from "@/lib/format";
import { Save } from "lucide-react";

type Option = { id: string; label: string; labelMr: string };

const FIELD =
  "h-8 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const LABEL = "mb-0.5 block text-xs font-medium text-muted-foreground";

export function IssueForm({
  initialAsset,
  departments,
}: {
  initialAsset: AssetOption | null;
  departments: Option[];
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [asset, setAsset] = useState<AssetOption | null>(initialAsset);
  const [assigneeType, setAssigneeType] = useState<"EMPLOYEE" | "DEPARTMENT" | "LOCATION">("EMPLOYEE");
  const [employees, setEmployees] = useState<Option[]>([]);
  const [locations, setLocations] = useState<Option[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [locationNodeId, setLocationNodeId] = useState("");
  const [issueCondition, setIssueCondition] = useState("GOOD");
  const [dueAt, setDueAt] = useState("");
  const [acknowledgement, setAcknowledgement] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!asset) {
      setEmployees([]);
      setLocations([]);
      return;
    }
    fetch(`/api/v1/masters/options?type=employees&orgId=${asset.orgId}`)
      .then((r) => r.json())
      .then(setEmployees)
      .catch(() => setEmployees([]));
    fetch(`/api/v1/masters/options?type=locations&orgId=${asset.orgId}`)
      .then((r) => r.json())
      .then(setLocations)
      .catch(() => setLocations([]));
  }, [asset]);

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
      if (el.tagName === "TEXTAREA" || el.tagName === "BUTTON" || el.getAttribute("role") === "combobox") return;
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

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!asset) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: asset.id,
          assigneeType,
          employeeId: employeeId || null,
          departmentId: departmentId || null,
          locationNodeId: locationNodeId || null,
          issueCondition,
          dueAt: dueAt || null,
          acknowledgement: acknowledgement || null,
          remarks: remarks || null,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        if (body.error === "FY_LOCKED") toast.error(t("period.fyLockedError", { fy: body.fy }));
        else if (body.error === "DATE_LOCKED") toast.error(t("period.dateLockedError", { date: formatDateIN(body.date) }));
        else if (body.error === "ALREADY_ASSIGNED") toast.error(t("movement.alreadyAssigned"));
        else if (body.error === "NOT_ASSIGNABLE") toast.error(t("movement.notAssignable"));
        else toast.error(t("common.error"));
        return;
      }
      toast.success(t("movement.issued", { memo: body.memoNo }));
      router.push(`/assignments/${body.id}/memo` as any);
    } finally {
      setSaving(false);
    }
  }

  const optLabel = (o: Option) => (locale === "mr" ? o.labelMr : o.label);

  return (
    <form ref={formRef} onSubmit={onSubmit} onKeyDown={onKeyDown} className="space-y-4">
      <div className="rounded-md border bg-card p-4">
        <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={LABEL}>{t("movement.selectAsset")} *</label>
            <AssetCombobox value={asset} onChange={setAsset} autoFocus={!initialAsset} />
          </div>

          <div>
            <label className={LABEL} htmlFor="i-type">{t("movement.assigneeType")} *</label>
            <select
              id="i-type"
              className={FIELD}
              value={assigneeType}
              onChange={(e) => setAssigneeType(e.target.value as any)}
            >
              <option value="EMPLOYEE">{t("movement.employee")}</option>
              <option value="DEPARTMENT">{t("movement.department")}</option>
              <option value="LOCATION">{t("movement.location")}</option>
            </select>
          </div>

          {assigneeType === "EMPLOYEE" && (
            <div>
              <label className={LABEL} htmlFor="i-emp">{t("movement.employee")} *</label>
              <select
                id="i-emp"
                className={FIELD}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                disabled={!asset}
                required
              >
                <option value="">{t("common.select")}…</option>
                {employees.map((o) => (
                  <option key={o.id} value={o.id}>{optLabel(o)}</option>
                ))}
              </select>
            </div>
          )}
          {assigneeType === "DEPARTMENT" && (
            <div>
              <label className={LABEL} htmlFor="i-dept">{t("movement.department")} *</label>
              <select
                id="i-dept"
                className={FIELD}
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                required
              >
                <option value="">{t("common.select")}…</option>
                {departments.map((o) => (
                  <option key={o.id} value={o.id}>{optLabel(o)}</option>
                ))}
              </select>
            </div>
          )}
          {assigneeType === "LOCATION" && (
            <div>
              <label className={LABEL} htmlFor="i-loc">{t("movement.location")} *</label>
              <select
                id="i-loc"
                className={FIELD}
                value={locationNodeId}
                onChange={(e) => setLocationNodeId(e.target.value)}
                disabled={!asset}
                required
              >
                <option value="">{t("common.select")}…</option>
                {locations.map((o) => (
                  <option key={o.id} value={o.id}>{optLabel(o)}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={LABEL} htmlFor="i-cond">{t("movement.issueCondition")}</label>
            <select
              id="i-cond"
              className={FIELD}
              value={issueCondition}
              onChange={(e) => setIssueCondition(e.target.value)}
            >
              {(["NEW", "GOOD", "FAIR", "POOR", "UNSERVICEABLE"] as const).map((c) => (
                <option key={c} value={c}>{t(`enums.condition.${c}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL} htmlFor="i-due">{t("movement.dueAt")}</label>
            <input id="i-due" type="date" className={FIELD} value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          </div>
          <div>
            <label className={LABEL} htmlFor="i-ack">{t("movement.acknowledgement")}</label>
            <input id="i-ack" className={FIELD} value={acknowledgement} onChange={(e) => setAcknowledgement(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL} htmlFor="i-rem">{t("movement.remarks")}</label>
            <textarea id="i-rem" rows={2} className="w-full rounded-md border border-input bg-card px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!asset || saving} className="bg-accent hover:bg-accent/90">
          <Save className="mr-1.5 h-4 w-4" />
          {t("common.save")}
        </Button>
      </div>
    </form>
  );
}
