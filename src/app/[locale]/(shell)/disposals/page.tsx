import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN, formatINR } from "@/lib/format";
import { Link } from "@/i18n/routing";
import { RegisterPager } from "@/components/registers/pager";
import type { DisposalStatus, Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

const STATUSES: DisposalStatus[] = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "COMPLETED",
];

const STATUS_PILL: Record<string, string> = {
  DRAFT: "pill-IN_STORE",
  PENDING_APPROVAL: "pill-UNDER_MAINTENANCE",
  APPROVED: "pill-ASSIGNED",
  COMPLETED: "pill-IN_USE",
  REJECTED: "pill-LOST",
};

export default async function DisposalsPage({
  params,
  searchParams,
}: {
  params: { locale: string };
  searchParams: Record<string, string>;
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("disposal.view")) redirect(`/${params.locale}/menu`);
  const t = await getTranslations();
  const locale = await getLocale();
  const orgIds = await getVisibleOrgIds(user);

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const statusFilter = STATUSES.find((s) => s === searchParams.status);

  const where: Prisma.DisposalRequestWhereInput = {
    deletedAt: null,
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(orgIds ? { organisationId: { in: orgIds } } : {}),
  };

  const [rows, total, orgs, realisedAgg] = await Promise.all([
    db.disposalRequest.findMany({
      where,
      include: {
        realisation: true,
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.disposalRequest.count({ where }),
    db.organisation.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, nameMr: true },
    }),
    db.disposalRealisation.aggregate({
      _sum: { realisedAmount: true },
      where: { disposalRequest: where },
    }),
  ]);

  const orgMap = new Map(orgs.map((o) => [o.id, o]));
  const orgName = (id: string) => {
    const o = orgMap.get(id);
    return o ? (locale === "mr" ? o.nameMr : o.name) : "—";
  };
  const realisedTotal = Number(realisedAgg._sum.realisedAmount ?? 0);

  const td = "px-3 py-1.5 text-sm";
  const th = "px-3 py-1.5 text-left text-xs font-medium text-muted-foreground";
  const chip = (isActive: boolean) =>
    `rounded-full border px-3 py-1 text-xs font-medium ${
      isActive ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
    }`;

  return (
    <div className="space-y-3 py-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("registers.disposals.title")}</h1>
        {user.permissions.includes("disposal.create") && (
          <Link
            href={"/disposals/new" as any}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent/90"
          >
            {t("disposal.newTitle")}
          </Link>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Link href={"/disposals" as any} className={chip(!statusFilter)}>
          {t("registers.disposals.tabs.all")}
        </Link>
        <Link
          href={"/disposals?status=PENDING_APPROVAL" as any}
          className={chip(statusFilter === "PENDING_APPROVAL")}
        >
          {t("registers.disposals.tabs.pending")}
        </Link>
        <Link
          href={"/disposals?status=COMPLETED" as any}
          className={chip(statusFilter === "COMPLETED")}
        >
          {t("registers.disposals.tabs.completed")}
        </Link>
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">{t("registers.disposals.empty")}</p>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-muted/60">
              <tr>
                <th className={th}>{t("registers.disposals.columns.requestNo")}</th>
                <th className={th}>{t("registers.shared.apmc")}</th>
                <th className={th}>{t("registers.disposals.columns.items")}</th>
                <th className={th}>{t("registers.disposals.columns.reason")}</th>
                <th className={th}>{t("registers.disposals.columns.method")}</th>
                <th className={th}>{t("registers.disposals.columns.reservePrice")}</th>
                <th className={th}>{t("registers.shared.status")}</th>
                <th className={th}>{t("registers.disposals.columns.realisedAmount")}</th>
                <th className={th}>{t("registers.disposals.columns.saleDate")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className="border-b last:border-0">
                  <td className={`${td} font-mono text-xs`}>
                    <Link href={`/disposals/${d.id}` as any} className="font-medium text-primary hover:underline">
                      {d.requestNo}
                    </Link>
                  </td>
                  <td className={td}>{orgName(d.organisationId)}</td>
                  <td className={`${td} tabular-nums`}>{d._count.items}</td>
                  <td className={td}>{t(`registers.disposals.reason.${d.reason}`)}</td>
                  <td className={td}>{t(`registers.disposals.method.${d.method}`)}</td>
                  <td className={`${td} tabular-nums`}>
                    {formatINR(d.reservePrice ? Number(d.reservePrice) : null)}
                  </td>
                  <td className={td}>
                    <span className={`pill ${STATUS_PILL[d.status] ?? "pill-IN_STORE"}`}>
                      {t(`registers.disposals.status.${d.status}`)}
                    </span>
                  </td>
                  <td className={`${td} tabular-nums`}>
                    {d.realisation ? formatINR(Number(d.realisation.realisedAmount)) : "—"}
                  </td>
                  <td className={td}>{formatDateIN(d.realisation?.saleDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="px-1 text-sm">
        <span className="text-muted-foreground">{t("registers.disposals.totalRealised")}: </span>
        <span className="font-semibold tabular-nums">{formatINR(realisedTotal)}</span>
      </div>

      <RegisterPager
        page={page}
        total={total}
        pageSize={PAGE_SIZE}
        basePath="/disposals"
        params={{ status: statusFilter }}
      />
    </div>
  );
}
