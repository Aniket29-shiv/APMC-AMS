import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds, orgScopeFilter } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN, formatINR, daysBetween } from "@/lib/format";
import { StatusPill } from "@/components/assets/status-pill";
import { Link } from "@/i18n/routing";

export const dynamic = "force-dynamic";

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const td = "px-3 py-1.5 text-sm";

// Idle & under-utilised assets — pain point #4 (§5.9 report 4)
export default async function IdleAssetsReport({
  params: { locale: localeParam },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { days?: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${localeParam}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);

  const minDays = Math.max(30, parseInt(searchParams.days ?? "90", 10) || 90);
  const cutoff = new Date(Date.now() - minDays * 86_400_000);
  const orgIds = await getVisibleOrgIds(user);

  const assets = await db.asset.findMany({
    where: {
      deletedAt: null,
      ...orgScopeFilter(orgIds),
      OR: [
        { status: "IDLE" },
        { status: { in: ["IN_STORE", "ASSIGNED", "IN_USE"] }, lastMovementAt: { lt: cutoff } },
      ],
    },
    orderBy: { lastMovementAt: "asc" },
    take: 500,
    select: {
      id: true, assetCode: true, name: true, nameMr: true, status: true,
      lastMovementAt: true, currentBookValue: true,
      category: { select: { name: true, nameMr: true } },
      organisation: { select: { name: true, nameMr: true } },
      location: { select: { name: true, nameMr: true } },
    },
  });

  const now = new Date();
  const totalValue = assets.reduce((s, a) => s + Number(a.currentBookValue ?? 0), 0);

  return (
    <div className="py-4">
      <div className="mb-1 flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("menu.tiles.idleAssets")}</h1>
        <div className="flex gap-1 text-xs">
          {[90, 180, 365].map((d) => (
            <Link
              key={d}
              href={`/reports/idle-assets?days=${d}` as any}
              className={`rounded border px-2 py-1 ${minDays === d ? "border-primary bg-primary/10 font-medium text-primary" : "hover:bg-muted"}`}
            >
              {d}+ {t("common.days")}
            </Link>
          ))}
        </div>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        {assets.length} {t("common.rows")} · {t("assets.columns.bookValue")}: {formatINR(totalValue)}
      </p>
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("assets.columns.code")}</th>
              <th className={th}>{t("assets.columns.name")}</th>
              <th className={th}>{t("assets.columns.category")}</th>
              <th className={th}>{t("assets.columns.apmc")}</th>
              <th className={th}>{t("assets.columns.location")}</th>
              <th className={th}>{t("assets.columns.status")}</th>
              <th className={th}>{t("assets.columns.lastMovement")}</th>
              <th className={th}>{t("reportsExtra.idleDays")}</th>
              <th className={th}>{t("assets.columns.bookValue")}</th>
            </tr>
          </thead>
          <tbody>
            {assets.length === 0 && (
              <tr><td colSpan={9} className="px-3 py-10 text-center text-sm text-muted-foreground">{t("common.noResults")}</td></tr>
            )}
            {assets.map((a) => {
              const idleDays = a.lastMovementAt ? daysBetween(a.lastMovementAt, now) : null;
              return (
                <tr key={a.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className={`${td} font-mono text-xs`}>
                    <Link href={`/assets/${a.id}` as any} className="text-primary hover:underline">
                      {a.assetCode}
                    </Link>
                  </td>
                  <td className={td}>{locale === "mr" ? a.nameMr : a.name}</td>
                  <td className={td}>{locale === "mr" ? a.category.nameMr : a.category.name}</td>
                  <td className={td}>{locale === "mr" ? a.organisation.nameMr : a.organisation.name}</td>
                  <td className={td}>{(locale === "mr" ? a.location?.nameMr : a.location?.name) ?? "—"}</td>
                  <td className={td}><StatusPill status={a.status} /></td>
                  <td className={td}>{formatDateIN(a.lastMovementAt)}</td>
                  <td className={`${td} tabular-nums font-medium ${idleDays && idleDays > 180 ? "text-destructive" : ""}`}>
                    {idleDays ?? "—"}
                  </td>
                  <td className={`${td} tabular-nums`}>{formatINR(a.currentBookValue ? Number(a.currentBookValue) : null)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
