import { getServerSession } from "next-auth";
import { db } from "@/lib/db";
import { authOptions } from "@/lib/auth/options";
import type { Permission } from "@/lib/auth/rbac";
import { NextResponse } from "next/server";

export type SessionUser = {
  id: string;
  username: string;
  name?: string | null;
  nameMr: string;
  roleCode: string;
  roleName: string;
  permissions: string[];
  organisationId: string;
  organisationName: string;
  orgType: string;
  locale: string;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  return (session?.user as SessionUser) ?? null;
}

/**
 * Tenant scoping (§4.1): returns the list of organisation IDs the user may see,
 * or null meaning "no filter" (state-wide visibility).
 * Enforced at the query layer — every asset/transaction query must apply this.
 */
export async function getVisibleOrgIds(user: SessionUser): Promise<string[] | null> {
  if (user.orgType === "STATE" || user.roleCode === "SUPER_ADMIN" || user.roleCode === "STATE_OFFICER") {
    return null;
  }
  const all = await db.organisation.findMany({
    where: { deletedAt: null },
    select: { id: true, parentId: true },
  });
  const childrenOf = new Map<string | null, string[]>();
  for (const o of all) {
    const list = childrenOf.get(o.parentId) ?? [];
    list.push(o.id);
    childrenOf.set(o.parentId, list);
  }
  const result: string[] = [];
  const stack = [user.organisationId];
  while (stack.length) {
    const id = stack.pop()!;
    result.push(id);
    stack.push(...(childrenOf.get(id) ?? []));
  }
  return result;
}

/** Prisma where-fragment for tenant scoping. */
export function orgScopeFilter(orgIds: string[] | null): Record<string, unknown> {
  return orgIds === null ? {} : { organisationId: { in: orgIds } };
}

/**
 * Route-handler guard: authenticates, checks permission, resolves tenant scope.
 * Usage:
 *   const auth = await requireAuth("asset.view");
 *   if (auth instanceof NextResponse) return auth;
 *   const { user, orgIds } = auth;
 */
export async function requireAuth(
  permission?: Permission
): Promise<{ user: SessionUser; orgIds: string[] | null } | NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }
  if (permission && !user.permissions.includes(permission)) {
    return NextResponse.json({ error: "Forbidden", permission }, { status: 403 });
  }
  const orgIds = await getVisibleOrgIds(user);
  return { user, orgIds };
}
