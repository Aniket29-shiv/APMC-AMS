import { getTranslations, getLocale } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { getDashboardData } from "@/lib/dashboard-data";
import { formatINRCompact, formatNumberIN, formatDateTimeIN } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DonutChart, HBarChart, TrendLineChart } from "@/components/charts/charts";
import { Link } from "@/i18n/routing";
import {
  Boxes, Landmark, Wrench, Clock, AlertTriangle, ShieldCheck, ScrollText,
} from "lucide-react";

export const dynamic = "force-dynamic";

const STATUS_COLORS: Record<string, string> = {
  IN_STORE: "#64748B",
  ASSIGNED: "#2A6FB5",
  IN_USE: "#1E8E5A",
  UNDER_MAINTENANCE: "#C77700",
  IDLE: "#94A3B8",
  IN_TRANSIT: "#8455C9",
  LOST: "#C0392B",
  SCRAP_PROPOSED: "#E8842A",
};

export default async function DashboardPage() {
  const user = (await getSessionUser())!;
  const orgIds = await getVisibleOrgIds(user);
  const [t, tE, locale, data] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("enums"),
    getLocale(),
    getDashboardData(await getVisibleOrgIds(user)),
  ]);
  void orgIds;

  const kpis = [
    { label: t("kpi.totalAssets"), value: formatNumberIN(data.totalAssets), icon: Boxes, chip: "bg-primary/10 text-primary" },
    { label: t("kpi.grossValue"), value: formatINRCompact(data.grossValue), icon: Landmark, chip: "bg-emerald-100 text-emerald-700" },
    { label: t("kpi.underMaintenance"), value: formatNumberIN(data.underMaintenance), icon: Wrench, chip: "bg-amber-100 text-amber-700" },
    { label: t("kpi.idleAssets"), value: formatNumberIN(data.idle), icon: Clock, chip: "bg-slate-200 text-slate-700" },
  ];

  const attention = [
    { key: "overduePm", count: data.attention.overduePm, href: "/maintenance?filter=overdue" },
    { key: "calibrationOverdue", count: data.attention.calibrationOverdue, href: "/maintenance?filter=calibration" },
    { key: "warrantyExpiring", count: data.attention.warrantyExpiring, href: "/reports/warranty-expiry" },
    { key: "unassigned", count: data.attention.inStore, href: "/assets?status=IN_STORE" },
    { key: "pendingDisposals", count: data.attention.pendingDisposals, href: "/disposals?status=PENDING_APPROVAL" },
    { key: "notFoundAudit", count: data.attention.notFoundInAudit, href: "/reports/audit-reconciliation" },
  ].filter((a) => a.count > 0);

  const totalBenefit = data.benefit.avoidedPurchases + data.benefit.scrapRevenue;

  return (
    <div className="space-y-4 py-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("title")}</h1>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="flex items-center gap-3 p-4">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${kpi.chip}`}>
                <kpi.icon className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0">
                <div className="truncate text-2xl font-semibold tabular-nums">{kpi.value}</div>
                <div className="truncate text-xs text-muted-foreground">{kpi.label}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Realised Benefit tile (§1) — the most persuasive thing on screen */}
      <Card className="border-accent/40 bg-gradient-to-r from-accent/10 to-transparent">
        <CardContent className="flex flex-wrap items-center gap-x-10 gap-y-3 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <div className="text-sm font-semibold">{t("realisedBenefit.title")}</div>
              <div className="text-2xl font-bold tabular-nums text-accent">
                {formatINRCompact(totalBenefit)}
              </div>
            </div>
          </div>
          <div className="text-sm">
            <div className="text-muted-foreground">{t("realisedBenefit.avoidedPurchases")}</div>
            <div className="font-semibold tabular-nums">{formatINRCompact(data.benefit.avoidedPurchases)}</div>
          </div>
          <div className="text-sm">
            <div className="text-muted-foreground">{t("realisedBenefit.scrapRevenue")}</div>
            <div className="font-semibold tabular-nums">{formatINRCompact(data.benefit.scrapRevenue)}</div>
          </div>
          <Link
            href="/reports/benefits"
            className="ml-auto text-sm font-medium text-primary underline-offset-2 hover:underline"
          >
            {t("realisedBenefit.title")} →
          </Link>
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-0"><CardTitle className="text-sm">{t("charts.assetsByCategory")}</CardTitle></CardHeader>
          <CardContent>
            <DonutChart
              data={(() => {
                const cats = data.byCategory.map((c) => ({
                  name: locale === "mr" ? c.nameMr : c.name,
                  value: c.value,
                }));
                const top = cats.slice(0, 5);
                const rest = cats.slice(5).reduce((s, c) => s + c.value, 0);
                return rest > 0 ? [...top, { name: locale === "mr" ? "इतर" : "Other", value: rest }] : top;
              })()}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-0"><CardTitle className="text-sm">{t("charts.assetsByStatus")}</CardTitle></CardHeader>
          <CardContent>
            <HBarChart
              data={data.byStatus
                .sort((a, b) => b.value - a.value)
                .map((s) => ({
                  name: tE(`status.${s.status}`),
                  value: s.value,
                  color: STATUS_COLORS[s.status] ?? "#3B5BA5",
                }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-0"><CardTitle className="text-sm">{t("charts.maintenanceTrend")}</CardTitle></CardHeader>
          <CardContent>
            <TrendLineChart data={data.trend} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-0"><CardTitle className="text-sm">{t("charts.assetsByApmc")}</CardTitle></CardHeader>
          <CardContent>
            <HBarChart
              height={Math.max(240, data.byApmc.length * 26)}
              data={data.byApmc.map((o) => ({
                name: locale === "mr" ? o.nameMr : o.name,
                value: o.value,
              }))}
            />
          </CardContent>
        </Card>
      </div>

      {/* Needs attention + activity */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <AlertTriangle className="h-4 w-4 text-warning" aria-hidden />
              {t("needsAttention.title")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {attention.length === 0 && (
              <p className="py-4 text-sm text-muted-foreground">{t("needsAttention.empty")}</p>
            )}
            {attention.map((a) => (
              <Link
                key={a.key}
                href={a.href as any}
                className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted"
              >
                <span>{t(`needsAttention.${a.key}`)}</span>
                <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-bold tabular-nums text-destructive">
                  {formatNumberIN(a.count)}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <ScrollText className="h-4 w-4 text-muted-foreground" aria-hidden />
              {t("recentActivity")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {data.recentActivity.map((a) => (
              <div key={a.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">
                  <span className="font-medium">{a.actorName ?? "System"}</span>{" "}
                  <span className="text-muted-foreground">{a.action.toLowerCase()}</span>{" "}
                  {a.entityType}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {formatDateTimeIN(a.timestamp)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
