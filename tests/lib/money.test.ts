import { describe, expect, it } from "vitest";
import { formatSmallestUnit, parseToSmallestUnit } from "@/lib/money";

describe("formatSmallestUnit", () => {
  it("formats two-decimal currency from smallest unit", () => {
    const out = formatSmallestUnit(123450, "ETB");
    expect(out).toContain("1,234.50");
    expect(out).toContain("ETB");
  });

  it("formats USD with cents", () => {
    expect(formatSmallestUnit(1250, "USD")).toBe("$12.50");
  });

  it("handles lowercase currency codes", () => {
    expect(formatSmallestUnit(100, "usd")).toBe("$1.00");
  });

  it("formats zero-decimal currency without dividing", () => {
    const out = formatSmallestUnit(1235, "JPY");
    expect(out).toContain("1,235");
    expect(out).not.toContain(".");
  });

  it("handles zero amount", () => {
    expect(formatSmallestUnit(0, "ETB")).toContain("0.00");
  });

  it("returns a dash for non-finite values", () => {
    expect(formatSmallestUnit(NaN, "ETB")).toBe("—");
    expect(formatSmallestUnit(Infinity, "ETB")).toBe("—");
  });
});

describe("parseToSmallestUnit", () => {
  it("converts major units to smallest units for ETB", () => {
    expect(parseToSmallestUnit(100, "ETB")).toBe(10_000);
    expect(parseToSmallestUnit("250.5", "ETB")).toBe(25_050);
  });

  it("rounds float artifacts", () => {
    expect(parseToSmallestUnit(0.1 + 0.2, "ETB")).toBe(30);
  });

  it("does not multiply zero-decimal currencies", () => {
    expect(parseToSmallestUnit(1000, "JPY")).toBe(1000);
    expect(parseToSmallestUnit("500", "jpy")).toBe(500);
    expect(parseToSmallestUnit(99.6, "KRW")).toBe(100);
  });

  it("accepts zero", () => {
    expect(parseToSmallestUnit(0, "ETB")).toBe(0);
  });

  it("throws on negative amounts", () => {
    expect(() => parseToSmallestUnit(-1, "ETB")).toThrow("Invalid amount");
  });

  it("throws on non-numeric input", () => {
    expect(() => parseToSmallestUnit("abc", "ETB")).toThrow("Invalid amount");
    expect(() => parseToSmallestUnit(NaN, "ETB")).toThrow("Invalid amount");
    expect(() => parseToSmallestUnit(Infinity, "ETB")).toThrow("Invalid amount");
  });
});
