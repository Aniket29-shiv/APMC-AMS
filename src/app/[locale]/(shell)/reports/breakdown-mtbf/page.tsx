import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatINR, formatNumberIN } from "@/lib/format";
import { Link } from "@/i18n/routing";

export const dynamic = "force-dynamic";

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const td = "px-3 py-1.5 text-sm";

// Breakdown frequency & MTBF/MTTR — §5.9 report 7
export default async function BreakdownMtbfReport({
  params: { locale: localeParam },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${localeParam}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const now = new Date();
  const cutoff18 = new Date(now);
  cutoff18.setMonth(cutoff18.getMonth() - 18);

  const assetScope = orgIds ? { asset: { organisationId: { in: orgIds } } } : {};

  const [breakdowns, categories] = await Promise.all([
    db.workOrder.findMany({
      where: {
        deletedAt: null,
        type: "BREAKDOWN",
        reportedAt: { gte: cutoff18 },
        ...assetScope,
      },
      orderBy: { reportedAt: "asc" },
      select: {
        assetId: true,
        reportedAt: true,
        completedAt: true,
        downtimeHours: true,
        totalCost: true,
        asset: {
          select: {
            id: true,
            assetCode: true,
            name: true,
            nameMr: true,
            categoryId: true,
            organisation: { select: { name: true, nameMr: true } },
          },
        },
      },
    }),
    db.assetCategory.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, nameMr: true, parentId: true },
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

  // Per-asset series (reportedAt already sorted asc)
  type AssetAgg = {
    asset: (typeof breakdowns)[number]["asset"];
    reportedAts: Date[];
    count: number;
    downtime: number;
    cost: number;
  };
  const byAsset = new Map<string, AssetAgg>();
  for (const wo of breakdowns) {
    const agg =
      byAsset.get(wo.assetId) ??
      ({ asset: wo.asset, reportedAts: [], count: 0, downtime: 0, cost: 0 } as AssetAgg);
    agg.reportedAts.push(wo.reportedAt);
    agg.count += 1;
    agg.downtime += Number(wo.downtimeHours ?? 0);
    agg.cost += Number(wo.totalCost ?? 0);
    byAsset.set(wo.assetId, agg);
  }

  // Per-asset MTBF in days (assets with >= 2 breakdowns)
  const assetMtbf = new Map<string, number>();
  for (const [assetId, agg] of byAsset) {
    if (agg.reportedAts.length < 2) continue;
    let gapSum = 0;
    for (let i = 1; i < agg.reportedAts.length; i++) {
      gapSum += agg.reportedAts[i].getTime() - agg.reportedAts[i - 1].getTime();
    }
    assetMtbf.set(assetId, gapSum / (agg.reportedAts.length - 1) / 86_400_000);
  }

  // Per root category rollup
  type CatRow = {
    key: string;
    label: string;
    count: number;
    assetIds: Set<string>;
    mttrHoursSum: number;
    mttrCount: number;
  };
  const byCategory = new Map<string, CatRow>();
  for (const wo of breakdowns) {
    const root = rootOf.get(wo.asset.categoryId ?? "");
    if (!root) continue;
    const row =
      byCategory.get(root.id) ??
      ({
        key: root.id,
        label: locale === "mr" ? root.nameMr : root.name,
        count: 0,
        assetIds: new Set<string>(),
        mttrHoursSum: 0,
        mttrCount: 0,
      } as CatRow);
    row.count += 1;
    row.assetIds.add(wo.assetId);
    if (wo.completedAt !== null && wo.downtimeHours !== null) {
      row.mttrHoursSum += Number(wo.downtimeHours);
      row.mttrCount += 1;
    }
    byCategory.set(root.id, row);
  }

  const categoryRows = [...byCategory.values()]
    .map((row) => {
      const mtbfValues = [...row.assetIds]
        .map((id) => assetMtbf.get(id))
        .filter((v): v is number => v !== undefined);
      return {
        ...row,
        mttr: row.mttrCount > 0 ? row.mttrHoursSum / row.mttrCount : null,
        mtbf:
          mtbfValues.length > 0
            ? mtbfValues.reduce((s, v) => s + v, 0) / mtbfValues.length
            : null,
      };
    })
    .sort((a, b) => b.count - a.count);

  const proneAssets = [...byAsset.values()].sort((a, b) => b.count - a.count).slice(0, 10);

  return (
    <div className="space-y-3 py-4">
      <h1 className="text-lg font-semibold">{t("reportPages.breakdownTitle")}</h1>
      <p className="text-xs text-muted-foreground">
        {t("reportPages.breakdownWindowNote")} · {t("reportPages.mtbfNote")}
      </p>

      <h2 className="pt-1 text-sm font-semibold">{t("reportPages.breakdownByCategory")}</h2>
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("assets.columns.category")}</th>
              <th className={th}>{t("reportPages.breakdownCount")}</th>
              <th className={th}>{t("reportPages.assetsAffected")}</th>
              <th className={th}>{t("reportPages.mttr")}</th>
              <th className={th}>{t("reportPages.mtbf")}</th>
            </tr>
          </thead>
          <tbody>
            {categoryRows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-10 text-center text-sm text-muted-foreground">
                  {t("common.noResults")}
                </td>
              </tr>
            )}
            {categoryRows.map((r) => (
              <tr key={r.key} className="border-b last:border-0 hover:bg-muted/40">
                <td className={td}>{r.label}</td>
                <td className={`${td} tabular-nums font-medium`}>{formatNumberIN(r.count)}</td>
                <td className={`${td} tabular-nums`}>{formatNumberIN(r.assetIds.size)}</td>
                <td className={`${td} tabular-nums`}>
                  {r.mttr === null ? "—" : `${r.mttr.toFixed(1)} ${t("reportPages.hoursShort")}`}
                </td>
                <td className={`${td} tabular-nums`}>
                  {r.mtbf === null ? "—" : `${r.mtbf.toFixed(0)} ${t("reportPages.daysShort")}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="pt-1 text-sm font-semibold">{t("reportPages.proneAssets")}</h2>
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("assets.columns.code")}</th>
              <th className={th}>{t("assets.columns.name")}</th>
              <th className={th}>{t("assets.columns.apmc")}</th>
              <th className={th}>{t("reportPages.breakdownCount")}</th>
              <th className={th}>{t("reportPages.totalDowntimeHrs")}</th>
              <th className={th}>{t("reportPages.totalCost")}</th>
            </tr>
          </thead>
          <tbody>
            {proneAssets.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-10 text-center text-sm text-muted-foreground">
                  {t("common.noResults")}
                </td>
              </tr>
            )}
            {proneAssets.map((a) => (
              <tr key={a.asset.id} className="border-b last:border-0 hover:bg-muted/40">
                <td className={`${td} font-mono text-xs`}>
                  <Link
                    href={`/assets/${a.asset.id}` as any}
                    className="text-primary hover:underline"
                  >
                    {a.asset.assetCode}
                  </Link>
                </td>
                <td className={`${td} max-w-[240px] truncate`}>
                  {locale === "mr" ? a.asset.nameMr : a.asset.name}
                </td>
                <td className={td}>
                  {locale === "mr" ? a.asset.organisation.nameMr : a.asset.organisation.name}
                </td>
                <td className={`${td} tabular-nums font-medium`}>{formatNumberIN(a.count)}</td>
                <td className={`${td} tabular-nums`}>{a.downtime.toFixed(1)}</td>
                <td className={`${td} tabular-nums`}>{formatINR(a.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
