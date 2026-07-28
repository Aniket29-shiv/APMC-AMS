import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds, orgScopeFilter } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN, daysBetween } from "@/lib/format";
import { Link } from "@/i18n/routing";

export const dynamic = "force-dynamic";

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const td = "px-3 py-1.5 text-sm";

// Warranty & AMC expiry pipeline 30/60/90 days (§5.9 report 8)
export default async function WarrantyExpiryReport({
  params: { locale: localeParam },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { window?: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${localeParam}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);

  const windowDays = [30, 60, 90].includes(parseInt(searchParams.window ?? "", 10))
    ? parseInt(searchParams.window!, 10)
    : 90;
  const now = new Date();
  const until = new Date(now.getTime() + windowDays * 86_400_000);
  const orgIds = await getVisibleOrgIds(user);
  const scope = { deletedAt: null as null, ...orgScopeFilter(orgIds) };

  const [warranty, amc] = await Promise.all([
    db.asset.findMany({
      where: { ...scope, warrantyEnd: { gte: now, lte: until } },
      orderBy: { warrantyEnd: "asc" },
      take: 300,
      select: {
        id: true, assetCode: true, name: true, nameMr: true, warrantyEnd: true,
        organisation: { select: { name: true, nameMr: true } },
        vendor: { select: { name: true } },
      },
    }),
    db.asset.findMany({
      where: { ...scope, amcEnd: { gte: now, lte: until } },
      orderBy: { amcEnd: "asc" },
      take: 300,
      select: {
        id: true, assetCode: true, name: true, nameMr: true, amcEnd: true,
        organisation: { select: { name: true, nameMr: true } },
        vendor: { select: { name: true } },
      },
    }),
  ]);

  const rows = [
    ...warranty.map((a) => ({ ...a, type: "Warranty", date: a.warrantyEnd! })),
    ...amc.map((a) => ({ ...a, type: "AMC", date: a.amcEnd! })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  return (
    <div className="py-4">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("menu.tiles.warrantyExpiry")}</h1>
        <div className="flex gap-1 text-xs">
          {[30, 60, 90].map((d) => (
            <Link
              key={d}
              href={`/reports/warranty-expiry?window=${d}` as any}
              className={`rounded border px-2 py-1 ${windowDays === d ? "border-primary bg-primary/10 font-medium text-primary" : "hover:bg-muted"}`}
            >
              {d} {t("common.days")}
            </Link>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("assets.columns.code")}</th>
              <th className={th}>{t("assets.columns.name")}</th>
              <th className={th}>{t("assets.columns.apmc")}</th>
              <th className={th}>{t("reportsExtra.warrantyType")}</th>
              <th className={th}>{t("assets.form.fields.vendor")}</th>
              <th className={th}>{t("assets.form.fields.warrantyEnd")}</th>
              <th className={th}>{t("reportsExtra.daysToExpiry")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-10 text-center text-sm text-muted-foreground">{t("common.noResults")}</td></tr>
            )}
            {rows.map((r) => {
              const days = daysBetween(now, r.date);
              return (
                <tr key={`${r.type}-${r.id}`} className="border-b last:border-0 hover:bg-muted/40">
                  <td className={`${td} font-mono text-xs`}>
                    <Link href={`/assets/${r.id}` as any} className="text-primary hover:underline">
                      {r.assetCode}
                    </Link>
                  </td>
                  <td className={td}>{locale === "mr" ? r.nameMr : r.name}</td>
                  <td className={td}>{locale === "mr" ? r.organisation.nameMr : r.organisation.name}</td>
                  <td className={td}>
                    <span className={`pill ${r.type === "AMC" ? "pill-ASSIGNED" : "pill-UNDER_MAINTENANCE"}`}>{r.type}</span>
                  </td>
                  <td className={td}>{r.vendor?.name ?? "—"}</td>
                  <td className={td}>{formatDateIN(r.date)}</td>
                  <td className={`${td} tabular-nums font-medium ${days <= 30 ? "text-destructive" : ""}`}>{days}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
