import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { qrDataUrl } from "@/lib/qr";
import { formatDateIN } from "@/lib/format";
import { PrintButton } from "@/components/print/print-button";
import { Link } from "@/i18n/routing";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function GatePassPage({
  params,
}: {
  params: { locale: string; id: string };
}) {
  const user = (await getSessionUser())!;
  const orgIds = await getVisibleOrgIds(user);
  const t = await getTranslations();

  const transfer = await db.transfer.findFirst({
    where: { id: params.id, deletedAt: null },
    include: {
      asset: { select: { assetCode: true, name: true, nameMr: true, serialNo: true } },
      gatePass: true,
    },
  });
  if (!transfer || !transfer.gatePass) notFound();
  if (orgIds && !orgIds.includes(transfer.fromOrgId) && !orgIds.includes(transfer.toOrgId)) notFound();

  const orgs = await db.organisation.findMany({
    where: { id: { in: [transfer.fromOrgId, transfer.toOrgId] } },
    select: { id: true, name: true, nameMr: true },
  });
  const org = (id: string) => orgs.find((o) => o.id === id);
  const from = org(transfer.fromOrgId);
  const to = org(transfer.toOrgId);
  const qr = await qrDataUrl(transfer.gatePass.qrPayload ?? transfer.gatePass.gatePassNo, 140);

  const row = "flex border-b border-slate-300 text-[13px]";
  const labelCls = "w-[42%] shrink-0 border-r border-slate-300 bg-slate-50 px-2 py-1.5";
  const valueCls = "px-2 py-1.5 font-medium";
  const Line = ({ en, mr, value }: { en: string; mr: string; value: React.ReactNode }) => (
    <div className={row}>
      <div className={labelCls}>
        <div>{en}</div>
        <div className="text-[11px] text-slate-500">{mr}</div>
      </div>
      <div className={valueCls}>{value}</div>
    </div>
  );

  return (
    <div className="py-4">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link href={`/transfers/${transfer.id}` as any} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {t("common.back")}
        </Link>
        <PrintButton />
      </div>

      <div className="print-page mx-auto w-[210mm] bg-white p-[14mm] text-slate-900 shadow print:shadow-none">
        <header className="flex items-start justify-between border-b-2 border-slate-800 pb-3">
          <div>
            <div className="text-lg font-bold">महाराष्ट्र राज्य कृषि पणन मंडळ</div>
            <div className="text-sm">Maharashtra State Agricultural Marketing Board</div>
            <div className="mt-1 text-sm font-medium">
              {from?.nameMr} · {from?.name}
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Gate pass QR" className="h-[32mm] w-[32mm]" />
        </header>

        <h1 className="my-4 text-center text-base font-bold underline underline-offset-4">
          गेट पास / GATE PASS
        </h1>

        <div className="mb-4 flex justify-between text-[13px]">
          <span>
            क्र. / No.: <strong className="font-mono">{transfer.gatePass.gatePassNo}</strong>
          </span>
          <span>
            दिनांक / Date: <strong>{formatDateIN(transfer.dispatchedAt)}</strong>
          </span>
          <span>
            वैध / Valid until: <strong>{formatDateIN(transfer.gatePass.validUntil)}</strong>
          </span>
        </div>

        <div className="border border-slate-300">
          <Line en="Transfer No." mr="हस्तांतरण क्र." value={<span className="font-mono">{transfer.transferNo}</span>} />
          <Line en="Asset Code" mr="मालमत्ता क्रमांक" value={<span className="font-mono">{transfer.asset.assetCode}</span>} />
          <Line en="Description" mr="वर्णन" value={`${transfer.asset.name} / ${transfer.asset.nameMr}`} />
          <Line en="Serial No." mr="अनुक्रमांक" value={transfer.asset.serialNo ?? "—"} />
          <Line en="From" mr="कोठून" value={`${from?.name} / ${from?.nameMr}`} />
          <Line en="To" mr="कोठे" value={`${to?.name} / ${to?.nameMr}`} />
          <Line
            en="Condition at Dispatch"
            mr="रवानगीवेळची अवस्था"
            value={transfer.dispatchCondition ?? "—"}
          />
          <Line en="Vehicle No. / Carrier" mr="वाहन क्र. / वाहक" value={<span className="inline-block w-64 border-b border-dotted border-slate-400">&nbsp;</span>} />
        </div>

        <p className="mt-3 text-[11px] text-slate-600">
          This gate pass can be verified by scanning the QR code. · हा गेट पास QR कोड स्कॅन करून
          पडताळता येईल.
        </p>

        <div className="mt-14 grid grid-cols-3 gap-8 text-center text-[12px]">
          {[
            { en: "Issued By (Store)", mr: "जारी करणारे (भांडार)" },
            { en: "Security Check (Gate)", mr: "सुरक्षा तपासणी (गेट)" },
            { en: "Received By (Destination)", mr: "स्वीकारणारे (गंतव्य)" },
          ].map((s) => (
            <div key={s.en}>
              <div className="mb-1 h-12 border-b border-slate-400" />
              <div>{s.en}</div>
              <div className="text-slate-500">{s.mr}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
