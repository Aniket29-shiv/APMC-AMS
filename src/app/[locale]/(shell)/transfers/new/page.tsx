import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { TransferForm } from "@/components/movement/transfer-form";
import type { AssetOption } from "@/components/movement/asset-combobox";

export const dynamic = "force-dynamic";

export default async function NewTransferPage({
  params: { locale },
  searchParams,
}: {
  params: { locale: string };
  searchParams: { assetId?: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("transfer.create")) redirect(`/${locale}/transfers`);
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

  return (
    <div className="mx-auto max-w-2xl py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("transferNew")}</h1>
      <TransferForm initialAsset={initialAsset} />
    </div>
  );
}
