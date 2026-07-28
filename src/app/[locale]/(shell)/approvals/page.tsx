import { getLocale, getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN, formatINR } from "@/lib/format";
import { Link } from "@/i18n/routing";
import { Inbox, Trash2, ArrowLeftRight } from "lucide-react";

export const dynamic = "force-dynamic";

// Approvals Inbox (§2.1 item 7) — everything waiting on the signed-in user.
export default async function ApprovalsPage() {
  const user = (await getSessionUser())!;
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const orgIds = await getVisibleOrgIds(user);

  const orgs = await db.organisation.findMany({
    where: { deletedAt: null },
    select: { id: true, name: true, nameMr: true },
  });
  const orgName = (id: string) => {
    const o = orgs.find((x) => x.id === id);
    return o ? (locale === "mr" ? o.nameMr : o.name) : "—";
  };

  // Disposals whose current pending step matches one of my approval levels
  const myLevels = [1, 2, 3, 4].filter((l) =>
    user.permissions.includes(`disposal.approve.l${l}`)
  );
  const pendingDisposals = myLevels.length
    ? await db.disposalRequest.findMany({
        where: {
          deletedAt: null,
          status: "PENDING_APPROVAL",
          ...(orgIds ? { organisationId: { in: orgIds } } : {}),
        },
        include: {
          approvals: { orderBy: { stepNo: "asc" } },
          items: { select: { bookValueAtProposal: true } },
        },
        orderBy: { createdAt: "asc" },
        take: 50,
      })
    : [];
  const actionableDisposals = pendingDisposals.filter((r) => {
    const current = r.approvals.find((a) => a.action === "PENDING");
    return current && myLevels.includes(current.stepNo);
  });

  const pendingTransfers = user.permissions.includes("transfer.approve")
    ? await db.transfer.findMany({
        where: {
          deletedAt: null,
          status: "REQUESTED",
          ...(orgIds ? { fromOrgId: { in: orgIds } } : {}),
        },
        include: { asset: { select: { assetCode: true, name: true, nameMr: true } } },
        orderBy: { createdAt: "asc" },
        take: 50,
      })
    : [];

  const empty = actionableDisposals.length === 0 && pendingTransfers.length === 0;

  return (
    <div className="mx-auto max-w-3xl space-y-4 py-4">
      <h1 className="flex items-center gap-2 text-lg font-semibold">
        <Inbox className="h-5 w-5 text-primary" aria-hidden />
        {t("approvalsInbox.title")}
      </h1>

      {empty && (
        <p className="rounded-md border bg-card py-14 text-center text-sm text-muted-foreground">
          {t("approvalsInbox.empty")}
        </p>
      )}

      {actionableDisposals.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Trash2 className="h-4 w-4" aria-hidden />
            {t("approvalsInbox.disposals")} ({actionableDisposals.length})
          </h2>
          <ul className="space-y-2">
            {actionableDisposals.map((r) => {
              const value = r.items.reduce((s, i) => s + Number(i.bookValueAtProposal ?? 0), 0);
              return (
                <li key={r.id} className="flex items-center justify-between gap-4 rounded-md border bg-card p-3 text-sm">
                  <div className="min-w-0">
                    <span className="font-mono text-xs text-primary">{r.requestNo}</span>
                    <div className="text-xs text-muted-foreground">
                      {orgName(r.organisationId)} · {r.items.length} {t("common.rows")} ·{" "}
                      {t("disposal.totalBookValue")}: {formatINR(value)} · {formatDateIN(r.createdAt)}
                    </div>
                  </div>
                  <Link
                    href={`/disposals/${r.id}` as any}
                    className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/90"
                  >
                    {t("approvalsInbox.openItem")}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {pendingTransfers.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <ArrowLeftRight className="h-4 w-4" aria-hidden />
            {t("approvalsInbox.transfers")} ({pendingTransfers.length})
          </h2>
          <ul className="space-y-2">
            {pendingTransfers.map((tr) => (
              <li key={tr.id} className="flex items-center justify-between gap-4 rounded-md border bg-card p-3 text-sm">
                <div className="min-w-0">
                  <span className="font-mono text-xs text-primary">{tr.transferNo}</span>{" "}
                  <span className="text-xs">
                    {locale === "mr" ? tr.asset.nameMr : tr.asset.name}
                  </span>
                  <div className="text-xs text-muted-foreground">
                    {orgName(tr.fromOrgId)} → {orgName(tr.toOrgId)} · {formatDateIN(tr.createdAt)}
                  </div>
                </div>
                <Link
                  href={`/transfers/${tr.id}` as any}
                  className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/90"
                >
                  {t("approvalsInbox.openItem")}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
