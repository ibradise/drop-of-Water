import { describe, expect, it } from "vitest";
import { getSafeNext } from "@/lib/safe-next";

describe("getSafeNext", () => {
  it("keeps internal paths", () => {
    expect(getSafeNext("/me")).toBe("/me");
    expect(getSafeNext("/admin/review-queue?page=2")).toBe("/admin/review-queue?page=2");
  });

  it("returns fallback for empty values", () => {
    expect(getSafeNext(null)).toBe("/me");
    expect(getSafeNext(undefined)).toBe("/me");
    expect(getSafeNext("")).toBe("/me");
  });

  it("rejects absolute and protocol-relative URLs", () => {
    expect(getSafeNext("https://evil.com")).toBe("/me");
    expect(getSafeNext("//evil.com")).toBe("/me");
    expect(getSafeNext("javascript:alert(1)")).toBe("/me");
  });

  it("uses a custom fallback", () => {
    expect(getSafeNext("https://evil.com", "/")).toBe("/");
  });

  // Known bug from the audit: `/\evil.com` passes today. Fix in the critical task.
  it.todo("rejects backslash paths like /\\evil.com");
});
