import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { computeFar } from "@/lib/far";
import { financialYearOf, formatINR } from "@/lib/format";
import { RecomputeButton } from "@/components/reports/recompute-button";
import { Link } from "@/i18n/routing";
import { FileSpreadsheet } from "lucide-react";

export const dynamic = "force-dynamic";

// Fixed Asset Register (§5.8) — the auditor format.
export default async function FarPage({
  params: { locale: localeParam },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { fy?: string; orgId?: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${localeParam}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const years = await db.financialYear.findMany({ orderBy: { startDate: "desc" } });
  const fy = searchParams.fy && years.some((y) => y.code === searchParams.fy)
    ? searchParams.fy
    : financialYearOf(new Date());

  const orgs = await db.organisation.findMany({
    where: { deletedAt: null, type: "APMC", ...(orgIds ? { id: { in: orgIds } } : {}) },
    orderBy: { name: "asc" },
    select: { id: true, name: true, nameMr: true },
  });
  const orgFilter = orgs.some((o) => o.id === searchParams.orgId) ? searchParams.orgId : undefined;

  const { rows, totals } = await computeFar({ fyCode: fy, orgIds, orgFilter });

  const th = "px-2 py-2 text-right text-xs font-medium text-muted-foreground first:text-left";
  const td = "px-2 py-1.5 text-right text-sm tabular-nums first:text-left first:font-medium";

  const exportQs = new URLSearchParams({ fy, ...(orgFilter ? { orgId: orgFilter } : {}) });

  return (
    <div className="py-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">{t("menu.tiles.far")} — {fy}</h1>
        <div className="flex items-center gap-2">
          {user.permissions.includes("fy.lock") && <RecomputeButton />}
          {user.permissions.includes("report.export") && (
            <a
              href={`/api/v1/reports/far/export?${exportQs}`}
              className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent/90"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {t("common.exportExcel")}
            </a>
          )}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1 text-xs">
        {years.map((y) => (
          <Link
            key={y.code}
            href={`/reports/far?fy=${y.code}${orgFilter ? `&orgId=${orgFilter}` : ""}` as any}
            className={`rounded border px-2 py-1 ${y.code === fy ? "border-primary bg-primary/10 font-medium text-primary" : "hover:bg-muted"}`}
          >
            {y.code}
          </Link>
        ))}
        <span className="mx-2 border-l" />
        <Link
          href={`/reports/far?fy=${fy}` as any}
          className={`rounded border px-2 py-1 ${!orgFilter ? "border-primary bg-primary/10 font-medium text-primary" : "hover:bg-muted"}`}
        >
          {t("common.all")}
        </Link>
        {orgs.map((o) => (
          <Link
            key={o.id}
            href={`/reports/far?fy=${fy}&orgId=${o.id}` as any}
            className={`max-w-[160px] truncate rounded border px-2 py-1 ${o.id === orgFilter ? "border-primary bg-primary/10 font-medium text-primary" : "hover:bg-muted"}`}
          >
            {locale === "mr" ? o.nameMr : o.name}
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("assets.columns.category")}</th>
              <th className={th}>{t("farReport.openingGross")}</th>
              <th className={th}>{t("farReport.additions")}</th>
              <th className={th}>{t("farReport.deletions")}</th>
              <th className={th}>{t("farReport.closingGross")}</th>
              <th className={th}>{t("farReport.openingDep")}</th>
              <th className={th}>{t("farReport.depYear")}</th>
              <th className={th}>{t("farReport.closingDep")}</th>
              <th className={th}>{t("farReport.netBlock")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.categoryId} className="border-b last:border-0 hover:bg-muted/40">
                <td className={td}>{locale === "mr" ? row.categoryMr : row.category}</td>
                <td className={td}>{formatINR(row.openingGross)}</td>
                <td className={td}>{formatINR(row.additions)}</td>
                <td className={td}>{formatINR(row.deletions)}</td>
                <td className={td}>{formatINR(row.closingGross)}</td>
                <td className={td}>{formatINR(row.openingDep)}</td>
                <td className={td}>{formatINR(row.depYear)}</td>
                <td className={td}>{formatINR(row.closingDep)}</td>
                <td className={`${td} font-semibold`}>{formatINR(row.netBlock)}</td>
              </tr>
            ))}
            <tr className="border-t-2 bg-muted/40 font-bold">
              <td className={td}>{locale === "mr" ? totals.categoryMr : totals.category}</td>
              <td className={td}>{formatINR(totals.openingGross)}</td>
              <td className={td}>{formatINR(totals.additions)}</td>
              <td className={td}>{formatINR(totals.deletions)}</td>
              <td className={td}>{formatINR(totals.closingGross)}</td>
              <td className={td}>{formatINR(totals.openingDep)}</td>
              <td className={td}>{formatINR(totals.depYear)}</td>
              <td className={td}>{formatINR(totals.closingDep)}</td>
              <td className={td}>{formatINR(totals.netBlock)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
