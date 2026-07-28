import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";

// Lookup options for form selects (F2 lookups). Tenant-scoped where applicable.
export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const { orgIds } = auth;

  const type = req.nextUrl.searchParams.get("type");
  const orgId = req.nextUrl.searchParams.get("orgId");

  switch (type) {
    case "organisations": {
      const orgs = await db.organisation.findMany({
        where: {
          deletedAt: null,
          type: "APMC",
          ...(orgIds ? { id: { in: orgIds } } : {}),
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true, nameMr: true, code: true },
      });
      return NextResponse.json(
        orgs.map((o) => ({ id: o.id, label: o.name, labelMr: o.nameMr, code: o.code }))
      );
    }
    case "organisations-all": {
      // All APMCs regardless of scope — used to pick a transfer destination
      const orgs = await db.organisation.findMany({
        where: { deletedAt: null, type: "APMC" },
        orderBy: { name: "asc" },
        select: { id: true, name: true, nameMr: true, code: true },
      });
      return NextResponse.json(
        orgs.map((o) => ({ id: o.id, label: o.name, labelMr: o.nameMr, code: o.code }))
      );
    }
    case "categories": {
      const cats = await db.assetCategory.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, nameMr: true, code: true, parentId: true },
        orderBy: { name: "asc" },
      });
      const parents = new Map(cats.map((c) => [c.id, c]));
      const leaves = cats.filter((c) => !cats.some((x) => x.parentId === c.id));
      return NextResponse.json(
        leaves.map((c) => ({
          id: c.id,
          label: c.parentId ? `${parents.get(c.parentId)?.name} › ${c.name}` : c.name,
          labelMr: c.parentId ? `${parents.get(c.parentId)?.nameMr} › ${c.nameMr}` : c.nameMr,
          code: c.code,
        }))
      );
    }
    case "locations": {
      if (!orgId) return NextResponse.json([]);
      if (orgIds && !orgIds.includes(orgId)) return NextResponse.json([]);
      const locs = await db.locationNode.findMany({
        where: { deletedAt: null, organisationId: orgId },
        select: { id: true, name: true, nameMr: true, parentId: true },
        orderBy: { name: "asc" },
      });
      const byId = new Map(locs.map((l) => [l.id, l]));
      return NextResponse.json(
        locs.map((l) => ({
          id: l.id,
          label: l.parentId ? `${byId.get(l.parentId)?.name ?? ""} › ${l.name}` : l.name,
          labelMr: l.parentId ? `${byId.get(l.parentId)?.nameMr ?? ""} › ${l.nameMr}` : l.nameMr,
        }))
      );
    }
    case "departments": {
      const deps = await db.department.findMany({
        where: { deletedAt: null },
        orderBy: { name: "asc" },
        select: { id: true, name: true, nameMr: true },
      });
      return NextResponse.json(deps.map((d) => ({ id: d.id, label: d.name, labelMr: d.nameMr })));
    }
    case "vendors": {
      const vendors = await db.vendor.findMany({
        where: { deletedAt: null, isBlacklisted: false },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      });
      return NextResponse.json(vendors.map((v) => ({ id: v.id, label: v.name, labelMr: v.name })));
    }
    case "employees": {
      const employees = await db.employee.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          ...(orgId ? { organisationId: orgId } : orgIds ? { organisationId: { in: orgIds } } : {}),
        },
        orderBy: { name: "asc" },
        take: 500,
        select: { id: true, name: true, nameMr: true, empCode: true, designation: true },
      });
      return NextResponse.json(
        employees.map((e) => ({
          id: e.id,
          label: `${e.name} (${e.designation})`,
          labelMr: `${e.nameMr} (${e.designation})`,
          code: e.empCode,
        }))
      );
    }
    default:
      return NextResponse.json({ error: "Unknown type" }, { status: 400 });
  }
}
