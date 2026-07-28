// SLM / WDV depreciation (§5.8). FY convention: 01 Apr – 31 Mar.

export type DepreciationRow = {
  fy: string;
  opening: number;
  depreciation: number;
  closing: number;
};

export function computeSchedule(params: {
  cost: number;
  salvage: number;
  method: "SLM" | "WDV";
  usefulLifeYears: number;
  purchaseDate: Date;
  until?: Date;
}): DepreciationRow[] {
  const { cost, salvage, method, usefulLifeYears, purchaseDate } = params;
  const until = params.until ?? new Date();
  if (cost <= 0 || usefulLifeYears <= 0) return [];

  const rows: DepreciationRow[] = [];
  let opening = cost;
  const slmAnnual = (cost - salvage) / usefulLifeYears;
  // WDV rate that reaches salvage over the useful life
  const wdvRate =
    salvage > 0 && cost > 0 ? 1 - Math.pow(salvage / cost, 1 / usefulLifeYears) : 2 / usefulLifeYears;

  let fyStartYear =
    purchaseDate.getMonth() >= 3 ? purchaseDate.getFullYear() : purchaseDate.getFullYear() - 1;
  const lastFyStart = until.getMonth() >= 3 ? until.getFullYear() : until.getFullYear() - 1;

  for (let i = 0; i < usefulLifeYears + 1 && fyStartYear <= lastFyStart; i++, fyStartYear++) {
    if (opening <= salvage + 0.01) break;
    // First-year proration by months held
    let fraction = 1;
    if (i === 0) {
      const monthsHeld =
        purchaseDate.getMonth() >= 3 ? 15 - purchaseDate.getMonth() : 3 - purchaseDate.getMonth();
      fraction = Math.min(1, Math.max(1 / 12, monthsHeld / 12));
    }
    let dep = method === "SLM" ? slmAnnual * fraction : opening * wdvRate * fraction;
    dep = Math.min(dep, opening - salvage);
    if (dep < 0) dep = 0;
    rows.push({
      fy: `${fyStartYear}-${String((fyStartYear + 1) % 100).padStart(2, "0")}`,
      opening: round2(opening),
      depreciation: round2(dep),
      closing: round2(opening - dep),
    });
    opening -= dep;
  }
  return rows;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
