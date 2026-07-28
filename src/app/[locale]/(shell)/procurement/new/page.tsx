import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { getAssetFormOptions } from "@/lib/form-options";
import { GuardForm } from "@/components/procurement/guard-form";

export const dynamic = "force-dynamic";

export default async function NewProcurementPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("procurement.create")) redirect(`/${locale}/procurement`);
  const t = await getTranslations("guard");
  const orgIds = await getVisibleOrgIds(user);
  const { categories } = await getAssetFormOptions(orgIds);

  return (
    <div className="mx-auto max-w-3xl py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("title")}</h1>
      <GuardForm categories={categories} />
    </div>
  );
}
