import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/tenant";
import { getWorkDate } from "@/lib/period";
import { WorkDateForm } from "@/components/period/work-date-form";

export const dynamic = "force-dynamic";

export default async function WorkDatePage() {
  const user = (await getSessionUser())!;
  const t = await getTranslations("period");
  const workDate = await getWorkDate(user.id);

  return (
    <div className="mx-auto max-w-lg py-6">
      <h1 className="mb-1 text-lg font-semibold">{t("workDateTitle")}</h1>
      <p className="mb-4 text-sm text-muted-foreground">{t("workDateHelp")}</p>
      <div className="rounded-md border bg-card p-4">
        <WorkDateForm current={workDate.toISOString()} />
      </div>
    </div>
  );
}
