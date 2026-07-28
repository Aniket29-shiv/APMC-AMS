import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { IssueForm } from "@/components/movement/issue-form";
import type { AssetOption } from "@/components/movement/asset-combobox";

export const dynamic = "force-dynamic";

export default async function NewAssignmentPage({
  params: { locale },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { assetId?: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("assignment.create")) redirect(`/${locale}/assignments`);
  const t = await getTranslations("movement");
  const orgIds = await getVisibleOrgIds(user);

  let initialAsset: AssetOption | null = null;
  if (searchParams.assetId) {
    const asset = await db.asset.findFirst({
      where: {
        id: searchParams.assetId,
        deletedAt: null,
        ...(orgIds ? { organisationId: { in: orgIds } } : {}),
      },
      select: { id: true, assetCode: true, name: true, nameMr: true, organisationId: true, status: true },
    });
    if (asset) {
      initialAsset = {
        id: asset.id,
        assetCode: asset.assetCode,
        name: asset.name,
        nameMr: asset.nameMr,
        orgId: asset.organisationId,
        status: asset.status,
      };
    }
  }

  const departments = await db.department.findMany({
    where: { deletedAt: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true, nameMr: true },
  });

  return (
    <div className="mx-auto max-w-3xl py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("issueTitle")}</h1>
      <IssueForm
        initialAsset={initialAsset}
        departments={departments.map((d) => ({ id: d.id, label: d.name, labelMr: d.nameMr }))}
      />
    </div>
  );
}
