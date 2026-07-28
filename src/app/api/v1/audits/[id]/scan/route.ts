import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { writeAuditLog } from "@/lib/audit";

const scanSchema = z.object({
  code: z.string().min(2).max(200),
  locationId: z.string().uuid().nullish(),
  conditionChanged: z.boolean().default(false),
  remark: z.string().max(500).nullish(),
  scannedAt: z.coerce.date().optional(), // client timestamp for offline-queued scans
});

async function loadCycle(id: string, orgIds: string[] | null) {
  return db.auditCycle.findFirst({
    where: {
      id,
      deletedAt: null,
      status: "IN_PROGRESS",
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
  });
}

// Live progress for the scan screen
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth("audit.execute");
  if (auth instanceof NextResponse) return auth;
  const cycle = await db.auditCycle.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      ...(auth.orgIds ? { organisationId: { in: auth.orgIds } } : {}),
    },
  });
  if (!cycle) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [total, scanned, byResult] = await Promise.all([
    db.auditLine.count({ where: { auditCycleId: cycle.id } }),
    db.auditLine.count({ where: { auditCycleId: cycle.id, scannedAt: { not: null } } }),
    db.auditLine.groupBy({
      by: ["result"],
      where: { auditCycleId: cycle.id, result: { not: null } },
      _count: { _all: true },
    }),
  ]);
  return NextResponse.json({
    total,
    scanned,
    results: Object.fromEntries(byResult.map((r) => [r.result, r._count._all])),
  });
}

// Record one scan (§5.5). Result logic:
//   in scope + same location (or none given)  → FOUND
//   in scope + different location             → MISPLACED
//   conditionChanged flag                     → CONDITION_CHANGED
//   asset exists but not in cycle             → UNTAGGED_EXTRA (line created)
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth("audit.execute");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const body = scanSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const { code, locationId, conditionChanged, remark } = body.data;
  const scannedAt = body.data.scannedAt ?? new Date();

  const cycle = await loadCycle(params.id, orgIds);
  if (!cycle) return NextResponse.json({ error: "Cycle not found or not in progress" }, { status: 404 });

  // Accept a full QR URL, a shortId, or an asset code
  const cleaned = code.trim();
  const shortId = cleaned.includes("/a/")
    ? cleaned.split("/a/").pop()!.split(/[?#]/)[0]
    : cleaned;
  const asset = await db.asset.findFirst({
    where: {
      deletedAt: null,
      OR: [{ shortId }, { assetCode: cleaned.toUpperCase() }, { assetCode: cleaned }],
    },
    select: { id: true, assetCode: true, locationId: true },
  });
  if (!asset) return NextResponse.json({ status: "unknown", code: cleaned }, { status: 404 });

  const line = await db.auditLine.findUnique({
    where: { auditCycleId_assetId: { auditCycleId: cycle.id, assetId: asset.id } },
  });

  if (line?.scannedAt) {
    return NextResponse.json({ status: "duplicate", assetCode: asset.assetCode });
  }

  let status: "found" | "misplaced" | "extra" = "found";
  if (!line) {
    status = "extra";
    await db.auditLine.create({
      data: {
        auditCycleId: cycle.id,
        assetId: asset.id,
        expectedLocationId: null,
        scannedLocationId: locationId ?? null,
        scannedById: user.id,
        scannedAt,
        result: "UNTAGGED_EXTRA",
        remark,
      },
    });
  } else {
    const misplaced =
      !!locationId && !!line.expectedLocationId && locationId !== line.expectedLocationId;
    if (misplaced) status = "misplaced";
    await db.auditLine.update({
      where: { id: line.id },
      data: {
        scannedLocationId: locationId ?? null,
        scannedById: user.id,
        scannedAt,
        result: conditionChanged ? "CONDITION_CHANGED" : misplaced ? "MISPLACED" : "FOUND",
        remark,
      },
    });
  }
  await db.asset.update({ where: { id: asset.id }, data: { lastAuditedAt: scannedAt } });
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "SCAN",
    entityType: "AuditLine",
    entityId: asset.id,
    after: { cycle: cycle.name, assetCode: asset.assetCode, status },
  });

  return NextResponse.json({ status, assetCode: asset.assetCode });
}
