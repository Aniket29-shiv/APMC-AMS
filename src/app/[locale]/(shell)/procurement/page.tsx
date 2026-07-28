import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatINR, formatNumberIN } from "@/lib/format";
import { Link } from "@/i18n/routing";
import { RegisterPager } from "@/components/registers/pager";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

const STATUS_PILL: Record<string, string> = {
  AVAILABILITY_CHECKED: "pill-UNDER_MAINTENANCE",
  CONVERTED_TO_TRANSFER: "pill-IN_USE",
};

export default async function ProcurementPage({
  params,
  searchParams,
}: {
  params: { locale: string };
  searchParams: Record<string, string>;
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("procurement.view")) redirect(`/${params.locale}/menu`);
  const t = await getTranslations();
  const locale = await getLocale();
  const orgIds = await getVisibleOrgIds(user);

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const where: Prisma.ProcurementIntentWhereInput = {
    deletedAt: null,
    ...(orgIds ? { organisationId: { in: orgIds } } : {}),
  };

  const [rows, total, orgs, avoidedAgg] = await Promise.all([
    db.procurementIntent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.procurementIntent.count({ where }),
    db.organisation.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, nameMr: true },
    }),
    db.procurementIntent.aggregate({
      _sum: { suppressedPurchaseValue: true },
      where,
    }),
  ]);

  const orgMap = new Map(orgs.map((o) => [o.id, o]));
  const orgName = (id: string) => {
    const o = orgMap.get(id);
    return o ? (locale === "mr" ? o.nameMr : o.name) : "—";
  };
  const avoidedTotal = Number(avoidedAgg._sum.suppressedPurchaseValue ?? 0);

  const td = "px-3 py-1.5 text-sm";
  const th = "px-3 py-1.5 text-left text-xs font-medium text-muted-foreground";

  return (
    <div className="space-y-3 py-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("registers.procurement.title")}</h1>
        {user.permissions.includes("procurement.create") && (
          <Link
            href={"/procurement/new" as any}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent/90"
          >
            {t("guard.title")}
          </Link>
        )}
      </div>

      <div className="rounded-md border bg-card px-4 py-3">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {t("registers.procurement.avoidedTotal")}
        </div>
        <div className="text-2xl font-semibold tabular-nums text-accent">
          {formatINR(avoidedTotal)}
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">{t("registers.procurement.empty")}</p>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-muted/60">
              <tr>
                <th className={th}>{t("registers.procurement.columns.intentNo")}</th>
                <th className={th}>{t("registers.shared.apmc")}</th>
                <th className={th}>{t("registers.procurement.columns.requestedItem")}</th>
                <th className={th}>{t("registers.procurement.columns.quantity")}</th>
                <th className={th}>{t("registers.procurement.columns.estUnitCost")}</th>
                <th className={th}>{t("registers.shared.status")}</th>
                <th className={th}>{t("registers.procurement.columns.suppressedValue")}</th>
                <th className={th}>{t("registers.procurement.columns.outcome")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className={`${td} font-mono text-xs`}>{p.intentNo}</td>
                  <td className={td}>{orgName(p.organisationId)}</td>
                  <td className={td}>
                    <span className="block max-w-[220px] truncate">{p.requestedItem}</span>
                  </td>
                  <td className={`${td} tabular-nums`}>{formatNumberIN(p.quantity)}</td>
                  <td className={`${td} tabular-nums`}>
                    {formatINR(p.estimatedUnitCost ? Number(p.estimatedUnitCost) : null)}
                  </td>
                  <td className={td}>
                    <span className={`pill ${STATUS_PILL[p.status] ?? "pill-IN_STORE"}`}>
                      {t(`registers.procurement.status.${p.status}`)}
                    </span>
                  </td>
                  <td className={`${td} tabular-nums`}>
                    {formatINR(p.suppressedPurchaseValue ? Number(p.suppressedPurchaseValue) : null)}
                  </td>
                  <td className={td}>
                    <span
                      className="block max-w-[240px] truncate"
                      title={p.outcomeNote ?? undefined}
                    >
                      {p.outcomeNote ?? "—"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <RegisterPager page={page} total={total} pageSize={PAGE_SIZE} basePath="/procurement" />
    </div>
  );
}
