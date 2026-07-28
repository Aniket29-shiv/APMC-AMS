import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { nextAvailableNumber } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";
import { getWorkDate, validateTransactionDate } from "@/lib/period";

const ISSUABLE = ["IN_STORE", "IDLE", "IN_USE"];

const issueSchema = z
  .object({
    assetId: z.string().uuid(),
    assigneeType: z.enum(["EMPLOYEE", "DEPARTMENT", "LOCATION"]),
    employeeId: z.string().uuid().nullish(),
    departmentId: z.string().uuid().nullish(),
    locationNodeId: z.string().uuid().nullish(),
    issueCondition: z.enum(["NEW", "GOOD", "FAIR", "POOR", "UNSERVICEABLE"]).default("GOOD"),
    dueAt: z.coerce.date().nullish(),
    acknowledgement: z.string().max(500).nullish(),
    remarks: z.string().max(1000).nullish(),
  })
  .refine(
    (d) =>
      (d.assigneeType === "EMPLOYEE" && d.employeeId) ||
      (d.assigneeType === "DEPARTMENT" && d.departmentId) ||
      (d.assigneeType === "LOCATION" && d.locationNodeId),
    { message: "Assignee target missing for the chosen type" }
  );

// Issue an asset (§5.2)
export async function POST(req: NextRequest) {
  const auth = await requireAuth("assignment.create");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const body = issueSchema.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json({ error: "Validation failed", details: body.error.flatten() }, { status: 400 });
  }
  const data = body.data;

  const workDate = await getWorkDate(user.id);
  const dateCheck = await validateTransactionDate(workDate);
  if (!dateCheck.ok) {
    return NextResponse.json(
      dateCheck.code === "FY_LOCKED"
        ? { error: "FY_LOCKED", fy: dateCheck.fy }
        : { error: "DATE_LOCKED", date: dateCheck.date.toISOString() },
      { status: 422 }
    );
  }

  const asset = await db.asset.findFirst({
    where: {
      id: data.assetId,
      deletedAt: null,
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    include: { organisation: { select: { code: true } } },
  });
  if (!asset) return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  if (!ISSUABLE.includes(asset.status)) {
    return NextResponse.json({ error: "NOT_ASSIGNABLE", status: asset.status }, { status: 422 });
  }
  const active = await db.assignment.findFirst({
    where: { assetId: asset.id, returnedAt: null, deletedAt: null },
  });
  if (active) return NextResponse.json({ error: "ALREADY_ASSIGNED" }, { status: 422 });

  if (data.assigneeType === "EMPLOYEE") {
    const employee = await db.employee.findFirst({
      where: {
        id: data.employeeId!,
        deletedAt: null,
        ...(orgIds ? { organisationId: { in: orgIds } } : {}),
      },
    });
    if (!employee) return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  const year = workDate.getFullYear();
  const memoNo = await nextAvailableNumber(
    `MEMO:${year}`,
    { organisationId: asset.organisationId, padding: 4 },
    (n) => `IM/${asset.organisation.code}/${year}/${n}`,
    async (full) => !(await db.assignment.findUnique({ where: { memoNo: full } }))
  );

  const assignment = await db.assignment.create({
    data: {
      assetId: asset.id,
      assigneeType: data.assigneeType,
      employeeId: data.assigneeType === "EMPLOYEE" ? data.employeeId : null,
      departmentId: data.assigneeType === "DEPARTMENT" ? data.departmentId : null,
      locationNodeId: data.assigneeType === "LOCATION" ? data.locationNodeId : null,
      issuedAt: workDate,
      dueAt: data.dueAt,
      issueCondition: data.issueCondition,
      acknowledgement: data.acknowledgement,
      remarks: data.remarks,
      memoNo,
      createdById: user.id,
    },
  });

  await db.asset.update({
    where: { id: asset.id },
    data: { status: "ASSIGNED", lastMovementAt: workDate, updatedById: user.id },
  });
  await db.assetStatusHistory.create({
    data: {
      assetId: asset.id,
      fromStatus: asset.status,
      toStatus: "ASSIGNED",
      reason: `Issued — memo ${memoNo}`,
      actorId: user.id,
    },
  });
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "ASSIGN",
    entityType: "Assignment",
    entityId: assignment.id,
    after: { memoNo, assetCode: asset.assetCode, assigneeType: data.assigneeType },
  });

  return NextResponse.json({ id: assignment.id, memoNo }, { status: 201 });
}
