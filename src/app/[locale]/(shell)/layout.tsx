import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { getActiveFy, getWorkDate } from "@/lib/period";
import { AppShell } from "@/components/shell/app-shell";

export default async function ShellLayout({
  children,
  params: { locale },
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  const user = await getSessionUser();
  if (!user) redirect(`/${locale}/login`);

  const [fy, workDate, notificationCount] = await Promise.all([
    getActiveFy(),
    getWorkDate(user.id),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  return (
    <AppShell
      user={{
        name: user.name ?? user.username,
        nameMr: user.nameMr,
        roleName: user.roleName,
        roleCode: user.roleCode,
        permissions: user.permissions,
      }}
      orgName={user.organisationName}
      fyCode={fy.code}
      fyLocked={fy.isLocked}
      workDate={workDate.toISOString()}
      notificationCount={notificationCount}
    >
      {children}
    </AppShell>
  );
}
