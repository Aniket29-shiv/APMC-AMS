import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatNumberIN } from "@/lib/format";

export const dynamic = "force-dynamic";

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const td = "px-3 py-1.5 text-sm";

const SEVEN_DAYS_MS = 7 * 86_400_000;

type ComplianceRow = {
  key: string;
  label: string;
  planned: number;
  completed: number;
  onTime: number;
};

function complianceColor(pct: number): string {
  if (pct >= 80) return "text-emerald-600";
  if (pct >= 60) return "text-amber-600";
  return "text-red-600";
}

// PM compliance % — §5.9 report 6
export default async function PmComplianceReport({
  params: { locale: localeParam },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${localeParam}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const now = new Date();
  const cutoff12 = new Date(now);
  cutoff12.setMonth(cutoff12.getMonth() - 12);

  const assetScope = orgIds ? { asset: { organisationId: { in: orgIds } } } : {};

  const [workOrders, categories, orgs, overduePmCount, overdueCalCount] = await Promise.all([
    db.workOrder.findMany({
      where: {
        deletedAt: null,
        type: { in: ["PREVENTIVE", "CALIBRATION"] },
        scheduledDate: { gte: cutoff12, lte: now },
        ...assetScope,
      },
      select: {
        scheduledDate: true,
        completedAt: true,
        asset: { select: { categoryId: true, organisationId: true } },
      },
    }),
    db.assetCategory.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, nameMr: true, parentId: true },
    }),
    db.organisation.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, nameMr: true },
    }),
    db.maintenanceSchedule.count({
      where: {
        deletedAt: null,
        isActive: true,
        nextDueDate: { lt: now },
        type: "PREVENTIVE",
        ...assetScope,
      },
    }),
    db.maintenanceSchedule.count({
      where: {
        deletedAt: null,
        isActive: true,
        nextDueDate: { lt: now },
        type: "CALIBRATION",
        ...assetScope,
      },
    }),
  ]);

  const catById = new Map(categories.map((c) => [c.id, c]));
  const rootOf = new Map<string, { id: string; name: string; nameMr: string }>();
  for (const c of categories) {
    let cur = c;
    const seen = new Set<string>([cur.id]);
    while (cur.parentId) {
      const parent = catById.get(cur.parentId);
      if (!parent || seen.has(parent.id)) break;
      seen.add(parent.id);
      cur = parent;
    }
    rootOf.set(c.id, { id: cur.id, name: cur.name, nameMr: cur.nameMr });
  }
  const orgById = new Map(orgs.map((o) => [o.id, o]));

  const byOrg = new Map<string, ComplianceRow>();
  const byCategory = new Map<string, ComplianceRow>();
  let planned = 0;
  let completed = 0;
  let onTime = 0;

  for (const wo of workOrders) {
    if (!wo.scheduledDate) continue;
    const isCompleted = wo.completedAt !== null;
    const isOnTime =
      wo.completedAt !== null &&
      wo.completedAt.getTime() <= wo.scheduledDate.getTime() + SEVEN_DAYS_MS;
    planned += 1;
    if (isCompleted) completed += 1;
    if (isOnTime) onTime += 1;

    const root = rootOf.get(wo.asset.categoryId ?? "");
    const org = orgById.get(wo.asset.organisationId);
    const targets: Array<[Map<string, ComplianceRow>, string, string]> = [];
    if (org) targets.push([byOrg, org.id, locale === "mr" ? org.nameMr : org.name]);
    if (root) targets.push([byCategory, root.id, locale === "mr" ? root.nameMr : root.name]);
    for (const [map, key, label] of targets) {
      const row = map.get(key) ?? ({ key, label, planned: 0, completed: 0, onTime: 0 } as ComplianceRow);
      row.planned += 1;
      if (isCompleted) row.completed += 1;
      if (isOnTime) row.onTime += 1;
      map.set(key, row);
    }
  }

  const headlinePct = planned > 0 ? (onTime / planned) * 100 : null;
  const orgRows = [...byOrg.values()].sort((a, b) => b.planned - a.planned);
  const categoryRows = [...byCategory.values()].sort((a, b) => b.planned - a.planned);

  const complianceTable = (rows: ComplianceRow[], firstColLabel: string) => (
    <div className="overflow-x-auto rounded-md border bg-card">
      <table className="w-full">
        <thead className="border-b bg-muted/60">
          <tr>
            <th className={th}>{firstColLabel}</th>
            <th className={th}>{t("reportPages.planned")}</th>
            <th className={th}>{t("reportPages.completed")}</th>
            <th className={th}>{t("reportPages.onTime")}</th>
            <th className={th}>{t("reportPages.compliancePct")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-10 text-center text-sm text-muted-foreground">
                {t("common.noResults")}
              </td>
            </tr>
          )}
          {rows.map((r) => {
            const pct = r.planned > 0 ? (r.onTime / r.planned) * 100 : null;
            return (
              <tr key={r.key} className="border-b last:border-0 hover:bg-muted/40">
                <td className={td}>{r.label}</td>
                <td className={`${td} tabular-nums`}>{formatNumberIN(r.planned)}</td>
                <td className={`${td} tabular-nums`}>{formatNumberIN(r.completed)}</td>
                <td className={`${td} tabular-nums`}>{formatNumberIN(r.onTime)}</td>
                <td className={`${td} tabular-nums font-semibold ${pct === null ? "" : complianceColor(pct)}`}>
                  {pct === null ? "—" : `${pct.toFixed(1)}%`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-3 py-4">
      <h1 className="text-lg font-semibold">{t("menu.tiles.pmCompliance")}</h1>

      <div className="flex flex-wrap items-stretch gap-3">
        <div className="min-w-[220px] rounded-md border bg-card px-4 py-3">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {t("reportPages.complianceHeadline")}
          </div>
          <div
            className={`text-3xl font-bold tabular-nums ${
              headlinePct === null ? "" : complianceColor(headlinePct)
            }`}
          >
            {headlinePct === null ? "—" : `${headlinePct.toFixed(1)}%`}
          </div>
          <div className="text-xs text-muted-foreground">
            {formatNumberIN(onTime)} / {formatNumberIN(planned)} · {t("reportPages.completed")}:{" "}
            {formatNumberIN(completed)}
          </div>
        </div>
        <div className="min-w-[180px] rounded-md border bg-card px-4 py-3">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {t("reportPages.overduePmSchedules")}
          </div>
          <div className={`text-xl font-semibold tabular-nums ${overduePmCount > 0 ? "text-red-600" : ""}`}>
            {formatNumberIN(overduePmCount)}
          </div>
        </div>
        <div className="min-w-[180px] rounded-md border bg-card px-4 py-3">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {t("reportPages.overdueCalibrationSchedules")}
          </div>
          <div className={`text-xl font-semibold tabular-nums ${overdueCalCount > 0 ? "text-red-600" : ""}`}>
            {formatNumberIN(overdueCalCount)}
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{t("reportPages.onTimeDefinition")}</p>

      <h2 className="pt-1 text-sm font-semibold">{t("reportPages.complianceByApmc")}</h2>
      {complianceTable(orgRows, t("assets.columns.apmc"))}

      <h2 className="pt-1 text-sm font-semibold">{t("reportPages.complianceByCategory")}</h2>
      {complianceTable(categoryRows, t("assets.columns.category"))}
    </div>
  );
}
