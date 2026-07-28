import { db } from "@/lib/db";
import { financialYearOf } from "@/lib/format";

/** Active financial year, creating the current one on first use. */
export async function getActiveFy() {
  let fy = await db.financialYear.findFirst({ where: { isActive: true } });
  if (!fy) {
    const code = financialYearOf(new Date());
    const startYear = parseInt(code.slice(0, 4), 10);
    fy = await db.financialYear.upsert({
      where: { code },
      create: {
        code,
        startDate: new Date(Date.UTC(startYear, 3, 1)),
        endDate: new Date(Date.UTC(startYear + 1, 2, 31, 23, 59, 59)),
        isActive: true,
      },
      update: { isActive: true },
    });
  }
  return fy;
}

/** Session work date for a user (§5.12), defaulting to today. */
export async function getWorkDate(userId: string): Promise<Date> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { workDate: true } });
  return user?.workDate ?? new Date();
}

export type DateValidation =
  | { ok: true }
  | { ok: false; code: "FY_LOCKED"; fy: string }
  | { ok: false; code: "DATE_LOCKED"; date: Date };

/**
 * Period control (§5.12): a transaction dated `date` is barred when its FY is
 * locked, or when it falls before the active FY's Date Lock cut-off.
 */
export async function validateTransactionDate(date: Date): Promise<DateValidation> {
  const code = financialYearOf(date);
  const fy = await db.financialYear.findUnique({ where: { code } });
  if (fy?.isLocked) return { ok: false, code: "FY_LOCKED", fy: fy.code };
  const active = await getActiveFy();
  if (active.dateLockBefore && date < active.dateLockBefore) {
    return { ok: false, code: "DATE_LOCKED", date: active.dateLockBefore };
  }
  return { ok: true };
}
