import { describe, expect, it } from "vitest";
import {
  formatINR,
  formatINRCompact,
  formatDateIN,
  financialYearOf,
  daysBetween,
} from "../../src/lib/format";

describe("formatINR", () => {
  it("groups in lakh/crore style", () => {
    expect(formatINR(12345678)).toBe("₹1,23,45,678");
    expect(formatINR(950000)).toBe("₹9,50,000");
    expect(formatINR(4500)).toBe("₹4,500");
  });
  it("handles null/invalid", () => {
    expect(formatINR(null)).toBe("—");
    expect(formatINR(undefined)).toBe("—");
    expect(formatINR("not-a-number")).toBe("—");
  });
  it("accepts decimal strings (Prisma Decimal serialisation)", () => {
    expect(formatINR("2800000.00")).toBe("₹28,00,000");
  });
});

describe("formatINRCompact", () => {
  it("uses lakh and crore units", () => {
    expect(formatINRCompact(950000)).toBe("₹9.5 L");
    expect(formatINRCompact(28000000)).toBe("₹2.80 Cr");
    expect(formatINRCompact(4500)).toBe("₹4,500");
  });
});

describe("formatDateIN", () => {
  it("renders DD/MM/YYYY", () => {
    expect(formatDateIN(new Date(2026, 6, 28))).toBe("28/07/2026");
    expect(formatDateIN(null)).toBe("—");
  });
});

describe("financialYearOf", () => {
  it("uses Indian FY convention (Apr–Mar)", () => {
    expect(financialYearOf(new Date(2026, 6, 28))).toBe("2026-27");
    expect(financialYearOf(new Date(2026, 2, 31))).toBe("2025-26");
    expect(financialYearOf(new Date(2026, 3, 1))).toBe("2026-27");
  });
});

describe("daysBetween", () => {
  it("computes whole days", () => {
    expect(daysBetween(new Date(2026, 0, 1), new Date(2026, 0, 31))).toBe(30);
  });
});
