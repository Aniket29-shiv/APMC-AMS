import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { qrDataUrl } from "@/lib/qr";
import { PrintButton } from "@/components/print/print-button";

export const dynamic = "force-dynamic";

// Avery L7159-compatible sheet: 3 × 8 labels of 63.5 × 33.9 mm (§5.1)
export default async function LabelsPage({
  searchParams,
}: {
  searchParams: { ids?: string };
}) {
  const user = (await getSessionUser())!;
  const orgIds = await getVisibleOrgIds(user);
  const t = await getTranslations();

  const ids = (searchParams.ids ?? "").split(",").filter(Boolean).slice(0, 240);
  const assets = ids.length
    ? await db.asset.findMany({
        where: {
          id: { in: ids },
          deletedAt: null,
          ...(orgIds ? { organisationId: { in: orgIds } } : {}),
        },
        select: {
          id: true,
          assetCode: true,
          name: true,
          nameMr: true,
          shortId: true,
          qrPayload: true,
          organisation: { select: { code: true } },
        },
      })
    : [];

  const labels = await Promise.all(
    assets.map(async (a) => ({
      ...a,
      qr: await qrDataUrl(a.qrPayload ?? `${process.env.NEXT_PUBLIC_APP_URL}/a/${a.shortId}`, 96),
    }))
  );

  return (
    <div className="py-4">
      <div className="no-print mb-4 flex items-center justify-between">
        <h1 className="text-lg font-semibold">{t("menu.tiles.qrLabels")}</h1>
        <PrintButton />
      </div>
      {labels.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("common.noResults")}</p>
      ) : (
        <div className="print-page mx-auto grid w-[210mm] grid-cols-3 gap-0 bg-white p-[8mm] shadow print:shadow-none">
          {labels.map((label) => (
            <div
              key={label.id}
              className="flex h-[33.9mm] items-center gap-2 overflow-hidden border border-dashed border-slate-300 p-2 print:border-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={label.qr} alt="" className="h-[26mm] w-[26mm] shrink-0" />
              <div className="min-w-0 text-[9px] leading-tight">
                <div className="font-bold">{t("common.msamb")}</div>
                <div className="mt-0.5 break-all font-mono text-[8px]">{label.assetCode}</div>
                <div className="mt-0.5 truncate">{label.name}</div>
                <div className="truncate">{label.nameMr}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
