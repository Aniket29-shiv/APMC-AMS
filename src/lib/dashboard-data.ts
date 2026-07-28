import { db } from "@/lib/db";
import { orgScopeFilter } from "@/lib/auth/tenant";
import { getActiveFy } from "@/lib/period";

const ACTIVE_STATUSES = { notIn: ["DISPOSED", "WRITTEN_OFF"] as any };

export async function getDashboardData(orgIds: string[] | null) {
  const scope = orgScopeFilter(orgIds);
  const assetScope = { deletedAt: null, ...scope };
  const now = new Date();
  const in45d = new Date(now.getTime() + 45 * 86_400_000);
  const fy = await getActiveFy();

  const [
    totalAssets,
    valueAgg,
    underMaintenance,
    idle,
    byStatus,
    byOrg,
    orgs,
    categories,
    byCategory,
    overduePm,
    calibrationOverdue,
    warrantyExpiring,
    inStore,
    pendingDisposals,
    recentActivity,
    avoidedAgg,
    scrapAgg,
    lastClosedCycle,
  ] = await Promise.all([
    db.asset.count({ where: { ...assetScope, status: ACTIVE_STATUSES } }),
    db.asset.aggregate({
      where: { ...assetScope, status: ACTIVE_STATUSES },
      _sum: { capitalisedValue: true, currentBookValue: true },
    }),
    db.asset.count({ where: { ...assetScope, status: "UNDER_MAINTENANCE" } }),
    db.asset.count({ where: { ...assetScope, status: "IDLE" } }),
    db.asset.groupBy({
      by: ["status"],
      where: { ...assetScope, status: ACTIVE_STATUSES },
      _count: { _all: true },
    }),
    db.asset.groupBy({
      by: ["organisationId"],
      where: { ...assetScope, status: ACTIVE_STATUSES },
      _count: { _all: true },
    }),
    db.organisation.findMany({ where: { deletedAt: null }, select: { id: true, name: true, nameMr: true, type: true } }),
    db.assetCategory.findMany({ where: { deletedAt: null }, select: { id: true, name: true, nameMr: true, parentId: true } }),
    db.asset.groupBy({
      by: ["categoryId"],
      where: { ...assetScope, status: ACTIVE_STATUSES },
      _count: { _all: true },
    }),
    db.maintenanceSchedule.count({
      where: {
        deletedAt: null,
        isActive: true,
        nextDueDate: { lt: now },
        type: { in: ["PREVENTIVE", "INSPECTION"] },
        asset: { is: { ...assetScope } },
      },
    }),
    db.maintenanceSchedule.count({
      where: {
        deletedAt: null,
        isActive: true,
        nextDueDate: { lt: now },
        type: "CALIBRATION",
        asset: { is: { ...assetScope } },
      },
    }),
    db.asset.count({
      where: { ...assetScope, warrantyEnd: { gte: now, lte: in45d } },
    }),
    db.asset.count({ where: { ...assetScope, status: "IN_STORE" } }),
    db.disposalRequest.count({
      where: { deletedAt: null, status: "PENDING_APPROVAL", ...(orgIds ? { organisationId: { in: orgIds } } : {}) },
    }),
    db.auditLog.findMany({
      orderBy: { timestamp: "desc" },
      take: 8,
      select: { id: true, actorName: true, action: true, entityType: true, entityId: true, timestamp: true },
    }),
    db.procurementIntent.aggregate({
      where: {
        deletedAt: null,
        suppressedPurchaseValue: { not: null },
        createdAt: { gte: fy.startDate },
        ...(orgIds ? { organisationId: { in: orgIds } } : {}),
      },
      _sum: { suppressedPurchaseValue: true },
    }),
    db.disposalRealisation.aggregate({
      where: {
        saleDate: { gte: fy.startDate },
        disposalRequest: orgIds ? { organisationId: { in: orgIds } } : {},
      },
      _sum: { realisedAmount: true },
    }),
    db.auditCycle.findFirst({
      where: { deletedAt: null, status: "CLOSED", ...(orgIds ? { organisationId: { in: orgIds } } : {}) },
      orderBy: { closedAt: "desc" },
      select: { id: true },
    }),
  ]);

  const notFoundInAudit = lastClosedCycle
    ? await db.auditLine.count({ where: { auditCycleId: lastClosedCycle.id, result: "NOT_FOUND" } })
    : 0;

  // Maintenance cost trend, last 18 months, aggregated in JS (seed volume is small)
  const start = new Date(now.getFullYear(), now.getMonth() - 17, 1);
  const wos = await db.workOrder.findMany({
    where: {
      deletedAt: null,
      completedAt: { gte: start },
      totalCost: { not: null },
      asset: { is: { ...assetScope } },
    },
    select: { completedAt: true, totalCost: true },
  });
  const trendMap = new Map<string, number>();
  for (let i = 0; i < 18; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - 17 + i, 1);
    trendMap.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, 0);
  }
  for (const wo of wos) {
    const d = wo.completedAt!;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (trendMap.has(key)) trendMap.set(key, trendMap.get(key)! + Number(wo.totalCost));
  }

  // Roll categories up to their root for the donut
  const catById = new Map(categories.map((c) => [c.id, c]));
  function rootOf(id: string): (typeof categories)[number] {
    let c = catById.get(id)!;
    while (c.parentId && catById.has(c.parentId)) c = catById.get(c.parentId)!;
    return c;
  }
  const catCounts = new Map<string, { name: string; nameMr: string; value: number }>();
  for (const row of byCategory) {
    const root = rootOf(row.categoryId);
    const cur = catCounts.get(root.id) ?? { name: root.name, nameMr: root.nameMr, value: 0 };
    cur.value += row._count._all;
    catCounts.set(root.id, cur);
  }

  const orgById = new Map(orgs.map((o) => [o.id, o]));
  const apmcCounts = byOrg
    .map((row) => ({
      name: orgById.get(row.organisationId)?.name ?? "—",
      nameMr: orgById.get(row.organisationId)?.nameMr ?? "—",
      value: row._count._all,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 12);

  return {
    totalAssets,
    grossValue: Number(valueAgg._sum.capitalisedValue ?? 0),
    bookValue: Number(valueAgg._sum.currentBookValue ?? 0),
    underMaintenance,
    idle,
    byStatus: byStatus.map((r) => ({ status: r.status, value: r._count._all })),
    byCategory: [...catCounts.values()].sort((a, b) => b.value - a.value),
    byApmc: apmcCounts,
    trend: [...trendMap.entries()].map(([k, v]) => ({ name: k, value: v })),
    attention: {
      overduePm,
      calibrationOverdue,
      warrantyExpiring,
      inStore,
      pendingDisposals,
      notFoundInAudit,
    },
    benefit: {
      avoidedPurchases: Number(avoidedAgg._sum.suppressedPurchaseValue ?? 0),
      scrapRevenue: Number(scrapAgg._sum.realisedAmount ?? 0),
    },
    recentActivity: recentActivity.map((a) => ({
      ...a,
      timestamp: a.timestamp.toISOString(),
    })),
    fyCode: fy.code,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
