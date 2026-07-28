import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { YearLockClient } from "@/components/period/year-lock-client";

export const dynamic = "force-dynamic";

export default async function YearLockPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("fy.lock")) redirect(`/${locale}/menu`);
  const t = await getTranslations("period");
  const years = await db.financialYear.findMany({ orderBy: { startDate: "desc" } });

  return (
    <div className="mx-auto max-w-3xl py-6">
      <h1 className="mb-4 text-lg font-semibold">{t("yearLock")}</h1>
      <YearLockClient
        years={years.map((y) => ({
          code: y.code,
          startDate: y.startDate.toISOString(),
          endDate: y.endDate.toISOString(),
          isActive: y.isActive,
          isLocked: y.isLocked,
          lockedAt: y.lockedAt?.toISOString() ?? null,
          dateLockBefore: y.dateLockBefore?.toISOString() ?? null,
        }))}
        canUnlock={user.roleCode === "SUPER_ADMIN"}
      />
    </div>
  );
}
