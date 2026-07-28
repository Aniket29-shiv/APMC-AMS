import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN } from "@/lib/format";
import { availableActions } from "@/lib/transfer-flow";
import { TransferActions } from "@/components/movement/transfer-actions";
import { Link } from "@/i18n/routing";
import { Ticket, AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";

const STATUS_PILL: Record<string, string> = {
  REQUESTED: "pill-IN_STORE",
  APPROVED: "pill-ASSIGNED",
  IN_TRANSIT: "pill-IN_TRANSIT",
  RECEIVED: "pill-IN_USE",
  REJECTED: "pill-LOST",
};

export default async function TransferDetailPage({
  params,
}: {
  params: { locale: string; id: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("transfer.view")) redirect(`/${params.locale}/menu`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const transfer = await db.transfer.findFirst({
    where: { id: params.id, deletedAt: null },
    include: {
      asset: { select: { id: true, assetCode: true, name: true, nameMr: true } },
      gatePass: true,
    },
  });
  if (!transfer) notFound();
  // Visible if either side is in scope
  if (orgIds && !orgIds.includes(transfer.fromOrgId) && !orgIds.includes(transfer.toOrgId)) {
    notFound();
  }

  const orgs = await db.organisation.findMany({
    where: { id: { in: [transfer.fromOrgId, transfer.toOrgId] } },
    select: { id: true, name: true, nameMr: true },
  });
  const orgName = (id: string) => {
    const o = orgs.find((x) => x.id === id);
    return o ? (locale === "mr" ? o.nameMr : o.name) : "—";
  };

  const actions = availableActions({
    status: transfer.status,
    permissions: user.permissions,
    scopesFromOrg: orgIds === null || orgIds.includes(transfer.fromOrgId),
    scopesToOrg: orgIds === null || orgIds.includes(transfer.toOrgId),
  });

  const steps = [
    { label: t("registers.transfers.status.REQUESTED"), at: transfer.createdAt, done: true },
    {
      label: t("registers.transfers.status.APPROVED"),
      at: null,
      done: ["APPROVED", "IN_TRANSIT", "RECEIVED"].includes(transfer.status),
    },
    {
      label: t("registers.transfers.status.IN_TRANSIT"),
      at: transfer.dispatchedAt,
      done: ["IN_TRANSIT", "RECEIVED"].includes(transfer.status),
    },
    {
      label: t("registers.transfers.status.RECEIVED"),
      at: transfer.receivedAt,
      done: transfer.status === "RECEIVED",
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold">
            <span className="font-mono text-primary">{transfer.transferNo}</span>
            <span className={`pill ${STATUS_PILL[transfer.status]}`}>
              {t(`registers.transfers.status.${transfer.status}`)}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {orgName(transfer.fromOrgId)} → {orgName(transfer.toOrgId)}
          </p>
        </div>
        {transfer.gatePass && (
          <Link
            href={`/transfers/${transfer.id}/gate-pass` as any}
            className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
          >
            <Ticket className="h-4 w-4" />
            {t("movement.gatePass")}: {transfer.gatePass.gatePassNo}
          </Link>
        )}
      </div>

      {/* Asset */}
      <div className="rounded-md border bg-card p-4 text-sm">
        <Link href={`/assets/${transfer.asset.id}` as any} className="font-mono text-xs text-primary hover:underline">
          {transfer.asset.assetCode}
        </Link>
        <div className="font-medium">{locale === "mr" ? transfer.asset.nameMr : transfer.asset.name}</div>
        {transfer.reason && (
          <div className="mt-1 text-xs text-muted-foreground">
            {t("movement.reason")}: {transfer.reason}
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-6 text-xs text-muted-foreground">
          {transfer.dispatchCondition && (
            <span>
              {t("movement.dispatchCondition")}: <strong>{t(`enums.condition.${transfer.dispatchCondition}`)}</strong>
            </span>
          )}
          {transfer.receivedCondition && (
            <span>
              {t("movement.receivedCondition")}: <strong>{t(`enums.condition.${transfer.receivedCondition}`)}</strong>
            </span>
          )}
        </div>
        {transfer.discrepancyNote && (
          <div className="mt-2 flex items-start gap-2 rounded border border-warning/50 bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />
            {transfer.discrepancyNote}
          </div>
        )}
      </div>

      {/* Timeline */}
      <div className="rounded-md border bg-card p-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t("movement.timeline")}
        </h2>
        <ol className="flex items-center gap-0">
          {steps.map((step, i) => (
            <li key={step.label} className="flex flex-1 items-center">
              <div className="flex flex-col items-center text-center">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                    step.done ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {i + 1}
                </span>
                <span className="mt-1 max-w-[90px] text-[11px] leading-tight">{step.label}</span>
                {step.at && step.done && (
                  <span className="text-[10px] text-muted-foreground">{formatDateIN(step.at)}</span>
                )}
              </div>
              {i < steps.length - 1 && (
                <div className={`mx-1 h-0.5 flex-1 ${steps[i + 1].done ? "bg-primary" : "bg-muted"}`} />
              )}
            </li>
          ))}
        </ol>
        {transfer.status === "REJECTED" && (
          <p className="mt-3 text-sm font-medium text-destructive">
            {t("registers.transfers.status.REJECTED")}
          </p>
        )}
      </div>

      <TransferActions
        transferId={transfer.id}
        actions={actions}
        dispatchCondition={transfer.dispatchCondition}
        toOrgId={transfer.toOrgId}
      />
    </div>
  );
}
