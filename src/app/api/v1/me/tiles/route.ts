import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";

const recentSchema = z.object({ tileId: z.string().min(1).max(64) });
const pinSchema = z.object({ pinned: z.array(z.string().min(1).max(64)).max(30) });

// Record a recently-used launcher tile (keeps last 8)
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const body = recentSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const user = await db.user.findUnique({
    where: { id: auth.user.id },
    select: { recentTiles: true },
  });
  const recent = ((user?.recentTiles as string[]) ?? []).filter((t) => t !== body.data.tileId);
  recent.unshift(body.data.tileId);
  await db.user.update({
    where: { id: auth.user.id },
    data: { recentTiles: recent.slice(0, 8) },
  });
  return NextResponse.json({ ok: true });
}

// Replace the pinned tile list
export async function PUT(req: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const body = pinSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  await db.user.update({
    where: { id: auth.user.id },
    data: { pinnedTiles: body.data.pinned },
  });
  return NextResponse.json({ ok: true });
}
