import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { daysBetween, formatDateIN, formatINR } from "@/lib/format";
import { Link } from "@/i18n/routing";
import { RegisterPager } from "@/components/registers/pager";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

const WO_STATUS_PILL: Record<string, string> = {
  OPEN: "pill-IN_STORE",
  ASSIGNED: "pill-ASSIGNED",
  IN_PROGRESS: "pill-UNDER_MAINTENANCE",
  ON_HOLD: "pill-IDLE",
  COMPLETED: "pill-IN_USE",
  VERIFIED: "pill-IN_USE",
  CANCELLED: "pill-IN_STORE",
};

export default async function MaintenancePage({
  params,
  searchParams,
}: {
  params: { locale: string };
  searchParams: Record<string, string>;
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("maintenance.view")) redirect(`/${params.locale}/menu`);
  const t = await getTranslations();
  const locale = await getLocale();
  const orgIds = await getVisibleOrgIds(user);

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const filter =
    searchParams.filter === "overdue" || searchParams.filter === "calibration"
      ? searchParams.filter
      : undefined;

  const now = new Date();
  const assetScope = orgIds ? { asset: { organisationId: { in: orgIds } } } : {};

  const woWhere: Prisma.WorkOrderWhereInput = { deletedAt: null, ...assetScope };
  const overduePmWhere: Prisma.MaintenanceScheduleWhereInput = {
    deletedAt: null,
    isActive: true,
    nextDueDate: { lt: now },
    type: { in: ["PREVENTIVE", "INSPECTION"] },
    ...assetScope,
  };
  const overdueCalWhere: Prisma.MaintenanceScheduleWhereInput = {
    deletedAt: null,
    isActive: true,
    nextDueDate: { lt: now },
    type: "CALIBRATION",
    ...assetScope,
  };

  const [woStatusCounts, overduePmCount, overdueCalCount] = await Promise.all([
    db.workOrder.groupBy({
      by: ["status"],
      where: woWhere,
      _count: { _all: true },
    }),
    db.maintenanceSchedule.count({ where: overduePmWhere }),
    db.maintenanceSchedule.count({ where: overdueCalWhere }),
  ]);
  const statusCount = (s: string) =>
    woStatusCounts.find((r) => r.status === s)?._count._all ?? 0;

  const td = "px-3 py-1.5 text-sm";
  const th = "px-3 py-1.5 text-left text-xs font-medium text-muted-foreground";
  const chip = (isActive: boolean) =>
    `rounded-full border px-3 py-1 text-xs font-medium ${
      isActive ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
    }`;

  const summary = [
    { key: "open", label: t("registers.maintenance.summary.open"), value: statusCount("OPEN"), alert: false },
    { key: "assigned", label: t("registers.maintenance.summary.assigned"), value: statusCount("ASSIGNED"), alert: false },
    { key: "inProgress", label: t("registers.maintenance.summary.inProgress"), value: statusCount("IN_PROGRESS"), alert: false },
    { key: "overduePm", label: t("registers.maintenance.summary.overduePm"), value: overduePmCount, alert: true },
    { key: "overdueCalibration", label: t("registers.maintenance.summary.overdueCalibration"), value: overdueCalCount, alert: true },
  ];

  let content: React.ReactNode;
  let total: number;

  if (filter) {
    const schedWhere = filter === "calibration" ? overdueCalWhere : overduePmWhere;
    const [schedules, schedTotal] = await Promise.all([
      db.maintenanceSchedule.findMany({
        where: schedWhere,
        include: { asset: { select: { id: true, assetCode: true, name: true, nameMr: true } } },
        orderBy: { nextDueDate: "asc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      db.maintenanceSchedule.count({ where: schedWhere }),
    ]);
    total = schedTotal;
    content =
      schedules.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">{t("registers.maintenance.emptySchedules")}</p>
      ) : (
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("registers.maintenance.columns.scheduleName")}</th>
              <th className={th}>{t("registers.shared.asset")}</th>
              <th className={th}>{t("registers.shared.type")}</th>
              <th className={th}>{t("registers.maintenance.columns.frequencyDays")}</th>
              <th className={th}>{t("registers.maintenance.columns.nextDue")}</th>
              <th className={th}>{t("registers.maintenance.columns.daysOverdue")}</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((s) => (
              <tr key={s.id} className="border-b last:border-0">
                <td className={td}>{s.name}</td>
                <td className={td}>
                  {s.asset ? (
                    <>
                      <Link
                        href={`/assets/${s.asset.id}` as any}
                        className="font-mono text-xs font-medium text-primary hover:underline"
                      >
                        {s.asset.assetCode}
                      </Link>
                      <div className="max-w-[220px] truncate text-[11px] text-muted-foreground">
                        {locale === "mr" ? s.asset.nameMr : s.asset.name}
                      </div>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className={td}>{t(`registers.maintenance.woType.${s.type}`)}</td>
                <td className={`${td} tabular-nums`}>{s.frequencyDays}</td>
                <td className={`${td} font-medium text-red-600`}>{formatDateIN(s.nextDueDate)}</td>
                <td className={`${td} tabular-nums text-red-600`}>{daysBetween(s.nextDueDate, now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
  } else {
    const [workOrders, woTotal] = await Promise.all([
      db.workOrder.findMany({
        where: woWhere,
        include: {
          asset: { select: { id: true, assetCode: true, name: true, nameMr: true } },
          vendor: { select: { name: true } },
        },
        orderBy: { reportedAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      db.workOrder.count({ where: woWhere }),
    ]);
    total = woTotal;

    const empIds = workOrders
      .map((wo) => wo.assignedToEmployeeId)
      .filter((id): id is string => Boolean(id));
    const employees = empIds.length
      ? await db.employee.findMany({
          where: { id: { in: empIds } },
          select: { id: true, name: true, nameMr: true },
        })
      : [];
    const empMap = new Map(employees.map((e) => [e.id, e]));

    content =
      workOrders.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">{t("registers.maintenance.empty")}</p>
      ) : (
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("registers.maintenance.columns.woNumber")}</th>
              <th className={th}>{t("registers.shared.asset")}</th>
              <th className={th}>{t("registers.shared.type")}</th>
              <th className={th}>{t("registers.maintenance.columns.priority")}</th>
              <th className={th}>{t("registers.shared.status")}</th>
              <th className={th}>{t("registers.maintenance.columns.reported")}</th>
              <th className={th}>{t("registers.maintenance.columns.scheduled")}</th>
              <th className={th}>{t("registers.maintenance.columns.completed")}</th>
              <th className={th}>{t("registers.maintenance.columns.totalCost")}</th>
              <th className={th}>{t("registers.maintenance.columns.vendorAssignee")}</th>
            </tr>
          </thead>
          <tbody>
            {workOrders.map((wo) => {
              const emp = wo.assignedToEmployeeId ? empMap.get(wo.assignedToEmployeeId) : undefined;
              return (
                <tr key={wo.id} className="border-b last:border-0">
                  <td className={`${td} font-mono text-xs`}>{wo.woNumber}</td>
                  <td className={td}>
                    <Link
                      href={`/assets/${wo.asset.id}` as any}
                      className="font-mono text-xs font-medium text-primary hover:underline"
                    >
                      {wo.asset.assetCode}
                    </Link>
                    <div className="max-w-[220px] truncate text-[11px] text-muted-foreground">
                      {locale === "mr" ? wo.asset.nameMr : wo.asset.name}
                    </div>
                  </td>
                  <td className={td}>{t(`registers.maintenance.woType.${wo.type}`)}</td>
                  <td className={td}>{t(`registers.maintenance.priority.${wo.priority}`)}</td>
                  <td className={td}>
                    <span className={`pill ${WO_STATUS_PILL[wo.status] ?? "pill-IN_STORE"}`}>
                      {t(`registers.maintenance.woStatus.${wo.status}`)}
                    </span>
                  </td>
                  <td className={td}>{formatDateIN(wo.reportedAt)}</td>
                  <td className={td}>{formatDateIN(wo.scheduledDate)}</td>
                  <td className={td}>{formatDateIN(wo.completedAt)}</td>
                  <td className={`${td} tabular-nums`}>
                    {formatINR(wo.totalCost ? Number(wo.totalCost) : null)}
                  </td>
                  <td className={td}>
                    {wo.vendor?.name ?? (emp ? (locale === "mr" ? emp.nameMr : emp.name) : "—")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      );
  }

  return (
    <div className="space-y-3 py-4">
      <h1 className="text-lg font-semibold">{t("registers.maintenance.title")}</h1>

      <div className="flex flex-wrap gap-3">
        {summary.map((s) => (
          <div key={s.key} className="min-w-[150px] rounded-md border bg-card px-4 py-3">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{s.label}</div>
            <div
              className={`text-xl font-semibold tabular-nums ${
                s.alert && s.value > 0 ? "text-red-600" : ""
              }`}
            >
              {s.value}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <Link href={"/maintenance" as any} className={chip(!filter)}>
          {t("registers.maintenance.tabs.workOrders")}
        </Link>
        <Link href={"/maintenance?filter=overdue" as any} className={chip(filter === "overdue")}>
          {t("registers.maintenance.tabs.overdue")}
        </Link>
        <Link
          href={"/maintenance?filter=calibration" as any}
          className={chip(filter === "calibration")}
        >
          {t("registers.maintenance.tabs.calibration")}
        </Link>
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">{content}</div>

      <RegisterPager
        page={page}
        total={total}
        pageSize={PAGE_SIZE}
        basePath="/maintenance"
        params={{ filter }}
      />
    </div>
  );
}
