import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/tenant";
import { ImportClient } from "@/components/assets/import-client";

export default async function ImportPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("asset.import")) redirect(`/${locale}/assets`);
  const t = await getTranslations("assets.import");

  return (
    <div className="mx-auto max-w-4xl py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("title")}</h1>
      <ImportClient />
    </div>
  );
}
