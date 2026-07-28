import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN } from "@/lib/format";
import { Link } from "@/i18n/routing";
import { Package } from "lucide-react";

export const dynamic = "force-dynamic";

// Custodian self-service: "assets in my custody" (§5.2)
export default async function MyAssetsPage() {
  const user = (await getSessionUser())!;
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);

  const dbUser = await db.user.findUnique({
    where: { id: user.id },
    select: { employeeId: true },
  });

  const assignments = dbUser?.employeeId
    ? await db.assignment.findMany({
        where: { employeeId: dbUser.employeeId, returnedAt: null, deletedAt: null },
        orderBy: { issuedAt: "desc" },
        include: {
          asset: {
            select: {
              id: true,
              assetCode: true,
              name: true,
              nameMr: true,
              condition: true,
              location: { select: { name: true, nameMr: true } },
            },
          },
        },
      })
    : [];

  const now = new Date();

  return (
    <div className="mx-auto max-w-3xl py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("movement.myAssets")}</h1>
      {assignments.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-md border bg-card py-14 text-center">
          <Package className="h-8 w-8 text-muted-foreground/50" aria-hidden />
          <p className="text-sm text-muted-foreground">{t("movement.myAssetsEmpty")}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {assignments.map((a) => {
            const overdue = a.dueAt && a.dueAt < now;
            return (
              <li key={a.id} className="flex items-center justify-between gap-4 rounded-md border bg-card p-3">
                <div className="min-w-0">
                  <Link
                    href={`/assets/${a.asset.id}` as any}
                    className="font-mono text-xs text-primary hover:underline"
                  >
                    {a.asset.assetCode}
                  </Link>
                  <div className="truncate text-sm font-medium">
                    {locale === "mr" ? a.asset.nameMr : a.asset.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {a.memoNo} · {formatDateIN(a.issuedAt)}
                    {a.asset.location &&
                      ` · ${locale === "mr" ? a.asset.location.nameMr : a.asset.location.name}`}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`pill pill-condition-${a.asset.condition}`}>
                    {t(`enums.condition.${a.asset.condition}`)}
                  </span>
                  {a.dueAt && (
                    <span className={`text-xs ${overdue ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                      {overdue ? t("registers.shared.overdue") : t("movement.dueAt")}: {formatDateIN(a.dueAt)}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
