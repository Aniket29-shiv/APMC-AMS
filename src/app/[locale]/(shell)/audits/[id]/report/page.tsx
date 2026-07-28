import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { formatDateIN } from "@/lib/format";
import { PrintButton } from "@/components/print/print-button";
import { Link } from "@/i18n/routing";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

// Signed reconciliation report at cycle close (§5.5) — official print format.
export default async function ReconReportPage({
  params,
}: {
  params: { locale: string; id: string };
}) {
  const user = (await getSessionUser())!;
  if (!user.permissions.includes("audit.view")) redirect(`/${params.locale}/menu`);
  const t = await getTranslations();
  const orgIds = await getVisibleOrgIds(user);

  const cycle = await db.auditCycle.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    include: { organisation: { select: { name: true, nameMr: true } } },
  });
  if (!cycle) notFound();

  const [total, byResult, exceptions, locations] = await Promise.all([
    db.auditLine.count({ where: { auditCycleId: cycle.id } }),
    db.auditLine.groupBy({
      by: ["result"],
      where: { auditCycleId: cycle.id, result: { not: null } },
      _count: { _all: true },
    }),
    db.auditLine.findMany({
      where: {
        auditCycleId: cycle.id,
        result: { in: ["NOT_FOUND", "MISPLACED", "CONDITION_CHANGED", "UNTAGGED_EXTRA"] },
      },
      orderBy: { result: "asc" },
      take: 400,
      include: {
        asset: { select: { assetCode: true, name: true, nameMr: true, currentBookValue: true } },
      },
    }),
    db.locationNode.findMany({
      where: { organisationId: cycle.organisationId, deletedAt: null },
      select: { id: true, name: true },
    }),
  ]);
  const counts = new Map(byResult.map((r) => [r.result!, r._count._all]));
  const locName = (id: string | null) =>
    id ? (locations.find((l) => l.id === id)?.name ?? "—") : "—";

  const summaryRows: [string, string, number][] = [
    ["Total assets in scope", "एकूण मालमत्ता", total],
    ["Found", "सापडल्या", counts.get("FOUND") ?? 0],
    ["Not found", "न सापडल्या", counts.get("NOT_FOUND") ?? 0],
    ["Misplaced", "जागा बदललेल्या", counts.get("MISPLACED") ?? 0],
    ["Condition changed", "अवस्था बदललेल्या", counts.get("CONDITION_CHANGED") ?? 0],
    ["Untagged / extra", "टॅग नसलेल्या / अतिरिक्त", counts.get("UNTAGGED_EXTRA") ?? 0],
  ];

  return (
    <div className="py-4">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link href={`/audits/${cycle.id}` as any} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {t("common.back")}
        </Link>
        <PrintButton />
      </div>

      <div className="print-page mx-auto w-[210mm] bg-white p-[14mm] text-slate-900 shadow print:shadow-none">
        <header className="border-b-2 border-slate-800 pb-3 text-center">
          <div className="text-lg font-bold">महाराष्ट्र राज्य कृषि पणन मंडळ</div>
          <div className="text-sm">Maharashtra State Agricultural Marketing Board</div>
          <div className="mt-1 text-sm font-medium">
            {cycle.organisation.nameMr} · {cycle.organisation.name}
          </div>
        </header>

        <h1 className="my-4 text-center text-base font-bold underline underline-offset-4">
          भौतिक पडताळणी ताळमेळ अहवाल / PHYSICAL VERIFICATION RECONCILIATION REPORT
        </h1>

        <div className="mb-4 flex justify-between text-[13px]">
          <span>
            चक्र / Cycle: <strong>{cycle.name}</strong>
          </span>
          <span>
            कालावधी / Period: <strong>{formatDateIN(cycle.startDate)} – {formatDateIN(cycle.endDate)}</strong>
          </span>
          <span>
            बंद दिनांक / Closed: <strong>{formatDateIN(cycle.closedAt)}</strong>
          </span>
        </div>

        {/* Summary */}
        <table className="mb-5 w-full border border-slate-300 text-[13px]">
          <tbody>
            {summaryRows.map(([en, mr, count]) => (
              <tr key={en} className="border-b border-slate-300 last:border-0">
                <td className="w-[60%] border-r border-slate-300 bg-slate-50 px-2 py-1.5">
                  {en} <span className="text-[11px] text-slate-500">/ {mr}</span>
                </td>
                <td className="px-2 py-1.5 text-right font-semibold tabular-nums">{count}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Exceptions */}
        {exceptions.length > 0 && (
          <>
            <h2 className="mb-2 text-[13px] font-bold">
              अपवाद तपशील / Exception Details
            </h2>
            <table className="w-full border border-slate-300 text-[12px]">
              <thead>
                <tr className="border-b border-slate-400 bg-slate-100 text-left">
                  <th className="border-r border-slate-300 px-2 py-1">Asset Code</th>
                  <th className="border-r border-slate-300 px-2 py-1">Description / वर्णन</th>
                  <th className="border-r border-slate-300 px-2 py-1">Result / निकाल</th>
                  <th className="border-r border-slate-300 px-2 py-1">Expected / अपेक्षित</th>
                  <th className="px-2 py-1">Scanned / आढळले</th>
                </tr>
              </thead>
              <tbody>
                {exceptions.map((line) => (
                  <tr key={line.id} className="border-b border-slate-200 last:border-0">
                    <td className="border-r border-slate-200 px-2 py-1 font-mono text-[11px]">
                      {line.asset.assetCode}
                    </td>
                    <td className="border-r border-slate-200 px-2 py-1">
                      {line.asset.name}
                    </td>
                    <td className="border-r border-slate-200 px-2 py-1 font-medium">
                      {line.result?.replaceAll("_", " ")}
                    </td>
                    <td className="border-r border-slate-200 px-2 py-1">{locName(line.expectedLocationId)}</td>
                    <td className="px-2 py-1">{locName(line.scannedLocationId)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <div className="mt-14 grid grid-cols-3 gap-8 text-center text-[12px]">
          {[
            { en: "Verifying Officer", mr: "पडताळणी अधिकारी" },
            { en: "Auditor", mr: "लेखापरीक्षक" },
            { en: "APMC Secretary", mr: "बाजार समिती सचिव" },
          ].map((s) => (
            <div key={s.en}>
              <div className="mb-1 h-12 border-b border-slate-400" />
              <div>{s.en}</div>
              <div className="text-slate-500">{s.mr}</div>
            </div>
          ))}
        </div>

        <footer className="mt-8 border-t border-slate-300 pt-2 text-center text-[10px] text-slate-500">
          Generated by AMS — Asset Management System, MSAMB · मालमत्ता व्यवस्थापन प्रणालीद्वारे तयार
        </footer>
      </div>
    </div>
  );
}
