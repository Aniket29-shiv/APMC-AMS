import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

const GLOBAL = "GLOBAL";

/**
 * Atomically takes the next number from a series (creates the series on first use).
 * seriesKey: ASSET | WO | GATEPASS | TRANSFER | DISPOSAL | INTENT | MEMO
 */
export async function nextNumber(
  seriesKey: string,
  opts?: { organisationId?: string; prefix?: string; padding?: number; tx?: Prisma.TransactionClient }
): Promise<{ number: number; formatted: string }> {
  const client = opts?.tx ?? db;
  const organisationId = opts?.organisationId ?? GLOBAL;
  const series = await client.numberSeries.upsert({
    where: { seriesKey_organisationId: { seriesKey, organisationId } },
    create: {
      seriesKey,
      organisationId,
      prefix: opts?.prefix ?? "",
      padding: opts?.padding ?? 5,
      nextNumber: 2,
    },
    update: { nextNumber: { increment: 1 } },
  });
  // After upsert-create nextNumber is 2 and we hand out 1; after update we hand out previous value.
  const number = series.nextNumber - 1;
  const formatted = `${series.prefix}${String(number).padStart(series.padding, "0")}`;
  return { number, formatted };
}

/**
 * Takes numbers from a series until one passes the `available` check.
 * Needed where seeded documents already occupy low sequence numbers
 * (memo/work-order series) — the series self-heals past them.
 */
export async function nextAvailableNumber(
  seriesKey: string,
  opts: { organisationId?: string; padding?: number },
  buildFull: (formatted: string) => string,
  available: (full: string) => Promise<boolean>
): Promise<string> {
  for (let i = 0; i < 500; i++) {
    const { formatted } = await nextNumber(seriesKey, opts);
    const full = buildFull(formatted);
    if (await available(full)) return full;
  }
  throw new Error(`Number series exhausted retries: ${seriesKey}`);
}

/** Asset code per §5.1: MH/<APMC-CODE>/<CAT-CODE>/<YYYY>/<0000N> */
export async function nextAssetCode(
  apmcCode: string,
  categoryCode: string,
  organisationId: string,
  year: number,
  tx?: Prisma.TransactionClient
): Promise<string> {
  const { formatted } = await nextNumber(`ASSET:${categoryCode}:${year}`, {
    organisationId,
    padding: 5,
    tx,
  });
  return `MH/${apmcCode}/${categoryCode}/${year}/${formatted}`;
}
