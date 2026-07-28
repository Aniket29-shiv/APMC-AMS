import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatINR, formatNumberIN } from "@/lib/format";

export const dynamic = "force-dynamic";

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const td = "px-3 py-1.5 text-sm";

// Vendor performance scorecard — §5.9 report 12
export default async function VendorScorecardReport({
  params: { locale: localeParam },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${localeParam}/menu`);
  const t = await getTranslations();
  const orgIds = await getVisibleOrgIds(user);

  const now = new Date();
  const cutoff18 = new Date(now);
  cutoff18.setMonth(cutoff18.getMonth() - 18);

  const assetScope = orgIds ? { asset: { organisationId: { in: orgIds } } } : {};

  const workOrders = await db.workOrder.findMany({
    where: {
      deletedAt: null,
      vendorId: { not: null },
      reportedAt: { gte: cutoff18 },
      ...assetScope,
    },
    select: {
      vendorId: true,
      reportedAt: true,
      completedAt: true,
      totalCost: true,
      chargeableToVendor: true,
    },
  });

  type VendorStats = {
    jobs: number;
    completed: number;
    completionDaysSum: number;
    costBilled: number;
    chargeableJobs: number;
  };
  const statsByVendor = new Map<string, VendorStats>();
  for (const wo of workOrders) {
    if (!wo.vendorId) continue;
    const s =
      statsByVendor.get(wo.vendorId) ??
      ({ jobs: 0, completed: 0, completionDaysSum: 0, costBilled: 0, chargeableJobs: 0 } as VendorStats);
    s.jobs += 1;
    if (wo.completedAt !== null) {
      s.completed += 1;
      s.completionDaysSum += (wo.completedAt.getTime() - wo.reportedAt.getTime()) / 86_400_000;
    }
    if (wo.chargeableToVendor) {
      s.chargeableJobs += 1;
    } else {
      s.costBilled += Number(wo.totalCost ?? 0);
    }
    statsByVendor.set(wo.vendorId, s);
  }

  const vendors = statsByVendor.size
    ? await db.vendor.findMany({
        where: { deletedAt: null, id: { in: [...statsByVendor.keys()] } },
        select: { id: true, name: true, category: true, rating: true, isBlacklisted: true },
      })
    : [];

  const rows = vendors
    .map((v) => ({ vendor: v, stats: statsByVendor.get(v.id)! }))
    .sort((a, b) => b.stats.jobs - a.stats.jobs);

  return (
    <div className="space-y-3 py-4">
      <h1 className="text-lg font-semibold">{t("menu.tiles.vendorScorecard")}</h1>
      <p className="text-xs text-muted-foreground">{t("reportPages.vendorWindowNote")}</p>

      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("reportPages.vendor")}</th>
              <th className={th}>{t("reportPages.jobsAssigned")}</th>
              <th className={th}>{t("reportPages.completed")}</th>
              <th className={th}>{t("reportPages.avgCompletionDays")}</th>
              <th className={th}>{t("reportPages.costBilled")}</th>
              <th className={th}>{t("reportPages.chargeableJobs")}</th>
              <th className={th}>{t("reportPages.rating")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-sm text-muted-foreground">
                  {t("common.noResults")}
                </td>
              </tr>
            )}
            {rows.map(({ vendor, stats }) => (
              <tr key={vendor.id} className="border-b last:border-0 hover:bg-muted/40">
                <td className={td}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{vendor.name}</span>
                    {vendor.isBlacklisted && (
                      <span className="pill pill-LOST">{t("reportPages.blacklisted")}</span>
                    )}
                  </div>
                  {vendor.category && (
                    <div className="text-[11px] text-muted-foreground">{vendor.category}</div>
                  )}
                </td>
                <td className={`${td} tabular-nums font-medium`}>{formatNumberIN(stats.jobs)}</td>
                <td className={`${td} tabular-nums`}>{formatNumberIN(stats.completed)}</td>
                <td className={`${td} tabular-nums`}>
                  {stats.completed > 0 ? (stats.completionDaysSum / stats.completed).toFixed(1) : "—"}
                </td>
                <td className={`${td} tabular-nums`}>{formatINR(stats.costBilled)}</td>
                <td className={`${td} tabular-nums`}>{formatNumberIN(stats.chargeableJobs)}</td>
                <td className={`${td} tabular-nums`}>
                  {vendor.rating !== null ? `★ ${Number(vendor.rating).toFixed(1)}` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
