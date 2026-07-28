import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatINR, formatINRCompact, formatNumberIN } from "@/lib/format";

export const dynamic = "force-dynamic";

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const td = "px-3 py-1.5 text-sm";

type CostRow = {
  key: string;
  label: string;
  woCount: number;
  preventiveCost: number;
  breakdownCost: number;
  totalCost: number;
};

// Maintenance cost analysis — §5.9 report 5
export default async function MaintenanceCostReport({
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
  const cutoff18 = new Date(now);
  cutoff18.setMonth(cutoff18.getMonth() - 18);

  const assetScope = orgIds ? { asset: { organisationId: { in: orgIds } } } : {};

  const [workOrders, categories, orgs] = await Promise.all([
    db.workOrder.findMany({
      where: {
        deletedAt: null,
        completedAt: { not: null, gte: cutoff18 },
        ...assetScope,
      },
      select: {
        type: true,
        completedAt: true,
        totalCost: true,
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
  ]);

  // Roll up each category to its root once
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

  // Tiles — last 12 months
  let total12 = 0;
  let preventive12 = 0;
  let breakdown12 = 0;
  let completed12 = 0;
  for (const wo of workOrders) {
    if (!wo.completedAt || wo.completedAt < cutoff12) continue;
    completed12 += 1;
    const cost = Number(wo.totalCost ?? 0);
    total12 += cost;
    if (wo.type === "PREVENTIVE") preventive12 += cost;
    if (wo.type === "BREAKDOWN") breakdown12 += cost;
  }

  // Tables — last 18 months, totalCost not null
  const byCategory = new Map<string, CostRow>();
  const byOrg = new Map<string, CostRow>();
  for (const wo of workOrders) {
    if (wo.totalCost === null) continue;
    const cost = Number(wo.totalCost);
    const root = rootOf.get(wo.asset.categoryId ?? "");
    const org = orgById.get(wo.asset.organisationId);

    const targets: Array<[Map<string, CostRow>, string, string]> = [];
    if (root) {
      targets.push([byCategory, root.id, locale === "mr" ? root.nameMr : root.name]);
    }
    if (org) {
      targets.push([byOrg, org.id, locale === "mr" ? org.nameMr : org.name]);
    }
    for (const [map, key, label] of targets) {
      const row =
        map.get(key) ??
        ({ key, label, woCount: 0, preventiveCost: 0, breakdownCost: 0, totalCost: 0 } as CostRow);
      row.woCount += 1;
      row.totalCost += cost;
      if (wo.type === "PREVENTIVE") row.preventiveCost += cost;
      if (wo.type === "BREAKDOWN") row.breakdownCost += cost;
      map.set(key, row);
    }
  }
  const categoryRows = [...byCategory.values()].sort((a, b) => b.totalCost - a.totalCost);
  const orgRows = [...byOrg.values()].sort((a, b) => b.totalCost - a.totalCost);

  const tiles = [
    { key: "total", label: t("reportPages.totalCost12m"), value: formatINRCompact(total12) },
    {
      key: "split",
      label: t("reportPages.preventiveVsBreakdown"),
      value: `${formatINRCompact(preventive12)} / ${formatINRCompact(breakdown12)}`,
    },
    {
      key: "count",
      label: t("reportPages.completedWorkOrders"),
      value: formatNumberIN(completed12),
    },
  ];

  const costTable = (rows: CostRow[], firstColLabel: string) => (
    <div className="overflow-x-auto rounded-md border bg-card">
      <table className="w-full">
        <thead className="border-b bg-muted/60">
          <tr>
            <th className={th}>{firstColLabel}</th>
            <th className={th}>{t("reportPages.woCount")}</th>
            <th className={th}>{t("reportPages.preventiveCost")}</th>
            <th className={th}>{t("reportPages.breakdownCost")}</th>
            <th className={th}>{t("reportPages.totalCost")}</th>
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
          {rows.map((r) => (
            <tr key={r.key} className="border-b last:border-0 hover:bg-muted/40">
              <td className={td}>{r.label}</td>
              <td className={`${td} tabular-nums`}>{formatNumberIN(r.woCount)}</td>
              <td className={`${td} tabular-nums`}>{formatINR(r.preventiveCost)}</td>
              <td className={`${td} tabular-nums`}>{formatINR(r.breakdownCost)}</td>
              <td className={`${td} tabular-nums font-medium`}>{formatINR(r.totalCost)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-3 py-4">
      <h1 className="text-lg font-semibold">{t("menu.tiles.maintenanceCost")}</h1>

      <div className="flex flex-wrap gap-3">
        {tiles.map((s) => (
          <div key={s.key} className="min-w-[180px] rounded-md border bg-card px-4 py-3">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{s.label}</div>
            <div className="text-xl font-semibold tabular-nums">{s.value}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t("reportPages.tilesWindowNote")}</p>

      <h2 className="pt-1 text-sm font-semibold">{t("reportPages.costByCategory")}</h2>
      {costTable(categoryRows, t("assets.columns.category"))}

      <h2 className="pt-1 text-sm font-semibold">{t("reportPages.costByApmc")}</h2>
      {costTable(orgRows, t("assets.columns.apmc"))}

      <p className="text-xs text-muted-foreground">{t("reportPages.tablesWindowNote")}</p>
    </div>
  );
}
