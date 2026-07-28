import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { MemoDoc } from "@/components/print/memo-doc";
import { PrintButton } from "@/components/print/print-button";
import { Link } from "@/i18n/routing";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function MemoPage({ params }: { params: { locale: string; id: string } }) {
  const user = (await getSessionUser())!;
  const orgIds = await getVisibleOrgIds(user);
  const t = await getTranslations();

  const assignment = await db.assignment.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      ...(orgIds ? { asset: { organisationId: { in: orgIds } } } : {}),
    },
    include: {
      asset: {
        include: {
          category: { select: { name: true, nameMr: true } },
          organisation: { select: { name: true, nameMr: true } },
        },
      },
      employee: { select: { name: true, nameMr: true, designation: true } },
    },
  });
  if (!assignment) notFound();

  return (
    <div className="py-4">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link
          href="/assignments"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {t("common.back")}
        </Link>
        <PrintButton />
      </div>
      <MemoDoc
        memo={{
          memoNo: assignment.memoNo,
          issuedAt: assignment.issuedAt,
          dueAt: assignment.dueAt,
          returnedAt: assignment.returnedAt,
          issueCondition: assignment.issueCondition,
          returnCondition: assignment.returnCondition,
          acknowledgement: assignment.acknowledgement,
          remarks: assignment.remarks,
          custodian: assignment.employee
            ? `${assignment.employee.name} / ${assignment.employee.nameMr}`
            : null,
          custodianDesignation: assignment.employee?.designation ?? null,
          assigneeTypeLabel: t(`registers.shared.assigneeType.${assignment.assigneeType}`),
          asset: {
            assetCode: assignment.asset.assetCode,
            name: assignment.asset.name,
            nameMr: assignment.asset.nameMr,
            serialNo: assignment.asset.serialNo,
            categoryName: assignment.asset.category.name,
            categoryNameMr: assignment.asset.category.nameMr,
          },
          apmcName: assignment.asset.organisation.name,
          apmcNameMr: assignment.asset.organisation.nameMr,
        }}
      />
    </div>
  );
}
