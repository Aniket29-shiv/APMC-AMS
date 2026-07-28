import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { ScanClient } from "@/components/audit/scan-client";

export const dynamic = "force-dynamic";

export default async function AuditScanPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("audit.execute")) redirect(`/${locale}/audits`);
  const t = await getTranslations("verification");
  const orgIds = await getVisibleOrgIds(user);

  const cycles = await db.auditCycle.findMany({
    where: {
      deletedAt: null,
      status: "IN_PROGRESS",
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    orderBy: { startDate: "desc" },
    include: { organisation: { select: { id: true, name: true, nameMr: true } } },
  });

  return (
    <div className="py-4">
      <h1 className="mb-4 text-center text-lg font-semibold">{t("scanTitle")}</h1>
      <ScanClient
        cycles={cycles.map((c) => ({
          id: c.id,
          name: c.name,
          orgId: c.organisation.id,
          orgName: c.organisation.name,
          orgNameMr: c.organisation.nameMr,
        }))}
      />
    </div>
  );
}
