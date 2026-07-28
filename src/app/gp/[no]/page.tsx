import { db } from "@/lib/db";
import { formatDateIN } from "@/lib/format";
import { ShieldCheck, ShieldX, Landmark } from "lucide-react";

export const dynamic = "force-dynamic";

// Public QR verification for gate passes (§5.3). Shows validity only —
// no internal details beyond what is printed on the pass itself.
export default async function GatePassVerifyPage({
  params,
}: {
  params: { no: string };
}) {
  const gatePassNo = decodeURIComponent(params.no);
  const gatePass = await db.gatePass.findUnique({
    where: { gatePassNo },
    include: {
      transfer: {
        include: { asset: { select: { assetCode: true, name: true, nameMr: true } } },
      },
    },
  });

  const now = new Date();
  const valid =
    !!gatePass &&
    ["IN_TRANSIT", "RECEIVED"].includes(gatePass.transfer.status) &&
    (gatePass.transfer.status === "RECEIVED" ||
      !gatePass.validUntil ||
      gatePass.validUntil >= now);

  const orgs = gatePass
    ? await db.organisation.findMany({
        where: { id: { in: [gatePass.transfer.fromOrgId, gatePass.transfer.toOrgId] } },
        select: { id: true, name: true },
      })
    : [];
  const orgName = (id: string) => orgs.find((o) => o.id === id)?.name ?? "—";

  return (
    <main className="mx-auto max-w-md p-4">
      <div className="mb-4 flex items-center gap-3 rounded-md bg-[#1B3A6B] p-4 text-white">
        <Landmark className="h-8 w-8" aria-hidden />
        <div>
          <div className="text-sm font-semibold">महाराष्ट्र राज्य कृषि पणन मंडळ</div>
          <div className="text-xs text-white/80">Gate Pass Verification · गेट पास पडताळणी</div>
        </div>
      </div>

      <div
        className={`flex items-center gap-3 rounded-md border-2 p-4 ${
          valid ? "border-emerald-600 bg-emerald-50" : "border-red-600 bg-red-50"
        }`}
      >
        {valid ? (
          <ShieldCheck className="h-10 w-10 shrink-0 text-emerald-600" aria-hidden />
        ) : (
          <ShieldX className="h-10 w-10 shrink-0 text-red-600" aria-hidden />
        )}
        <div>
          <div className={`text-lg font-bold ${valid ? "text-emerald-800" : "text-red-800"}`}>
            {valid ? "VALID / वैध" : "NOT VALID / अवैध"}
          </div>
          <div className="font-mono text-sm">{gatePassNo}</div>
        </div>
      </div>

      {gatePass && (
        <div className="mt-4 rounded-md border bg-white p-4 text-sm">
          <div className="flex justify-between border-b py-1.5">
            <span className="text-slate-500">Asset / मालमत्ता</span>
            <span className="text-right font-mono text-xs">{gatePass.transfer.asset.assetCode}</span>
          </div>
          <div className="flex justify-between border-b py-1.5">
            <span className="text-slate-500">From / कोठून</span>
            <span className="text-right">{orgName(gatePass.transfer.fromOrgId)}</span>
          </div>
          <div className="flex justify-between border-b py-1.5">
            <span className="text-slate-500">To / कोठे</span>
            <span className="text-right">{orgName(gatePass.transfer.toOrgId)}</span>
          </div>
          <div className="flex justify-between border-b py-1.5">
            <span className="text-slate-500">Status / स्थिती</span>
            <span className="font-medium">{gatePass.transfer.status.replaceAll("_", " ")}</span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-slate-500">Valid until / वैधता</span>
            <span>{formatDateIN(gatePass.validUntil)}</span>
          </div>
        </div>
      )}
    </main>
  );
}
