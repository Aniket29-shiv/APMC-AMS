import { describe, expect, it } from "vitest";
import { computeSchedule } from "../../src/lib/depreciation";

describe("computeSchedule — SLM", () => {
  const rows = computeSchedule({
    cost: 1000000,
    salvage: 100000,
    method: "SLM",
    usefulLifeYears: 9,
    purchaseDate: new Date(2020, 3, 1), // 01 Apr 2020 → full first year
    until: new Date(2026, 6, 28),
  });

  it("charges equal annual depreciation", () => {
    expect(rows[0].fy).toBe("2020-21");
    expect(rows[0].depreciation).toBe(100000);
    expect(rows[1].depreciation).toBe(100000);
  });
  it("chains opening/closing values", () => {
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].opening).toBe(rows[i - 1].closing);
    }
  });
  it("never depreciates below salvage", () => {
    for (const r of rows) expect(r.closing).toBeGreaterThanOrEqual(100000);
  });
});

describe("computeSchedule — WDV", () => {
  const rows = computeSchedule({
    cost: 1000000,
    salvage: 50000,
    method: "WDV",
    usefulLifeYears: 10,
    purchaseDate: new Date(2021, 3, 15),
    until: new Date(2026, 6, 28),
  });

  it("charges declining amounts", () => {
    // after the prorated first year, each charge is smaller than the previous
    for (let i = 2; i < rows.length; i++) {
      expect(rows[i].depreciation).toBeLessThan(rows[i - 1].depreciation);
    }
  });
  it("stays above salvage", () => {
    for (const r of rows) expect(r.closing).toBeGreaterThanOrEqual(50000 - 0.01);
  });
});

describe("computeSchedule — proration", () => {
  it("prorates a mid-year purchase", () => {
    const rows = computeSchedule({
      cost: 120000,
      salvage: 0,
      method: "SLM",
      usefulLifeYears: 10,
      purchaseDate: new Date(2024, 9, 1), // Oct → 6/12 of the FY
      until: new Date(2026, 6, 28),
    });
    expect(rows[0].depreciation).toBeCloseTo(6000, 0);
    expect(rows[1].depreciation).toBeCloseTo(12000, 0);
  });
  it("returns empty for invalid inputs", () => {
    expect(
      computeSchedule({ cost: 0, salvage: 0, method: "SLM", usefulLifeYears: 5, purchaseDate: new Date() })
    ).toEqual([]);
  });
});
