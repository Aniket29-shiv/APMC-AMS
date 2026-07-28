import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/tenant";
import { MENU_FIRST_ROLES } from "@/lib/auth/rbac";

export default async function RootPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const user = await getSessionUser();
  if (!user) redirect(`/${locale}/login`);
  // APMC operating roles land on the module launcher; officers land on the dashboard (§5.11)
  if (MENU_FIRST_ROLES.includes(user.roleCode)) redirect(`/${locale}/menu`);
  redirect(`/${locale}/dashboard`);
}
