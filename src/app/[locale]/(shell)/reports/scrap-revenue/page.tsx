import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN, formatINR, formatINRCompact } from "@/lib/format";

export const dynamic = "force-dynamic";

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const td = "px-3 py-1.5 text-sm";

// Disposal & scrap realisation — pain point #5, outcome #4 (§5.9 report 10)
export default async function ScrapRevenueReport({
  params: { locale: localeParam },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${localeParam}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const realisations = await db.disposalRealisation.findMany({
    where: {
      disposalRequest: {
        deletedAt: null,
        ...(orgIds ? { organisationId: { in: orgIds } } : {}),
      },
    },
    orderBy: { saleDate: "desc" },
    take: 300,
    include: {
      disposalRequest: {
        include: {
          items: { include: { asset: { select: { assetCode: true, name: true, nameMr: true, purchaseCost: true } } } },
        },
      },
    },
  });

  const orgs = await db.organisation.findMany({
    where: { deletedAt: null },
    select: { id: true, name: true, nameMr: true },
  });
  const orgById = new Map(orgs.map((o) => [o.id, o]));

  const total = realisations.reduce((s, r) => s + Number(r.realisedAmount), 0);

  return (
    <div className="py-4">
      <h1 className="mb-1 text-lg font-semibold">{t("menu.tiles.scrapRevenue")}</h1>
      <p className="mb-3 text-sm text-muted-foreground">
        {t("reportsExtra.totalRealised")}:{" "}
        <span className="text-base font-bold text-success">{formatINRCompact(total)}</span>
      </p>
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("reportsExtra.saleDate")}</th>
              <th className={th}>{t("assets.columns.apmc")}</th>
              <th className={th}>{t("assets.columns.name")}</th>
              <th className={th}>{t("reportsExtra.originalCost")}</th>
              <th className={th}>{t("reportsExtra.realisedAmount")}</th>
              <th className={th}>{t("reportsExtra.recoveryPct")}</th>
              <th className={th}>{t("reportsExtra.buyer")}</th>
              <th className={th}>{t("reportsExtra.receiptNo")}</th>
            </tr>
          </thead>
          <tbody>
            {realisations.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-10 text-center text-sm text-muted-foreground">{t("common.noResults")}</td></tr>
            )}
            {realisations.map((r) => {
              const items = r.disposalRequest.items;
              const originalCost = items.reduce((s, i) => s + Number(i.asset.purchaseCost ?? 0), 0);
              const org = orgById.get(r.disposalRequest.organisationId);
              const names = items
                .map((i) => (locale === "mr" ? i.asset.nameMr : i.asset.name))
                .slice(0, 2)
                .join(", ");
              return (
                <tr key={r.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className={td}>{formatDateIN(r.saleDate)}</td>
                  <td className={td}>{org ? (locale === "mr" ? org.nameMr : org.name) : "—"}</td>
                  <td className={`${td} max-w-[240px] truncate`}>
                    {names}
                    {items.length > 2 ? ` +${items.length - 2}` : ""}
                  </td>
                  <td className={`${td} tabular-nums`}>{formatINR(originalCost)}</td>
                  <td className={`${td} tabular-nums font-medium text-success`}>
                    {formatINR(Number(r.realisedAmount))}
                  </td>
                  <td className={`${td} tabular-nums`}>
                    {originalCost > 0 ? `${((Number(r.realisedAmount) / originalCost) * 100).toFixed(1)}%` : "—"}
                  </td>
                  <td className={td}>{r.buyerName}</td>
                  <td className={`${td} font-mono text-xs`}>{r.receiptNo ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
