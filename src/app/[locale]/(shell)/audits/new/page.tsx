import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { NewCycleForm } from "@/components/audit/new-cycle-form";

export const dynamic = "force-dynamic";

export default async function NewAuditPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("audit.execute")) redirect(`/${locale}/audits`);
  const t = await getTranslations("verification");
  const orgIds = await getVisibleOrgIds(user);

  const [orgs, rootCategories] = await Promise.all([
    db.organisation.findMany({
      where: { deletedAt: null, type: "APMC", ...(orgIds ? { id: { in: orgIds } } : {}) },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nameMr: true },
    }),
    db.assetCategory.findMany({
      where: { deletedAt: null, parentId: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nameMr: true },
    }),
  ]);

  return (
    <div className="mx-auto max-w-2xl py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("newCycle")}</h1>
      <NewCycleForm
        organisations={orgs.map((o) => ({ id: o.id, label: o.name, labelMr: o.nameMr }))}
        categories={rootCategories.map((c) => ({ id: c.id, label: c.name, labelMr: c.nameMr }))}
      />
    </div>
  );
}
