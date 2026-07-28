import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const years = await db.financialYear.findMany({ orderBy: { startDate: "desc" } });
  return NextResponse.json(JSON.parse(JSON.stringify(years)));
}

const actionSchema = z.object({
  action: z.enum(["lock", "unlock", "set-date-lock"]),
  code: z.string().min(4),
  reason: z.string().max(500).optional(),
  dateLockBefore: z.coerce.date().nullish(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth("fy.lock");
  if (auth instanceof NextResponse) return auth;
  const { user } = auth;

  const body = actionSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  const { action, code, reason, dateLockBefore } = body.data;

  const fy = await db.financialYear.findUnique({ where: { code } });
  if (!fy) return NextResponse.json({ error: "Unknown FY" }, { status: 404 });

  if (action === "lock") {
    if (fy.isLocked) return NextResponse.json({ error: "Already locked" }, { status: 400 });
    await db.financialYear.update({
      where: { code },
      data: { isLocked: true, lockedById: user.id, lockedAt: new Date() },
    });
    await writeAuditLog({
      actorId: user.id, actorName: user.name, action: "LOCK",
      entityType: "FinancialYear", entityId: code,
      after: { reason }, severity: "WARNING",
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "unlock") {
    // Unlocking is SUPER_ADMIN only and requires a typed reason (§5.12)
    if (user.roleCode !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Only Super Admin can unlock a financial year" }, { status: 403 });
    }
    if (!reason || reason.trim().length < 10) {
      return NextResponse.json({ error: "A reason of at least 10 characters is required" }, { status: 400 });
    }
    await db.financialYear.update({
      where: { code },
      data: { isLocked: false, lockedById: null, lockedAt: null },
    });
    await writeAuditLog({
      actorId: user.id, actorName: user.name, action: "UNLOCK",
      entityType: "FinancialYear", entityId: code,
      after: { reason }, severity: "HIGH",
    });
    // Notify supervisory users
    const supervisors = await db.user.findMany({
      where: { deletedAt: null, role: { code: { in: ["APMC_SECRETARY", "DEPT_HEAD", "STATE_OFFICER"] } } },
      select: { id: true },
    });
    if (supervisors.length) {
      await db.notification.createMany({
        data: supervisors.map((s) => ({
          userId: s.id,
          type: "FY_UNLOCKED",
          title: `Financial year ${code} was unlocked`,
          titleMr: `आर्थिक वर्ष ${code} अनलॉक करण्यात आले`,
          body: `Unlocked by ${user.name}. Reason: ${reason}`,
          bodyMr: `${user.name} यांनी अनलॉक केले. कारण: ${reason}`,
        })),
      });
    }
    return NextResponse.json({ ok: true });
  }

  // set-date-lock
  await db.financialYear.update({
    where: { code },
    data: { dateLockBefore: dateLockBefore ?? null },
  });
  await writeAuditLog({
    actorId: user.id, actorName: user.name, action: "LOCK",
    entityType: "DateLock", entityId: code,
    after: { dateLockBefore }, severity: "WARNING",
  });
  return NextResponse.json({ ok: true });
}
