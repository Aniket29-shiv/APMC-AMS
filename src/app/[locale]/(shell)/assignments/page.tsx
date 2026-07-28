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

export default async function AssignmentsPage({
  params,
  searchParams,
}: {
  params: { locale: string };
  searchParams: Record<string, string>;
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("assignment.view")) redirect(`/${params.locale}/menu`);
  const t = await getTranslations();
  const locale = await getLocale();
  const orgIds = await getVisibleOrgIds(user);

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const activeOnly = searchParams.active === "1";

  const where: Prisma.AssignmentWhereInput = {
    deletedAt: null,
    ...(activeOnly ? { returnedAt: null } : {}),
    ...(orgIds ? { asset: { organisationId: { in: orgIds } } } : {}),
  };

  const [rows, total] = await Promise.all([
    db.assignment.findMany({
      where,
      include: {
        asset: { select: { id: true, assetCode: true, name: true, nameMr: true } },
        employee: { select: { name: true, nameMr: true, designation: true } },
      },
      orderBy: { issuedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.assignment.count({ where }),
  ]);

  const now = new Date();
  const td = "px-3 py-1.5 text-sm";
  const th = "px-3 py-1.5 text-left text-xs font-medium text-muted-foreground";
  const chip = (isActive: boolean) =>
    `rounded-full border px-3 py-1 text-xs font-medium ${
      isActive ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
    }`;

  const canReturn = user.permissions.includes("assignment.return");
  const canIssue = user.permissions.includes("assignment.create");

  return (
    <div className="space-y-3 py-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("registers.assignments.title")}</h1>
        {canIssue && (
          <Link
            href={"/assignments/new" as any}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent/90"
          >
            {t("menu.tiles.issueAsset")}
          </Link>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Link href={"/assignments" as any} className={chip(!activeOnly)}>
          {t("registers.assignments.tabs.all")}
        </Link>
        <Link href={"/assignments?active=1" as any} className={chip(activeOnly)}>
          {t("registers.assignments.tabs.active")}
        </Link>
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">{t("registers.assignments.empty")}</p>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-muted/60">
              <tr>
                <th className={th}>{t("registers.assignments.columns.memoNo")}</th>
                <th className={th}>{t("registers.shared.asset")}</th>
                <th className={th}>{t("registers.assignments.columns.custodian")}</th>
                <th className={th}>{t("registers.assignments.columns.issued")}</th>
                <th className={th}>{t("registers.assignments.columns.due")}</th>
                <th className={th}>{t("registers.assignments.columns.returned")}</th>
                <th className={th}>{t("registers.assignments.columns.condition")}</th>
                <th className={th}>
                  <span className="sr-only">{t("common.actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const overdue = !a.returnedAt && a.dueAt !== null && a.dueAt < now;
                return (
                  <tr key={a.id} className="border-b last:border-0">
                    <td className={`${td} font-mono text-xs`}>{a.memoNo ?? "—"}</td>
                    <td className={td}>
                      <Link
                        href={`/assets/${a.asset.id}` as any}
                        className="font-mono text-xs font-medium text-primary hover:underline"
                      >
                        {a.asset.assetCode}
                      </Link>
                      <div className="max-w-[220px] truncate text-[11px] text-muted-foreground">
                        {locale === "mr" ? a.asset.nameMr : a.asset.name}
                      </div>
                    </td>
                    <td className={td}>
                      {a.employee
                        ? `${locale === "mr" ? a.employee.nameMr : a.employee.name} (${a.employee.designation})`
                        : t(`registers.shared.assigneeType.${a.assigneeType}`)}
                    </td>
                    <td className={td}>{formatDateIN(a.issuedAt)}</td>
                    <td className={td}>{formatDateIN(a.dueAt)}</td>
                    <td className={td}>
                      {a.returnedAt ? (
                        formatDateIN(a.returnedAt)
                      ) : overdue ? (
                        <span className="pill pill-LOST">{t("registers.shared.overdue")}</span>
                      ) : (
                        <span className="pill pill-ASSIGNED">{t("registers.shared.active")}</span>
                      )}
                    </td>
                    <td className={td}>
                      {t(`enums.condition.${a.issueCondition}`)}
                      {a.returnCondition ? ` → ${t(`enums.condition.${a.returnCondition}`)}` : ""}
                    </td>
                    <td className={`${td} whitespace-nowrap text-right`}>
                      {a.memoNo && (
                        <Link
                          href={`/assignments/${a.id}/memo` as any}
                          className="mr-3 text-xs font-medium text-primary hover:underline"
                        >
                          {t("movement.memoAction")}
                        </Link>
                      )}
                      {canReturn && !a.returnedAt && (
                        <Link
                          href={`/assignments/${a.id}/return` as any}
                          className="text-xs font-medium text-accent hover:underline"
                        >
                          {t("movement.returnAction")}
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <RegisterPager
        page={page}
        total={total}
        pageSize={PAGE_SIZE}
        basePath="/assignments"
        params={{ active: activeOnly ? "1" : undefined }}
      />
    </div>
  );
}
