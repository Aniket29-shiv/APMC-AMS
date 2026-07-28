import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN } from "@/lib/format";
import { ReturnForm } from "@/components/movement/return-form";

export const dynamic = "force-dynamic";

export default async function ReturnPage({
  params,
}: {
  params: { locale: string; id: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("assignment.return")) redirect(`/${params.locale}/assignments`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const assignment = await db.assignment.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      returnedAt: null,
      ...(orgIds ? { asset: { organisationId: { in: orgIds } } } : {}),
    },
    include: {
      asset: { select: { assetCode: true, name: true, nameMr: true } },
      employee: { select: { name: true, nameMr: true, designation: true } },
    },
  });
  if (!assignment) notFound();

  return (
    <div className="mx-auto max-w-lg py-4">
      <h1 className="mb-4 text-lg font-semibold">{t("movement.returnTitle")}</h1>
      <div className="mb-4 rounded-md border bg-card p-4 text-sm">
        <div className="font-mono text-xs text-primary">{assignment.asset.assetCode}</div>
        <div className="font-medium">
          {locale === "mr" ? assignment.asset.nameMr : assignment.asset.name}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          {assignment.memoNo} · {formatDateIN(assignment.issuedAt)}
          {assignment.employee &&
            ` · ${locale === "mr" ? assignment.employee.nameMr : assignment.employee.name} (${assignment.employee.designation})`}
        </div>
      </div>
      <div className="rounded-md border bg-card p-4">
        <ReturnForm assignmentId={assignment.id} defaultCondition={assignment.issueCondition} />
      </div>
    </div>
  );
}
