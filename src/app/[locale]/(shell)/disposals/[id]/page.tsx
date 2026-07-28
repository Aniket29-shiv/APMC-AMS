import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN, formatINR } from "@/lib/format";
import { DisposalStepActions, RealisationForm } from "@/components/disposal/disposal-actions";
import { Link } from "@/i18n/routing";
import { Check, X, Clock } from "lucide-react";

export const dynamic = "force-dynamic";

const STATUS_PILL: Record<string, string> = {
  DRAFT: "pill-IN_STORE",
  PENDING_APPROVAL: "pill-UNDER_MAINTENANCE",
  APPROVED: "pill-ASSIGNED",
  COMPLETED: "pill-IN_USE",
  REJECTED: "pill-LOST",
};

const KNOWN_ROLES = ["ASSET_MANAGER", "APMC_SECRETARY", "DIVISION_OFFICER", "STATE_OFFICER"];

export default async function DisposalDetailPage({
  params,
}: {
  params: { locale: string; id: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("disposal.view")) redirect(`/${params.locale}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const request = await db.disposalRequest.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    include: {
      items: {
        include: {
          asset: { select: { id: true, assetCode: true, name: true, nameMr: true, status: true } },
        },
      },
      approvals: { orderBy: { stepNo: "asc" } },
      realisation: true,
    },
  });
  if (!request) notFound();

  const org = await db.organisation.findUnique({
    where: { id: request.organisationId },
    select: { name: true, nameMr: true },
  });

  const currentStep = request.approvals.find((a) => a.action === "PENDING");
  const canActNow =
    request.status === "PENDING_APPROVAL" &&
    !!currentStep &&
    user.permissions.includes(`disposal.approve.l${currentStep.stepNo}`);
  const canRealise =
    request.status === "APPROVED" &&
    !request.realisation &&
    user.permissions.includes("disposal.create");

  const totalBook = request.items.reduce((s, i) => s + Number(i.bookValueAtProposal ?? 0), 0);
  const roleLabel = (role: string) =>
    KNOWN_ROLES.includes(role) ? t(`disposal.roleStep.${role}`) : role;

  return (
    <div className="mx-auto max-w-3xl space-y-4 py-4">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          <span className="font-mono text-primary">{request.requestNo}</span>
          <span className={`pill ${STATUS_PILL[request.status]}`}>
            {t(`registers.disposals.status.${request.status}`)}
          </span>
        </h1>
        <p className="text-sm text-muted-foreground">
          {org ? (locale === "mr" ? org.nameMr : org.name) : "—"} ·{" "}
          {t(`disposal.reasons.${request.reason}`)} · {t(`disposal.methods.${request.method}`)}
        </p>
      </div>

      {/* Items */}
      <div className="rounded-md border bg-card">
        <div className="flex items-center justify-between border-b px-4 py-2 text-sm">
          <span className="font-semibold">{t("disposal.items")} ({request.items.length})</span>
          <span className="text-muted-foreground">
            {t("disposal.totalBookValue")}:{" "}
            <strong className="tabular-nums text-foreground">{formatINR(totalBook)}</strong>
            {request.reservePrice && (
              <>
                {" · "}{t("disposal.reservePrice")}:{" "}
                <strong className="tabular-nums text-foreground">{formatINR(Number(request.reservePrice))}</strong>
              </>
            )}
          </span>
        </div>
        <ul className="divide-y">
          {request.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between px-4 py-2 text-sm">
              <span className="min-w-0 truncate">
                <Link href={`/assets/${item.asset.id}` as any} className="font-mono text-xs text-primary hover:underline">
                  {item.asset.assetCode}
                </Link>{" "}
                — {locale === "mr" ? item.asset.nameMr : item.asset.name}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {formatINR(item.bookValueAtProposal ? Number(item.bookValueAtProposal) : null)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Approval chain */}
      <div className="rounded-md border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">{t("disposal.chain")}</h2>
        <ol className="space-y-2">
          {request.approvals.map((step) => (
            <li key={step.id} className="flex items-center gap-3 text-sm">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  step.action === "APPROVED"
                    ? "bg-success text-white"
                    : step.action === "REJECTED"
                      ? "bg-destructive text-white"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {step.action === "APPROVED" ? (
                  <Check className="h-3.5 w-3.5" />
                ) : step.action === "REJECTED" ? (
                  <X className="h-3.5 w-3.5" />
                ) : (
                  <Clock className="h-3.5 w-3.5" />
                )}
              </span>
              <span className="w-40 font-medium">
                {step.stepNo}. {roleLabel(step.approverRole)}
              </span>
              <span className="text-muted-foreground">
                {step.action === "PENDING"
                  ? request.status === "PENDING_APPROVAL"
                    ? t("disposal.pendingWith")
                    : "—"
                  : `${formatDateIN(step.actedAt)}${step.remark ? ` · ${step.remark}` : ""}`}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {canActNow && <DisposalStepActions requestId={request.id} />}

      {/* Realisation */}
      {request.realisation ? (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 p-4 text-sm">
          <h2 className="mb-2 font-semibold text-emerald-900">{t("disposal.realisation")}</h2>
          <div className="grid grid-cols-2 gap-2 text-emerald-900 sm:grid-cols-4">
            <div>
              <div className="text-xs opacity-70">{t("disposal.saleDate")}</div>
              {formatDateIN(request.realisation.saleDate)}
            </div>
            <div>
              <div className="text-xs opacity-70">{t("disposal.buyerName")}</div>
              {request.realisation.buyerName}
            </div>
            <div>
              <div className="text-xs opacity-70">{t("disposal.realisedAmount")}</div>
              <strong className="tabular-nums">{formatINR(Number(request.realisation.realisedAmount))}</strong>
            </div>
            <div>
              <div className="text-xs opacity-70">{t("disposal.receiptNo")}</div>
              {request.realisation.receiptNo ?? "—"}
            </div>
          </div>
        </div>
      ) : (
        canRealise && <RealisationForm requestId={request.id} />
      )}
    </div>
  );
}
