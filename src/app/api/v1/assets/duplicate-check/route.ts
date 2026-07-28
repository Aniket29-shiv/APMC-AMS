import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";

// Duplicate detection on serial number + model at creation time (§5.1)
export async function GET(req: NextRequest) {
  const auth = await requireAuth("asset.create");
  if (auth instanceof NextResponse) return auth;

  const serialNo = req.nextUrl.searchParams.get("serialNo");
  const model = req.nextUrl.searchParams.get("model");
  if (!serialNo) return NextResponse.json({ duplicate: null });

  const match = await db.asset.findFirst({
    where: {
      deletedAt: null,
      serialNo,
      ...(model ? { model } : {}),
    },
    select: { id: true, assetCode: true, name: true },
  });
  return NextResponse.json({ duplicate: match });
}
