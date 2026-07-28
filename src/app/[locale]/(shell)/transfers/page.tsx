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
  IN_TRANSIT: "pill-IN_TRANSIT",
  RECEIVED: "pill-IN_USE",
  REJECTED: "pill-LOST",
};

export default async function TransfersPage({
  params,
  searchParams,
}: {
  params: { locale: string };
  searchParams: Record<string, string>;
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("transfer.view")) redirect(`/${params.locale}/menu`);
  const t = await getTranslations();
  const locale = await getLocale();
  const orgIds = await getVisibleOrgIds(user);

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const where: Prisma.TransferWhereInput = {
    deletedAt: null,
    ...(orgIds ? { asset: { organisationId: { in: orgIds } } } : {}),
  };

  const [rows, total, orgs] = await Promise.all([
    db.transfer.findMany({
      where,
      include: {
        asset: { select: { id: true, assetCode: true, name: true, nameMr: true } },
        gatePass: { select: { gatePassNo: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.transfer.count({ where }),
    db.organisation.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, nameMr: true },
    }),
  ]);

  const orgMap = new Map(orgs.map((o) => [o.id, o]));
  const orgName = (id: string) => {
    const o = orgMap.get(id);
    return o ? (locale === "mr" ? o.nameMr : o.name) : "—";
  };

  const td = "px-3 py-1.5 text-sm";
  const th = "px-3 py-1.5 text-left text-xs font-medium text-muted-foreground";

  return (
    <div className="space-y-3 py-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("registers.transfers.title")}</h1>
        {user.permissions.includes("transfer.create") && (
          <Link
            href={"/transfers/new" as any}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent/90"
          >
            {t("menu.tiles.transferRequest")}
          </Link>
        )}
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">{t("registers.transfers.empty")}</p>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-muted/60">
              <tr>
                <th className={th}>{t("registers.transfers.columns.transferNo")}</th>
                <th className={th}>{t("registers.shared.asset")}</th>
                <th className={th}>{t("registers.transfers.columns.fromTo")}</th>
                <th className={th}>{t("registers.shared.status")}</th>
                <th className={th}>{t("registers.transfers.columns.gatePassNo")}</th>
                <th className={th}>{t("registers.transfers.columns.dispatched")}</th>
                <th className={th}>{t("registers.transfers.columns.received")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((tr) => (
                <tr key={tr.id} className="border-b last:border-0">
                  <td className={`${td} font-mono text-xs`}>
                    <Link
                      href={`/transfers/${tr.id}` as any}
                      className="font-medium text-primary hover:underline"
                    >
                      {tr.transferNo}
                    </Link>
                  </td>
                  <td className={td}>
                    <Link
                      href={`/assets/${tr.asset.id}` as any}
                      className="font-mono text-xs font-medium text-primary hover:underline"
                    >
                      {tr.asset.assetCode}
                    </Link>
                    <div className="max-w-[220px] truncate text-[11px] text-muted-foreground">
                      {locale === "mr" ? tr.asset.nameMr : tr.asset.name}
                    </div>
                  </td>
                  <td className={td}>
                    <span className="max-w-[260px] truncate">
                      {orgName(tr.fromOrgId)} → {orgName(tr.toOrgId)}
                    </span>
                  </td>
                  <td className={td}>
                    <span className={`pill ${STATUS_PILL[tr.status] ?? "pill-IN_STORE"}`}>
                      {t(`registers.transfers.status.${tr.status}`)}
                    </span>
                  </td>
                  <td className={`${td} font-mono text-xs`}>{tr.gatePass?.gatePassNo ?? "—"}</td>
                  <td className={td}>{formatDateIN(tr.dispatchedAt)}</td>
                  <td className={td}>{formatDateIN(tr.receivedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <RegisterPager page={page} total={total} pageSize={PAGE_SIZE} basePath="/transfers" />
    </div>
  );
}
