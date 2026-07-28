import { db } from "@/lib/db";

type AuditParams = {
  actorId?: string | null;
  actorName?: string | null;
  action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "APPROVE" | "REJECT" | "LOCK" | "UNLOCK" | "EXPORT" | "IMPORT" | "SCAN" | "TRANSFER" | "ASSIGN" | "RETURN";
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
  severity?: "INFO" | "WARNING" | "HIGH";
};

// Serialise Prisma Decimal / Date values into plain JSON
function toJson(value: unknown): object | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(JSON.stringify(value));
}

/** Append-only audit trail (§9). There is no update or delete path for AuditLog. */
export async function writeAuditLog(p: AuditParams): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: p.actorId ?? null,
      actorName: p.actorName ?? null,
      action: p.action,
      entityType: p.entityType,
      entityId: p.entityId,
      beforeJson: toJson(p.before),
      afterJson: toJson(p.after),
      ip: p.ip ?? null,
      userAgent: p.userAgent ?? null,
      severity: p.severity ?? "INFO",
    },
  });
}
