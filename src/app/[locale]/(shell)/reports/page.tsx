import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/tenant";
import { Link } from "@/i18n/routing";
import { TILES } from "@/lib/navigation";

export const dynamic = "force-dynamic";

const BUILT = new Set([
  "assetRegisterReport", "far", "idleAssets", "maintenanceCost", "pmCompliance",
  "warrantyExpiry", "auditRecon", "breakdownMtbf", "scrapRevenue",
  "procurementAvoidance", "vendorScorecard", "benefitRealisation",
]);

export default async function ReportsIndexPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("report.view")) redirect(`/${locale}/menu`);
  const t = await getTranslations();

  const reportTiles = TILES.filter((tile) => tile.tab === "reports");

  return (
    <div className="py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("reportsExtra.indexTitle")}</h1>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {reportTiles.map((tile) => {
          const Icon = tile.icon;
          const built = BUILT.has(tile.id);
          return (
            <Link
              key={tile.id}
              href={tile.href as any}
              className="flex h-[84px] flex-col items-start justify-between rounded-md border bg-card p-3 transition-colors hover:border-primary hover:bg-primary/5"
            >
              <Icon className="h-5 w-5 text-primary" aria-hidden />
              <div>
                <div className="text-[13px] font-medium leading-tight">
                  {t(`menu.tiles.${tile.id}`)}
                </div>
                {!built && (
                  <div className="text-[10px] text-muted-foreground">
                    {t("reportsExtra.plannedPhase", { phase: "Phase 6" })}
                  </div>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
