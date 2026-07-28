import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN } from "@/lib/format";
import { Link } from "@/i18n/routing";
import { RegisterPager } from "@/components/registers/pager";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

const STATUS_PILL: Record<string, string> = {
  PLANNED: "pill-IN_STORE",
  IN_PROGRESS: "pill-UNDER_MAINTENANCE",
  CLOSED: "pill-IN_USE",
};

export default async function AuditsPage({
  params,
  searchParams,
}: {
  params: { locale: string };
  searchParams: Record<string, string>;
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("audit.view")) redirect(`/${params.locale}/menu`);
  const t = await getTranslations();
  const locale = await getLocale();
  const orgIds = await getVisibleOrgIds(user);

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const where: Prisma.AuditCycleWhereInput = {
    deletedAt: null,
    ...(orgIds ? { organisationId: { in: orgIds } } : {}),
  };

  const [cycles, total] = await Promise.all([
    db.auditCycle.findMany({
      where,
      include: { organisation: { select: { name: true, nameMr: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.auditCycle.count({ where }),
  ]);

  const cycleIds = cycles.map((c) => c.id);
  const [lineTotals, lineScanned, lineResults] = await Promise.all([
    db.auditLine.groupBy({
      by: ["auditCycleId"],
      where: { auditCycleId: { in: cycleIds } },
      _count: { _all: true },
    }),
    db.auditLine.groupBy({
      by: ["auditCycleId"],
      where: { auditCycleId: { in: cycleIds }, scannedAt: { not: null } },
      _count: { _all: true },
    }),
    db.auditLine.groupBy({
      by: ["auditCycleId", "result"],
      where: { auditCycleId: { in: cycleIds } },
      _count: { _all: true },
    }),
  ]);

  const totalsMap = new Map(lineTotals.map((r) => [r.auditCycleId, r._count._all]));
  const scannedMap = new Map(lineScanned.map((r) => [r.auditCycleId, r._count._all]));
  const resultCount = (cycleId: string, result: string) =>
    lineResults.find((r) => r.auditCycleId === cycleId && r.result === result)?._count._all ?? 0;

  const td = "px-3 py-1.5 text-sm";
  const th = "px-3 py-1.5 text-left text-xs font-medium text-muted-foreground";

  return (
    <div className="space-y-3 py-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("registers.audits.title")}</h1>
        <div className="flex items-center gap-2">
          {user.permissions.includes("audit.execute") && (
            <>
              <Link
                href={"/audits/scan" as any}
                className="rounded-md border px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
              >
                {t("verification.scanTitle")}
              </Link>
              <Link
                href={"/audits/new" as any}
                className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent/90"
              >
                {t("verification.newCycle")}
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">
        {cycles.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">{t("registers.audits.empty")}</p>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-muted/60">
              <tr>
                <th className={th}>{t("registers.audits.columns.name")}</th>
                <th className={th}>{t("registers.shared.apmc")}</th>
                <th className={th}>{t("registers.audits.columns.period")}</th>
                <th className={th}>{t("registers.shared.status")}</th>
                <th className={th}>{t("registers.audits.columns.progress")}</th>
              </tr>
            </thead>
            <tbody>
              {cycles.map((c) => {
                const totalLines = totalsMap.get(c.id) ?? 0;
                const scannedLines = scannedMap.get(c.id) ?? 0;
                const pct = totalLines > 0 ? Math.round((scannedLines / totalLines) * 100) : 0;
                return (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className={`${td} font-medium`}>
                      <Link href={`/audits/${c.id}` as any} className="text-primary hover:underline">
                        {c.name}
                      </Link>
                    </td>
                    <td className={td}>
                      {locale === "mr" ? c.organisation.nameMr : c.organisation.name}
                    </td>
                    <td className={td}>
                      {formatDateIN(c.startDate)} – {formatDateIN(c.endDate)}
                    </td>
                    <td className={td}>
                      <span className={`pill ${STATUS_PILL[c.status] ?? "pill-IN_STORE"}`}>
                        {t(`registers.audits.status.${c.status}`)}
                      </span>
                    </td>
                    <td className={td}>
                      <div className="text-xs tabular-nums">
                        {t("registers.audits.scannedOf", { scanned: scannedLines, total: totalLines })}
                      </div>
                      <div className="mt-1 h-1.5 w-36 rounded-full bg-muted">
                        <div
                          className="h-1.5 rounded-full bg-primary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1 flex gap-3 text-[11px]">
                        <span className="text-emerald-700">
                          {t("registers.audits.columns.found")} {resultCount(c.id, "FOUND")}
                        </span>
                        <span className="text-red-700">
                          {t("registers.audits.columns.notFound")} {resultCount(c.id, "NOT_FOUND")}
                        </span>
                        <span className="text-amber-700">
                          {t("registers.audits.columns.misplaced")} {resultCount(c.id, "MISPLACED")}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <RegisterPager page={page} total={total} pageSize={PAGE_SIZE} basePath="/audits" />
    </div>
  );
}
