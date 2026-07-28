import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN } from "@/lib/format";
import { Link } from "@/i18n/routing";

export const dynamic = "force-dynamic";

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const td = "px-3 py-1.5 text-sm";

const RESULT_PILL: Record<string, string> = {
  FOUND: "pill-IN_USE",
  NOT_FOUND: "pill-LOST",
  MISPLACED: "pill-UNDER_MAINTENANCE",
  CONDITION_CHANGED: "pill-SCRAP_PROPOSED",
  UNTAGGED_EXTRA: "pill-IN_TRANSIT",
};

// Audit reconciliation — found / not found / misplaced (§5.9 report 9)
export default async function AuditReconReport({
  params: { locale: localeParam },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { cycle?: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${localeParam}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const cycles = await db.auditCycle.findMany({
    where: { deletedAt: null, ...(orgIds ? { organisationId: { in: orgIds } } : {}) },
    orderBy: { createdAt: "desc" },
    include: { organisation: { select: { name: true, nameMr: true } } },
  });
  if (cycles.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">{t("common.noResults")}</div>
    );
  }
  const cycle = cycles.find((c) => c.id === searchParams.cycle) ?? cycles[0];

  const [summary, exceptions] = await Promise.all([
    db.auditLine.groupBy({
      by: ["result"],
      where: { auditCycleId: cycle.id },
      _count: { _all: true },
    }),
    db.auditLine.findMany({
      where: { auditCycleId: cycle.id, result: { in: ["NOT_FOUND", "MISPLACED", "CONDITION_CHANGED", "UNTAGGED_EXTRA"] } },
      take: 300,
      include: { asset: { select: { id: true, assetCode: true, name: true, nameMr: true } } },
    }),
  ]);
  const totalLines = await db.auditLine.count({ where: { auditCycleId: cycle.id } });
  const counts = new Map(summary.map((s) => [s.result ?? "PENDING", s._count._all]));
  const scanned = summary.filter((s) => s.result !== null).reduce((s, r) => s + r._count._all, 0);

  return (
    <div className="py-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">{t("menu.tiles.auditRecon")}</h1>
        <div className="flex flex-wrap gap-1 text-xs">
          {cycles.map((c) => (
            <Link
              key={c.id}
              href={`/reports/audit-reconciliation?cycle=${c.id}` as any}
              className={`rounded border px-2 py-1 ${c.id === cycle.id ? "border-primary bg-primary/10 font-medium text-primary" : "hover:bg-muted"}`}
            >
              {c.name}
            </Link>
          ))}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: t("reportsExtra.expected"), value: totalLines, cls: "" },
          { label: t("reportsExtra.scanned"), value: scanned, cls: "" },
          { label: t("enums.status.IN_USE"), value: counts.get("FOUND") ?? 0, cls: "text-success" },
          { label: "Not found / न सापडले", value: counts.get("NOT_FOUND") ?? 0, cls: "text-destructive" },
          { label: "Misplaced / जागा बदललेले", value: counts.get("MISPLACED") ?? 0, cls: "text-warning" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-md border bg-card p-3">
            <div className={`text-xl font-semibold tabular-nums ${kpi.cls}`}>{kpi.value}</div>
            <div className="text-xs text-muted-foreground">{kpi.label}</div>
          </div>
        ))}
      </div>

      <p className="mb-2 text-sm text-muted-foreground">
        {cycle.name} · {locale === "mr" ? cycle.organisation.nameMr : cycle.organisation.name} ·{" "}
        {formatDateIN(cycle.startDate)} – {formatDateIN(cycle.endDate)}
      </p>

      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("assets.columns.code")}</th>
              <th className={th}>{t("assets.columns.name")}</th>
              <th className={th}>{t("reportsExtra.result")}</th>
              <th className={th}>{t("reportsExtra.scanned")}</th>
              <th className={th}>Remark</th>
            </tr>
          </thead>
          <tbody>
            {exceptions.length === 0 && (
              <tr><td colSpan={5} className="px-3 py-10 text-center text-sm text-muted-foreground">{t("common.noResults")}</td></tr>
            )}
            {exceptions.map((line) => (
              <tr key={line.id} className="border-b last:border-0 hover:bg-muted/40">
                <td className={`${td} font-mono text-xs`}>
                  <Link href={`/assets/${line.asset.id}` as any} className="text-primary hover:underline">
                    {line.asset.assetCode}
                  </Link>
                </td>
                <td className={td}>{locale === "mr" ? line.asset.nameMr : line.asset.name}</td>
                <td className={td}>
                  <span className={`pill ${RESULT_PILL[line.result ?? ""] ?? "pill-IN_STORE"}`}>
                    {line.result}
                  </span>
                </td>
                <td className={td}>{line.scannedAt ? formatDateIN(line.scannedAt) : "—"}</td>
                <td className={`${td} max-w-[280px] truncate`}>{line.remark ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
