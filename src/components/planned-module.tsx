import { getTranslations } from "next-intl/server";
import { Construction } from "lucide-react";

/** Honest placeholder for modules scheduled in later phases (§15: nothing faked). */
export async function PlannedModule({ phase }: { phase: string }) {
  const t = await getTranslations("reportsExtra");
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
        <Construction className="h-7 w-7 text-muted-foreground" aria-hidden />
      </div>
      <h1 className="text-lg font-semibold">{t("plannedTitle")}</h1>
      <p className="max-w-md text-sm text-muted-foreground">{t("plannedBody")}</p>
      <span className="pill pill-UNDER_MAINTENANCE">{t("plannedPhase", { phase })}</span>
    </div>
  );
}
