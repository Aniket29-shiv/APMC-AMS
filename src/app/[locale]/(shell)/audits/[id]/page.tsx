import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN } from "@/lib/format";
import { CloseCycleButton } from "@/components/audit/close-cycle-button";
import { Link } from "@/i18n/routing";
import { Printer, ScanLine } from "lucide-react";

export const dynamic = "force-dynamic";

const RESULT_PILL: Record<string, string> = {
  FOUND: "pill-IN_USE",
  NOT_FOUND: "pill-LOST",
  MISPLACED: "pill-UNDER_MAINTENANCE",
  CONDITION_CHANGED: "pill-SCRAP_PROPOSED",
  UNTAGGED_EXTRA: "pill-IN_TRANSIT",
};

export default async function AuditCyclePage({
  params,
}: {
  params: { locale: string; id: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("audit.view")) redirect(`/${params.locale}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const cycle = await db.auditCycle.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    include: { organisation: { select: { name: true, nameMr: true } } },
  });
  if (!cycle) notFound();

  const [total, scanned, byResult, exceptions, locations] = await Promise.all([
    db.auditLine.count({ where: { auditCycleId: cycle.id } }),
    db.auditLine.count({ where: { auditCycleId: cycle.id, scannedAt: { not: null } } }),
    db.auditLine.groupBy({
      by: ["result"],
      where: { auditCycleId: cycle.id, result: { not: null } },
      _count: { _all: true },
    }),
    db.auditLine.findMany({
      where: {
        auditCycleId: cycle.id,
        result: { in: ["NOT_FOUND", "MISPLACED", "CONDITION_CHANGED", "UNTAGGED_EXTRA"] },
      },
      take: 300,
      include: { asset: { select: { id: true, assetCode: true, name: true, nameMr: true } } },
    }),
    db.locationNode.findMany({
      where: { organisationId: cycle.organisationId, deletedAt: null },
      select: { id: true, name: true, nameMr: true },
    }),
  ]);
  const counts = new Map(byResult.map((r) => [r.result!, r._count._all]));
  const locName = (id: string | null) => {
    if (!id) return "—";
    const l = locations.find((x) => x.id === id);
    return l ? (locale === "mr" ? l.nameMr : l.name) : "—";
  };
  const pct = Math.round((scanned / Math.max(1, total)) * 100);

  const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
  const td = "px-3 py-1.5 text-sm";

  return (
    <div className="space-y-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold">
            {cycle.name}
            <span
              className={`pill ${
                cycle.status === "CLOSED"
                  ? "pill-IN_USE"
                  : cycle.status === "IN_PROGRESS"
                    ? "pill-UNDER_MAINTENANCE"
                    : "pill-IN_STORE"
              }`}
            >
              {t(`registers.audits.status.${cycle.status}`)}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "mr" ? cycle.organisation.nameMr : cycle.organisation.name} ·{" "}
            {formatDateIN(cycle.startDate)} – {formatDateIN(cycle.endDate)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {cycle.status === "IN_PROGRESS" && user.permissions.includes("audit.execute") && (
            <Link
              href="/audits/scan"
              className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
            >
              <ScanLine className="h-4 w-4" />
              {t("verification.scanTitle")}
            </Link>
          )}
          {cycle.status === "CLOSED" && (
            <Link
              href={`/audits/${cycle.id}/report` as any}
              className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
            >
              <Printer className="h-4 w-4" />
              {t("verification.reconReport")}
            </Link>
          )}
          {cycle.status === "IN_PROGRESS" && user.permissions.includes("audit.close") && (
            <CloseCycleButton cycleId={cycle.id} pending={total - scanned} />
          )}
        </div>
      </div>

      {/* Progress + summary */}
      <div className="rounded-md border bg-card p-4">
        <div className="mb-1 flex justify-between text-sm">
          <span className="font-medium">{t("verification.progress")}</span>
          <span className="tabular-nums">
            {scanned}/{total} · {pct}%
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {(["FOUND", "NOT_FOUND", "MISPLACED", "CONDITION_CHANGED", "UNTAGGED_EXTRA"] as const).map(
            (result) => (
              <div key={result} className="rounded border p-2 text-center">
                <div className="text-lg font-semibold tabular-nums">{counts.get(result) ?? 0}</div>
                <span className={`pill ${RESULT_PILL[result]}`}>{result.replaceAll("_", " ")}</span>
              </div>
            )
          )}
        </div>
      </div>

      {/* Exceptions */}
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("assets.columns.code")}</th>
              <th className={th}>{t("assets.columns.name")}</th>
              <th className={th}>{t("reportsExtra.result")}</th>
              <th className={th}>{t("verification.expectedLocation")}</th>
              <th className={th}>{t("verification.scannedLocation")}</th>
              <th className={th}>{t("verification.remark")}</th>
            </tr>
          </thead>
          <tbody>
            {exceptions.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-10 text-center text-sm text-muted-foreground">
                  {t("common.noResults")}
                </td>
              </tr>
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
                  <span className={`pill ${RESULT_PILL[line.result!] ?? "pill-IN_STORE"}`}>
                    {line.result}
                  </span>
                </td>
                <td className={td}>{locName(line.expectedLocationId)}</td>
                <td className={td}>{locName(line.scannedLocationId)}</td>
                <td className={`${td} max-w-[220px] truncate`}>{line.remark ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
