import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { getAssetFormOptions } from "@/lib/form-options";
import { AssetForm } from "@/components/assets/asset-form";

export const dynamic = "force-dynamic";

export default async function NewAssetPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("asset.create")) redirect(`/${locale}/assets`);
  const t = await getTranslations("assets.form");
  const orgIds = await getVisibleOrgIds(user);
  const options = await getAssetFormOptions(orgIds);

  const defaultOrgId =
    user.orgType === "APMC"
      ? user.organisationId
      : options.organisations.length === 1
        ? options.organisations[0].id
        : undefined;

  return (
    <div className="mx-auto max-w-5xl py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("createTitle")}</h1>
      <AssetForm {...options} defaultOrgId={defaultOrgId} />
    </div>
  );
}
