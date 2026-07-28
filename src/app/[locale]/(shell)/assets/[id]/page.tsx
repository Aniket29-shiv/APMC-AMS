import { notFound } from "next/navigation";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { qrDataUrl } from "@/lib/qr";
import { computeSchedule } from "@/lib/depreciation";
import { formatDateIN, formatDateTimeIN, formatINR, daysBetween } from "@/lib/format";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { StatusPill, ConditionPill } from "@/components/assets/status-pill";
import { Link } from "@/i18n/routing";
import { Pencil, QrCode, UserCheck, ArrowLeftRight } from "lucide-react";

export const dynamic = "force-dynamic";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-sm">{value ?? "—"}</div>
    </div>
  );
}

export default async function AssetDetailPage({
  params,
}: {
  params: { id: string; locale: string };
}) {
  const user = (await getSessionUser())!;
  const orgIds = await getVisibleOrgIds(user);
  const t = await getTranslations();
  const locale = await getLocale();

  const asset = await db.asset.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    include: {
      category: { include: { parent: true } },
      organisation: true,
      location: true,
      department: true,
      vendor: true,
      attachments: { where: { deletedAt: null } },
      statusHistory: { orderBy: { createdAt: "desc" }, take: 50 },
      assignments: {
        orderBy: { issuedAt: "desc" },
        take: 30,
        include: { employee: true },
      },
      workOrders: { orderBy: { reportedAt: "desc" }, take: 30, include: { vendor: true } },
      depreciationEntries: { orderBy: { periodMonth: "asc" } },
      components: true,
      parentAsset: true,
    },
  });
  if (!asset) notFound();

  const [auditTrail, qr] = await Promise.all([
    db.auditLog.findMany({
      where: { entityType: "Asset", entityId: asset.id },
      orderBy: { timestamp: "desc" },
      take: 50,
    }),
    qrDataUrl(asset.qrPayload ?? `${process.env.NEXT_PUBLIC_APP_URL}/a/${asset.shortId}`, 160),
  ]);

  const activeAssignment = asset.assignments.find((a) => !a.returnedAt);
  const custodian = activeAssignment?.employee;
  const name = locale === "mr" ? asset.nameMr : asset.name;
  const altName = locale === "mr" ? asset.name : asset.nameMr;

  const warrantyDays = asset.warrantyEnd ? daysBetween(new Date(), asset.warrantyEnd) : null;

  const maintenanceTotal = asset.workOrders.reduce((s, wo) => s + Number(wo.totalCost ?? 0), 0);
  const bookValue = Number(asset.currentBookValue ?? 0);
  const repairFlag = bookValue > 0 && maintenanceTotal > 0.6 * bookValue;

  const schedule =
    asset.purchaseCost && asset.usefulLifeYears
      ? computeSchedule({
          cost: Number(asset.capitalisedValue ?? asset.purchaseCost),
          salvage: Number(asset.salvageValue ?? 0),
          method: asset.depreciationMethod,
          usefulLifeYears: asset.usefulLifeYears,
          purchaseDate: asset.purchaseDate ?? asset.createdAt,
        })
      : [];

  const td = "px-3 py-1.5 text-sm";
  const th = "px-3 py-1.5 text-left text-xs font-medium text-muted-foreground";

  return (
    <div className="space-y-4 py-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-md border bg-card p-4">
        <div className="flex items-start gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground">
            {asset.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={asset.photoUrl} alt={name} className="h-full w-full object-cover" />
            ) : (
              <QrCode className="h-8 w-8 opacity-30" aria-hidden />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold">{name}</h1>
              <StatusPill status={asset.status} />
              <ConditionPill condition={asset.condition} />
              {repairFlag && (
                <span className="pill bg-red-50 text-red-800 ring-1 ring-red-300">
                  {t("dashboard.needsAttention.repairFlag")}
                </span>
              )}
            </div>
            <div className="text-sm text-muted-foreground">{altName}</div>
            <div className="mt-1 font-mono text-xs text-primary">{asset.assetCode}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {(locale === "mr" ? asset.category.nameMr : asset.category.name) +
                " · " +
                (locale === "mr" ? asset.organisation.nameMr : asset.organisation.name)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR ${asset.assetCode}`} className="h-20 w-20 rounded border" />
          <div className="flex flex-col gap-1.5">
            {user.permissions.includes("assignment.create") &&
              !activeAssignment &&
              ["IN_STORE", "IDLE", "IN_USE"].includes(asset.status) && (
                <Button asChild size="sm" className="bg-accent hover:bg-accent/90">
                  <Link href={`/assignments/new?assetId=${asset.id}` as any}>
                    <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                    {t("assets.detail.actions.assign")}
                  </Link>
                </Button>
              )}
            {user.permissions.includes("transfer.create") &&
              !["IN_TRANSIT", "DISPOSED", "WRITTEN_OFF", "LOST"].includes(asset.status) && (
                <Button asChild size="sm" variant="outline">
                  <Link href={`/transfers/new?assetId=${asset.id}` as any}>
                    <ArrowLeftRight className="mr-1.5 h-3.5 w-3.5" />
                    {t("assets.detail.actions.transfer")}
                  </Link>
                </Button>
              )}
            {user.permissions.includes("asset.update") && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/assets/${asset.id}/edit` as any}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" />
                  {t("common.edit")}
                </Link>
              </Button>
            )}
            <Button asChild size="sm" variant="outline">
              <Link href={`/assets/labels?ids=${asset.id}` as any}>
                <QrCode className="mr-1.5 h-3.5 w-3.5" />
                {t("assets.detail.actions.printLabel")}
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        {/* Tabs */}
        <Tabs defaultValue="overview" className="min-w-0">
          <TabsList className="h-9 w-full justify-start overflow-x-auto">
            <TabsTrigger value="overview">{t("assets.detail.tabs.overview")}</TabsTrigger>
            <TabsTrigger value="assignments">{t("assets.detail.tabs.assignments")}</TabsTrigger>
            <TabsTrigger value="maintenance">{t("assets.detail.tabs.maintenance")}</TabsTrigger>
            <TabsTrigger value="documents">{t("assets.detail.tabs.documents")}</TabsTrigger>
            <TabsTrigger value="depreciation">{t("assets.detail.tabs.depreciation")}</TabsTrigger>
            <TabsTrigger value="audit">{t("assets.detail.tabs.auditTrail")}</TabsTrigger>
            {(asset.components.length > 0 || asset.parentAsset) && (
              <TabsTrigger value="linked">{t("assets.detail.tabs.linked")}</TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="overview" className="rounded-md border bg-card p-4">
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              <Field label={t("assets.form.fields.serialNo")} value={asset.serialNo} />
              <Field label={t("assets.form.fields.model")} value={asset.model} />
              <Field label={t("assets.form.fields.manufacturer")} value={asset.manufacturer} />
              <Field label={t("assets.form.fields.purchaseDate")} value={formatDateIN(asset.purchaseDate)} />
              <Field label={t("assets.form.fields.purchaseOrderNo")} value={asset.purchaseOrderNo} />
              <Field label={t("assets.form.fields.invoiceNo")} value={asset.invoiceNo} />
              <Field label={t("assets.form.fields.purchaseCost")} value={formatINR(asset.purchaseCost ? Number(asset.purchaseCost) : null)} />
              <Field label={t("assets.form.fields.gstAmount")} value={formatINR(asset.gstAmount ? Number(asset.gstAmount) : null)} />
              <Field label={t("assets.form.fields.capitalisedValue")} value={formatINR(asset.capitalisedValue ? Number(asset.capitalisedValue) : null)} />
              <Field label={t("assets.form.fields.fundingSource")} value={t(`enums.fundingSource.${asset.fundingSource}`)} />
              <Field label={t("assets.form.fields.usefulLifeYears")} value={asset.usefulLifeYears} />
              <Field label={t("assets.form.fields.depreciationMethod")} value={t(`enums.depreciationMethod.${asset.depreciationMethod}`)} />
              <Field label={t("assets.form.fields.warrantyEnd")} value={formatDateIN(asset.warrantyEnd)} />
              <Field label={t("assets.form.fields.amcEnd")} value={formatDateIN(asset.amcEnd)} />
              <Field label={t("assets.form.fields.insurancePolicyNo")} value={asset.insurancePolicyNo} />
              <Field
                label={t("assets.columns.location")}
                value={locale === "mr" ? asset.location?.nameMr : asset.location?.name}
              />
              <Field
                label={t("assets.columns.department")}
                value={locale === "mr" ? asset.department?.nameMr : asset.department?.name}
              />
              <Field label={t("assets.columns.lastMovement")} value={formatDateIN(asset.lastMovementAt)} />
            </div>
          </TabsContent>

          <TabsContent value="assignments" className="overflow-x-auto rounded-md border bg-card">
            {asset.assignments.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">{t("assets.detail.noHistory")}</p>
            ) : (
              <table className="w-full">
                <thead className="border-b bg-muted/60">
                  <tr>
                    <th className={th}>{t("assets.columns.custodian")}</th>
                    <th className={th}>Issued</th>
                    <th className={th}>Due</th>
                    <th className={th}>Returned</th>
                    <th className={th}>{t("assets.columns.condition")}</th>
                  </tr>
                </thead>
                <tbody>
                  {asset.assignments.map((a) => (
                    <tr key={a.id} className="border-b last:border-0">
                      <td className={td}>
                        {a.employee
                          ? (locale === "mr" ? a.employee.nameMr : a.employee.name) +
                            ` (${a.employee.designation})`
                          : a.assigneeType}
                      </td>
                      <td className={td}>{formatDateIN(a.issuedAt)}</td>
                      <td className={td}>{formatDateIN(a.dueAt)}</td>
                      <td className={td}>
                        {a.returnedAt ? formatDateIN(a.returnedAt) : (
                          <span className="pill pill-ASSIGNED">Active</span>
                        )}
                      </td>
                      <td className={td}>
                        {a.returnCondition ? <ConditionPill condition={a.returnCondition} /> : <ConditionPill condition={a.issueCondition} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </TabsContent>

          <TabsContent value="maintenance" className="space-y-3">
            <div className="flex flex-wrap gap-6 rounded-md border bg-card p-4 text-sm">
              <Field label={t("menu.tiles.maintenanceCost")} value={formatINR(maintenanceTotal)} />
              <Field label={t("assets.detail.rail.bookValue")} value={formatINR(bookValue)} />
              <Field
                label={t("assets.detail.rail.purchaseCost")}
                value={formatINR(asset.purchaseCost ? Number(asset.purchaseCost) : null)}
              />
            </div>
            <div className="overflow-x-auto rounded-md border bg-card">
              {asset.workOrders.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">{t("assets.detail.noHistory")}</p>
              ) : (
                <table className="w-full">
                  <thead className="border-b bg-muted/60">
                    <tr>
                      <th className={th}>WO</th>
                      <th className={th}>Type</th>
                      <th className={th}>Status</th>
                      <th className={th}>Reported</th>
                      <th className={th}>Completed</th>
                      <th className={th}>Cost</th>
                      <th className={th}>Vendor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {asset.workOrders.map((wo) => (
                      <tr key={wo.id} className="border-b last:border-0">
                        <td className={`${td} font-mono text-xs`}>{wo.woNumber}</td>
                        <td className={td}>{wo.type}</td>
                        <td className={td}>{wo.status}</td>
                        <td className={td}>{formatDateIN(wo.reportedAt)}</td>
                        <td className={td}>{formatDateIN(wo.completedAt)}</td>
                        <td className={`${td} tabular-nums`}>{formatINR(wo.totalCost ? Number(wo.totalCost) : null)}</td>
                        <td className={td}>{wo.vendor?.name ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </TabsContent>

          <TabsContent value="documents" className="rounded-md border bg-card p-4">
            {asset.attachments.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("assets.detail.noHistory")}</p>
            ) : (
              <ul className="space-y-2">
                {asset.attachments.map((att) => (
                  <li key={att.id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
                    <span>
                      <span className="pill pill-IN_STORE mr-2">{att.type}</span>
                      {att.fileName}
                    </span>
                    <a href={att.fileUrl} className="text-primary hover:underline" target="_blank">
                      {t("common.download")}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="depreciation" className="overflow-x-auto rounded-md border bg-card">
            {schedule.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">{t("assets.detail.noHistory")}</p>
            ) : (
              <table className="w-full">
                <thead className="border-b bg-muted/60">
                  <tr>
                    <th className={th}>{t("statusBar.fy")}</th>
                    <th className={th}>Opening</th>
                    <th className={th}>{t("assets.detail.tabs.depreciation")}</th>
                    <th className={th}>Closing</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.map((row) => (
                    <tr key={row.fy} className="border-b last:border-0">
                      <td className={td}>{row.fy}</td>
                      <td className={`${td} tabular-nums`}>{formatINR(row.opening)}</td>
                      <td className={`${td} tabular-nums`}>{formatINR(row.depreciation)}</td>
                      <td className={`${td} tabular-nums`}>{formatINR(row.closing)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </TabsContent>

          <TabsContent value="audit" className="rounded-md border bg-card p-4">
            <ol className="relative space-y-3 border-l pl-4">
              {[...asset.statusHistory.map((h) => ({
                id: h.id,
                at: h.createdAt,
                label: `${h.fromStatus ? h.fromStatus + " → " : ""}${h.toStatus}`,
                detail: h.reason ?? "",
                actor: "",
              })), ...auditTrail.map((a) => ({
                id: a.id,
                at: a.timestamp,
                label: a.action,
                detail: a.entityType,
                actor: a.actorName ?? "",
              }))]
                .sort((x, y) => y.at.getTime() - x.at.getTime())
                .slice(0, 60)
                .map((event) => (
                  <li key={event.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                    <div className="text-sm">
                      <span className="font-medium">{event.label}</span>
                      {event.detail && <span className="text-muted-foreground"> · {event.detail}</span>}
                      {event.actor && <span className="text-muted-foreground"> · {event.actor}</span>}
                    </div>
                    <div className="text-xs text-muted-foreground">{formatDateTimeIN(event.at)}</div>
                  </li>
                ))}
            </ol>
          </TabsContent>

          <TabsContent value="linked" className="rounded-md border bg-card p-4">
            {asset.parentAsset && (
              <p className="mb-2 text-sm">
                Parent:{" "}
                <Link href={`/assets/${asset.parentAsset.id}` as any} className="text-primary hover:underline">
                  {asset.parentAsset.assetCode} — {asset.parentAsset.name}
                </Link>
              </p>
            )}
            <ul className="space-y-1">
              {asset.components.map((c) => (
                <li key={c.id}>
                  <Link href={`/assets/${c.id}` as any} className="text-sm text-primary hover:underline">
                    {c.assetCode} — {locale === "mr" ? c.nameMr : c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </TabsContent>
        </Tabs>

        {/* Right rail */}
        <aside className="space-y-3">
          <div className="rounded-md border bg-card p-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assets.detail.rail.custodian")}
            </h2>
            {custodian ? (
              <div className="text-sm">
                <div className="font-medium">{locale === "mr" ? custodian.nameMr : custodian.name}</div>
                <div className="text-xs text-muted-foreground">{custodian.designation}</div>
                {activeAssignment?.dueAt && (
                  <div className="mt-1 text-xs text-muted-foreground">
                    Due: {formatDateIN(activeAssignment.dueAt)}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </div>
          <div className="rounded-md border bg-card p-4 text-sm">
            <Field
              label={t("assets.detail.rail.location")}
              value={locale === "mr" ? asset.location?.nameMr : asset.location?.name}
            />
            <div className="mt-3" />
            <Field label={t("assets.detail.rail.vendor")} value={asset.vendor?.name} />
            <div className="mt-3" />
            <Field
              label={t("assets.detail.rail.warranty")}
              value={
                asset.warrantyEnd
                  ? warrantyDays! >= 0
                    ? `${formatDateIN(asset.warrantyEnd)} · ${t("assets.detail.rail.warrantyDaysLeft", { days: warrantyDays })}`
                    : `${formatDateIN(asset.warrantyEnd)} · ${t("assets.detail.rail.warrantyExpired")}`
                  : "—"
              }
            />
            <div className="mt-3" />
            <Field label={t("assets.detail.rail.bookValue")} value={<span className="text-base font-semibold">{formatINR(bookValue)}</span>} />
          </div>
        </aside>
      </div>
    </div>
  );
}
