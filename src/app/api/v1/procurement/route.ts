import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { nextAvailableNumber } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";
import { daysBetween } from "@/lib/format";

const createSchema = z.object({
  requestedItem: z.string().min(3).max(200),
  categoryId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(999),
  estimatedUnitCost: z.coerce.number().min(0).nullish(),
});

const IDLE_DAYS = 180;

// Procurement Guard (§5.7): before any purchase indent, a mandatory
// state-wide availability check for idle/under-utilised assets.
export async function POST(req: NextRequest) {
  const auth = await requireAuth("procurement.create");
  if (auth instanceof NextResponse) return auth;
  const { user } = auth;

  const body = createSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const data = body.data;

  const org = await db.organisation.findUnique({
    where: { id: user.organisationId },
    select: { id: true, code: true },
  });
  if (!org) return NextResponse.json({ error: "No organisation" }, { status: 400 });

  // Category and its children
  const cats = await db.assetCategory.findMany({
    where: { deletedAt: null },
    select: { id: true, parentId: true },
  });
  const categoryIds = [
    data.categoryId,
    ...cats.filter((c) => c.parentId === data.categoryId).map((c) => c.id),
  ];

  // Deliberately state-wide — this is the whole point of the check (§5.7)
  const cutoff = new Date(Date.now() - IDLE_DAYS * 86_400_000);
  const matches = await db.asset.findMany({
    where: {
      deletedAt: null,
      categoryId: { in: categoryIds },
      OR: [
        { status: "IDLE" },
        { status: "IN_STORE", lastMovementAt: { lt: cutoff } },
      ],
    },
    orderBy: { lastMovementAt: "asc" },
    take: 20,
    select: {
      id: true,
      assetCode: true,
      name: true,
      nameMr: true,
      status: true,
      lastMovementAt: true,
      currentBookValue: true,
      organisation: { select: { name: true, nameMr: true } },
    },
  });

  const year = new Date().getFullYear();
  const intentNo = await nextAvailableNumber(
    `INTENT:${year}`,
    { organisationId: org.id, padding: 3 },
    (n) => `PI/${org.code.split("-")[0]}/${year}/${n}`,
    async (full) => !(await db.procurementIntent.findUnique({ where: { intentNo: full } }))
  );

  const intent = await db.procurementIntent.create({
    data: {
      intentNo,
      organisationId: org.id,
      requestedItem: data.requestedItem,
      categoryId: data.categoryId,
      quantity: data.quantity,
      estimatedUnitCost: data.estimatedUnitCost,
      status: "AVAILABILITY_CHECKED",
      matchedIdleAssetIds: matches.map((m) => m.id),
      createdById: user.id,
    },
  });
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "CREATE",
    entityType: "ProcurementIntent",
    entityId: intent.id,
    after: { intentNo, item: data.requestedItem, matches: matches.length },
  });

  const now = new Date();
  return NextResponse.json(
    {
      id: intent.id,
      intentNo,
      matches: matches.map((m) => ({
        id: m.id,
        assetCode: m.assetCode,
        name: m.name,
        nameMr: m.nameMr,
        status: m.status,
        apmc: m.organisation.name,
        apmcMr: m.organisation.nameMr,
        idleDays: m.lastMovementAt ? daysBetween(m.lastMovementAt, now) : null,
        bookValue: m.currentBookValue ? Number(m.currentBookValue) : null,
      })),
    },
    { status: 201 }
  );
}
