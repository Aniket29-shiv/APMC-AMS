import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { getActiveFy } from "@/lib/period";
import { formatINRCompact, formatNumberIN } from "@/lib/format";
import { Target, ShieldCheck, Wrench, SearchX, Banknote, PiggyBank } from "lucide-react";

export const dynamic = "force-dynamic";

// Benefit Realisation (§5.9 report 13): the five outcome metrics from
// RailTel's proposal letter, each measured live from the database.
export default async function BenefitsPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${locale}/menu`);
  const t = await getTranslations();
  const orgIds = await getVisibleOrgIds(user);
  const fy = await getActiveFy();
  const now = new Date();
  const twelveMonthsAgo = new Date(now.getFullYear() - 1, now.getMonth(), 1);
  const orgScope = orgIds ? { organisationId: { in: orgIds } } : {};
  const assetScope = orgIds ? { asset: { organisationId: { in: orgIds } } } : {};

  const [
    avoidedAgg,
    scrapAgg,
    pmPlanned,
    pmOnTime,
    breakdownAgg,
    lastClosedCycle,
    pastLifeAssets,
  ] = await Promise.all([
    db.procurementIntent.aggregate({
      where: { deletedAt: null, suppressedPurchaseValue: { not: null }, createdAt: { gte: fy.startDate }, ...orgScope },
      _sum: { suppressedPurchaseValue: true },
      _count: { _all: true },
    }),
    db.disposalRealisation.aggregate({
      where: { saleDate: { gte: fy.startDate }, disposalRequest: { deletedAt: null, ...orgScope } },
      _sum: { realisedAmount: true },
      _count: { _all: true },
    }),
    db.workOrder.count({
      where: {
        deletedAt: null,
        type: { in: ["PREVENTIVE", "CALIBRATION"] },
        scheduledDate: { gte: twelveMonthsAgo },
        ...assetScope,
      },
    }),
    db.workOrder.count({
      where: {
        deletedAt: null,
        type: { in: ["PREVENTIVE", "CALIBRATION"] },
        scheduledDate: { gte: twelveMonthsAgo },
        completedAt: { not: null },
        status: { in: ["COMPLETED", "VERIFIED"] },
        ...assetScope,
      },
    }),
    db.workOrder.aggregate({
      where: {
        deletedAt: null,
        type: "BREAKDOWN",
        completedAt: { gte: twelveMonthsAgo },
        chargeableToVendor: false,
        ...assetScope,
      },
      _sum: { totalCost: true },
    }),
    db.auditCycle.findFirst({
      where: { deletedAt: null, status: "CLOSED", ...orgScope },
      orderBy: { closedAt: "desc" },
      select: { id: true, name: true },
    }),
    db.asset.findMany({
      where: {
        deletedAt: null,
        status: { notIn: ["DISPOSED", "WRITTEN_OFF", "LOST"] },
        purchaseDate: { not: null },
        usefulLifeYears: { not: null },
        ...orgScope,
      },
      select: { purchaseDate: true, usefulLifeYears: true, currentBookValue: true },
    }),
  ]);

  const notFoundLines = lastClosedCycle
    ? await db.auditLine.findMany({
        where: { auditCycleId: lastClosedCycle.id, result: "NOT_FOUND" },
        include: { asset: { select: { currentBookValue: true } } },
      })
    : [];

  const avoided = Number(avoidedAgg._sum.suppressedPurchaseValue ?? 0);
  const scrap = Number(scrapAgg._sum.realisedAmount ?? 0);
  const pmCompliance = pmPlanned ? Math.round((pmOnTime / pmPlanned) * 100) : null;
  const breakdownCost = Number(breakdownAgg._sum.totalCost ?? 0);
  const notFoundValue = notFoundLines.reduce((s, l) => s + Number(l.asset.currentBookValue ?? 0), 0);
  const pastLife = pastLifeAssets.filter((a) => {
    const end = new Date(a.purchaseDate!);
    end.setFullYear(end.getFullYear() + a.usefulLifeYears!);
    return end < now;
  });
  const pastLifeValue = pastLife.reduce((s, a) => s + Number(a.currentBookValue ?? 0), 0);
  const cumulative = avoided + scrap;

  const metrics = [
    {
      icon: ShieldCheck,
      name: t("benefits.m1"),
      detail: t("benefits.m1Detail"),
      target: "10–25%",
      value: formatINRCompact(avoided),
      sub: `${formatNumberIN(avoidedAgg._count._all)} ${t("common.rows")}`,
      accent: true,
    },
    {
      icon: Wrench,
      name: t("benefits.m2"),
      detail: t("benefits.m2Detail"),
      target: "15–30%",
      value: pmCompliance !== null ? `${pmCompliance}%` : "—",
      sub: `${t("benefits.pmCompliance")} · ${t("benefits.breakdownCost")}: ${formatINRCompact(breakdownCost)}`,
      accent: false,
    },
    {
      icon: SearchX,
      name: t("benefits.m3"),
      detail: t("benefits.m3Detail"),
      target: "50–70%",
      value: formatNumberIN(notFoundLines.length),
      sub: `${t("benefits.notFoundValue")}: ${formatINRCompact(notFoundValue)}`,
      accent: false,
    },
    {
      icon: Banknote,
      name: t("benefits.m4"),
      detail: t("benefits.m4Detail"),
      target: "20–40%",
      value: formatINRCompact(scrap),
      sub: `${formatNumberIN(scrapAgg._count._all)} ${t("common.rows")}`,
      accent: true,
    },
    {
      icon: PiggyBank,
      name: t("benefits.m5"),
      detail: t("benefits.m5Detail"),
      target: "15–20%",
      value: formatINRCompact(pastLifeValue),
      sub: `${t("benefits.assetsPastLife")}: ${formatNumberIN(pastLife.length)}`,
      accent: false,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-4 py-4">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          <Target className="h-5 w-5 text-accent" aria-hidden />
          {t("menu.tiles.benefitRealisation")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("benefits.subtitle", { fy: fy.code })}</p>
      </div>

      {/* Cumulative banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-accent/40 bg-gradient-to-r from-accent/10 to-transparent p-4">
        <div>
          <div className="text-sm font-semibold">{t("benefits.cumulative")}</div>
          <div className="text-3xl font-bold tabular-nums text-accent">{formatINRCompact(cumulative)}</div>
        </div>
        <div className="text-sm text-muted-foreground">{t("benefits.investment")}</div>
      </div>

      {/* Five metrics */}
      <div className="space-y-3">
        {metrics.map((metric) => (
          <div key={metric.name} className="flex items-center gap-4 rounded-md border bg-card p-4">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md ${
                metric.accent ? "bg-accent/15 text-accent" : "bg-primary/10 text-primary"
              }`}
            >
              <metric.icon className="h-5 w-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{metric.name}</div>
              <div className="truncate text-xs text-muted-foreground">{metric.detail}</div>
              <div className="mt-0.5 truncate text-xs text-muted-foreground">{metric.sub}</div>
            </div>
            <div className="shrink-0 text-right">
              <div className={`text-xl font-bold tabular-nums ${metric.accent ? "text-accent" : ""}`}>
                {metric.value}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t("benefits.target")}: {metric.target}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
