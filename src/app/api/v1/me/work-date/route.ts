import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { validateTransactionDate } from "@/lib/period";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ date: z.coerce.date() });

// Set the session Work Date (§5.12) — must fall inside an open period
export async function PUT(req: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;

  const body = schema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Invalid date" }, { status: 400 });

  const check = await validateTransactionDate(body.data.date);
  if (!check.ok) {
    return NextResponse.json(
      check.code === "FY_LOCKED"
        ? { error: "FY_LOCKED", fy: check.fy }
        : { error: "DATE_LOCKED", date: check.date.toISOString() },
      { status: 422 }
    );
  }

  await db.user.update({
    where: { id: auth.user.id },
    data: { workDate: body.data.date },
  });
  await writeAuditLog({
    actorId: auth.user.id,
    actorName: auth.user.name,
    action: "UPDATE",
    entityType: "WorkDate",
    entityId: auth.user.id,
    after: { workDate: body.data.date },
  });
  return NextResponse.json({ ok: true });
}
