import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { DisposalForm } from "@/components/disposal/disposal-form";
import type { AssetOption } from "@/components/movement/asset-combobox";

export const dynamic = "force-dynamic";

export default async function NewDisposalPage({
  params: { locale },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { assetId?: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("disposal.create")) redirect(`/${locale}/disposals`);
  const t = await getTranslations("disposal");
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

  return (
    <div className="mx-auto max-w-2xl py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("newTitle")}</h1>
      <DisposalForm initialAsset={initialAsset} />
    </div>
  );
}
