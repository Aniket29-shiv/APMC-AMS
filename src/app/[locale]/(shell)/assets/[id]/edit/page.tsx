import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { getAssetFormOptions } from "@/lib/form-options";
import { AssetForm } from "@/components/assets/asset-form";

export const dynamic = "force-dynamic";

const d = (v: Date | null) => (v ? v.toISOString().slice(0, 10) : undefined);
const n = (v: unknown) => (v === null || v === undefined ? undefined : Number(v));

export default async function EditAssetPage({
  params,
}: {
  params: { id: string; locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("asset.update")) redirect(`/${params.locale}/assets`);
  const t = await getTranslations("assets.form");
  const orgIds = await getVisibleOrgIds(user);

  const asset = await db.asset.findFirst({
    where: { id: params.id, deletedAt: null, ...(orgIds ? { organisationId: { in: orgIds } } : {}) },
  });
  if (!asset) notFound();

  const options = await getAssetFormOptions(orgIds);

  const initial = {
    name: asset.name,
    nameMr: asset.nameMr,
    categoryId: asset.categoryId,
    organisationId: asset.organisationId,
    locationId: asset.locationId ?? undefined,
    departmentId: asset.departmentId ?? undefined,
    status: asset.status as any,
    condition: asset.condition,
    criticality: asset.criticality,
    serialNo: asset.serialNo ?? undefined,
    model: asset.model ?? undefined,
    manufacturer: asset.manufacturer ?? undefined,
    purchaseDate: d(asset.purchaseDate) as any,
    purchaseOrderNo: asset.purchaseOrderNo ?? undefined,
    invoiceNo: asset.invoiceNo ?? undefined,
    purchaseCost: n(asset.purchaseCost),
    gstAmount: n(asset.gstAmount),
    capitalisedValue: n(asset.capitalisedValue),
    vendorId: asset.vendorId ?? undefined,
    fundingSource: asset.fundingSource,
    warrantyStart: d(asset.warrantyStart) as any,
    warrantyEnd: d(asset.warrantyEnd) as any,
    amcStart: d(asset.amcStart) as any,
    amcEnd: d(asset.amcEnd) as any,
    usefulLifeYears: asset.usefulLifeYears ?? undefined,
    salvageValue: n(asset.salvageValue),
    depreciationMethod: asset.depreciationMethod,
    insurancePolicyNo: asset.insurancePolicyNo ?? undefined,
    insuranceExpiry: d(asset.insuranceExpiry) as any,
  };

  return (
    <div className="mx-auto max-w-5xl py-4">
      <h1 className="mb-1 text-lg font-semibold">{t("editTitle")}</h1>
      <p className="mb-4 font-mono text-xs text-primary">{asset.assetCode}</p>
      <AssetForm {...options} initial={initial} assetId={asset.id} />
    </div>
  );
}
