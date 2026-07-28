import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN } from "@/lib/format";
import { Link } from "@/i18n/routing";
import { CheckCircle2, AlertTriangle, Undo2 } from "lucide-react";

export const dynamic = "force-dynamic";

// Handover clearance (§5.2): before an employee exits, all held assets must be returned.
export default async function HandoverPage({
  params: { locale: localeParam },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { employeeId?: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("assignment.return")) redirect(`/${localeParam}/assignments`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const employees = await db.employee.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    orderBy: { name: "asc" },
    take: 500,
    select: { id: true, name: true, nameMr: true, designation: true, empCode: true },
  });

  const selected = employees.find((e) => e.id === searchParams.employeeId);
  const held = selected
    ? await db.assignment.findMany({
        where: { employeeId: selected.id, returnedAt: null, deletedAt: null },
        orderBy: { issuedAt: "asc" },
        include: {
          asset: { select: { id: true, assetCode: true, name: true, nameMr: true } },
        },
      })
    : [];

  return (
    <div className="mx-auto max-w-3xl py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("movement.handover")}</h1>

      <form method="get" className="mb-4 flex items-end gap-2">
        <div className="w-full max-w-sm">
          <label htmlFor="employeeId" className="mb-0.5 block text-xs font-medium text-muted-foreground">
            {t("movement.handoverSelect")}
          </label>
          <select
            id="employeeId"
            name="employeeId"
            defaultValue={searchParams.employeeId ?? ""}
            className="h-8 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">{t("common.select")}…</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {(locale === "mr" ? e.nameMr : e.name) + ` (${e.designation}, ${e.empCode})`}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="h-8 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          {t("common.search")}
        </button>
      </form>

      {selected && (
        <>
          <div
            className={`mb-3 flex items-center gap-2 rounded-md border p-3 text-sm font-medium ${
              held.length === 0
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-amber-300 bg-amber-50 text-amber-900"
            }`}
          >
            {held.length === 0 ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                {t("movement.handoverClear")}
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4" aria-hidden />
                {t("movement.handoverPending", { count: held.length })}
              </>
            )}
          </div>

          {held.length > 0 && (
            <ul className="space-y-2">
              {held.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-4 rounded-md border bg-card p-3">
                  <div className="min-w-0">
                    <Link href={`/assets/${a.asset.id}` as any} className="font-mono text-xs text-primary hover:underline">
                      {a.asset.assetCode}
                    </Link>
                    <div className="truncate text-sm font-medium">
                      {locale === "mr" ? a.asset.nameMr : a.asset.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {a.memoNo} · {formatDateIN(a.issuedAt)}
                    </div>
                  </div>
                  <Link
                    href={`/assignments/${a.id}/return` as any}
                    className="flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-primary/5"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    {t("movement.returnAction")}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
