import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatINR, formatINRCompact, formatNumberIN } from "@/lib/format";

export const dynamic = "force-dynamic";

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const td = "px-3 py-1.5 text-sm";

const STATUS_PILL: Record<string, string> = {
  CONVERTED_TO_TRANSFER: "pill-IN_USE",
  AVAILABILITY_CHECKED: "pill-UNDER_MAINTENANCE",
  JUSTIFIED: "pill-ASSIGNED",
};

// Procurement avoidance — §5.9 report 11
export default async function ProcurementAvoidanceReport({
  params: { locale: localeParam },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${localeParam}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const [intents, orgs] = await Promise.all([
    db.procurementIntent.findMany({
      where: {
        deletedAt: null,
        ...(orgIds ? { organisationId: { in: orgIds } } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        intentNo: true,
        organisationId: true,
        requestedItem: true,
        quantity: true,
        estimatedUnitCost: true,
        status: true,
        suppressedPurchaseValue: true,
        outcomeNote: true,
      },
    }),
    db.organisation.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, nameMr: true },
    }),
  ]);
  const orgById = new Map(orgs.map((o) => [o.id, o]));

  let totalSuppressed = 0;
  let avoidedCount = 0;
  for (const i of intents) {
    const v = Number(i.suppressedPurchaseValue ?? 0);
    totalSuppressed += v;
    if (v > 0) avoidedCount += 1;
  }

  return (
    <div className="space-y-3 py-4">
      <h1 className="text-lg font-semibold">{t("menu.tiles.procurementAvoidance")}</h1>

      <div className="flex flex-wrap gap-3">
        <div className="min-w-[220px] rounded-md border bg-card px-4 py-3">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {t("reportPages.avoidedTotal")}
          </div>
          <div className="text-3xl font-bold tabular-nums text-accent">
            {formatINRCompact(totalSuppressed)}
          </div>
        </div>
        <div className="min-w-[180px] rounded-md border bg-card px-4 py-3">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {t("reportPages.avoidedPurchases")}
          </div>
          <div className="text-xl font-semibold tabular-nums">{formatNumberIN(avoidedCount)}</div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full">
          <thead className="border-b bg-muted/60">
            <tr>
              <th className={th}>{t("reportPages.intentNo")}</th>
              <th className={th}>{t("assets.columns.apmc")}</th>
              <th className={th}>{t("reportPages.requestedItem")}</th>
              <th className={th}>{t("reportPages.qty")}</th>
              <th className={th}>{t("reportPages.estUnitCost")}</th>
              <th className={th}>{t("assets.columns.status")}</th>
              <th className={th}>{t("reportPages.suppressedValue")}</th>
              <th className={th}>{t("reportPages.outcome")}</th>
            </tr>
          </thead>
          <tbody>
            {intents.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-center text-sm text-muted-foreground">
                  {t("common.noResults")}
                </td>
              </tr>
            )}
            {intents.map((i) => {
              const org = orgById.get(i.organisationId);
              const suppressed = i.suppressedPurchaseValue !== null ? Number(i.suppressedPurchaseValue) : null;
              return (
                <tr key={i.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className={`${td} font-mono text-xs`}>{i.intentNo}</td>
                  <td className={td}>{org ? (locale === "mr" ? org.nameMr : org.name) : "—"}</td>
                  <td className={`${td} max-w-[240px] truncate`} title={i.requestedItem}>
                    {i.requestedItem}
                  </td>
                  <td className={`${td} tabular-nums`}>{formatNumberIN(i.quantity)}</td>
                  <td className={`${td} tabular-nums`}>
                    {formatINR(i.estimatedUnitCost !== null ? Number(i.estimatedUnitCost) : null)}
                  </td>
                  <td className={td}>
                    <span className={`pill ${STATUS_PILL[i.status] ?? "pill-IN_STORE"}`}>
                      {t(`reportPages.procStatus.${i.status}`)}
                    </span>
                  </td>
                  <td className={`${td} tabular-nums font-medium ${suppressed ? "text-accent" : ""}`}>
                    {formatINR(suppressed)}
                  </td>
                  <td className={`${td} max-w-[260px] truncate`} title={i.outcomeNote ?? undefined}>
                    {i.outcomeNote ?? "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
