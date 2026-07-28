import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/tenant";
import { formatDateIN } from "@/lib/format";
import { Landmark } from "lucide-react";

export const dynamic = "force-dynamic";

// Public-safe QR landing (§5.1): photo, code, category, custodian department,
// status. Full record link only when logged in.
export default async function PublicAssetPage({
  params,
}: {
  params: { shortId: string };
}) {
  const [asset, user] = await Promise.all([
    db.asset.findUnique({
      where: { shortId: params.shortId },
      select: {
        id: true,
        assetCode: true,
        name: true,
        nameMr: true,
        status: true,
        photoUrl: true,
        purchaseDate: true,
        category: { select: { name: true, nameMr: true } },
        department: { select: { name: true, nameMr: true } },
        organisation: { select: { name: true, nameMr: true } },
      },
    }),
    getSessionUser(),
  ]);

  if (!asset || asset === null) {
    return (
      <main className="mx-auto max-w-md p-6 text-center">
        <h1 className="text-lg font-semibold">Asset not found / मालमत्ता आढळली नाही</h1>
      </main>
    );
  }

  const row = "flex justify-between gap-4 border-b py-2 text-sm last:border-0";
  const label = "text-slate-500";

  return (
    <main className="mx-auto max-w-md p-4">
      <div className="mb-4 flex items-center gap-3 rounded-md bg-[#1B3A6B] p-4 text-white">
        <Landmark className="h-8 w-8" aria-hidden />
        <div>
          <div className="text-sm font-semibold">महाराष्ट्र राज्य कृषि पणन मंडळ</div>
          <div className="text-xs text-white/80">Maharashtra State Agricultural Marketing Board</div>
        </div>
      </div>

      {asset.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={asset.photoUrl} alt={asset.name} className="mb-4 w-full rounded-md border" />
      )}

      <div className="rounded-md border bg-white p-4">
        <div className="mb-1 font-mono text-xs text-[#1B3A6B]">{asset.assetCode}</div>
        <h1 className="text-lg font-semibold">{asset.name}</h1>
        <div className="mb-3 text-sm text-slate-600">{asset.nameMr}</div>
        <div className={row}>
          <span className={label}>Category / वर्ग</span>
          <span>{asset.category.name} · {asset.category.nameMr}</span>
        </div>
        <div className={row}>
          <span className={label}>APMC / बाजार समिती</span>
          <span className="text-right">{asset.organisation.name}</span>
        </div>
        <div className={row}>
          <span className={label}>Department / विभाग</span>
          <span>{asset.department ? `${asset.department.name} · ${asset.department.nameMr}` : "—"}</span>
        </div>
        <div className={row}>
          <span className={label}>Status / स्थिती</span>
          <span className="font-medium">{asset.status.replaceAll("_", " ")}</span>
        </div>
        <div className={row}>
          <span className={label}>Purchase / खरेदी</span>
          <span>{formatDateIN(asset.purchaseDate)}</span>
        </div>
      </div>

      {user ? (
        <a
          href={`/${user.locale ?? "en"}/assets/${asset.id}`}
          className="mt-4 block rounded-md bg-[#E8842A] p-3 text-center font-medium text-white"
        >
          Open full record / संपूर्ण नोंद उघडा
        </a>
      ) : (
        <p className="mt-4 text-center text-xs text-slate-500">
          Sign in to AMS for the full record · संपूर्ण नोंदीसाठी प्रणालीत प्रवेश करा
        </p>
      )}
    </main>
  );
}
