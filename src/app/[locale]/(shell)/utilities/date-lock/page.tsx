import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/tenant";
import { getActiveFy } from "@/lib/period";
import { DateLockForm } from "@/components/period/date-lock-form";

export const dynamic = "force-dynamic";

export default async function DateLockPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("fy.lock")) redirect(`/${locale}/menu`);
  const t = await getTranslations("period");
  const fy = await getActiveFy();

  return (
    <div className="mx-auto max-w-lg py-6">
      <h1 className="mb-1 text-lg font-semibold">{t("dateLock")}</h1>
      <p className="mb-4 text-sm text-muted-foreground">{t("dateLockHelp")}</p>
      <div className="rounded-md border bg-card p-4">
        <DateLockForm fyCode={fy.code} current={fy.dateLockBefore?.toISOString() ?? null} />
      </div>
    </div>
  );
}
