import { describe, expect, it } from "vitest";
import {
  createDonationSchema,
  createDonationResultSchema,
  reviewDonationSchema,
} from "@/lib/schemas/donation";

describe("createDonationSchema", () => {
  it("accepts a valid donation", () => {
    const out = createDonationSchema.parse({
      campaignId: "c1",
      amount: 10_000,
      paymentMethod: "chapa",
      isAnonymous: false,
      donor: { name: "A", email: "a@b.com" },
    });
    expect(out.amount).toBe(10_000);
  });

  it("rejects a fractional or zero amount", () => {
    expect(() => createDonationSchema.parse({ amount: 100.5, paymentMethod: "chapa" })).toThrow();
    expect(() => createDonationSchema.parse({ amount: 0, paymentMethod: "chapa" })).toThrow();
  });

  it("rejects an invalid payment method or email", () => {
    expect(() => createDonationSchema.parse({ amount: 100, paymentMethod: "cash" })).toThrow();
    expect(() =>
      createDonationSchema.parse({
        amount: 100,
        paymentMethod: "chapa",
        donor: { email: "bad" },
      }),
    ).toThrow();
  });

  it("rejects unknown fields", () => {
    expect(() =>
      createDonationSchema.parse({ amount: 100, paymentMethod: "chapa", extra: 1 }),
    ).toThrow();
  });
});

describe("reviewDonationSchema", () => {
  it("accepts approve with optional note", () => {
    expect(reviewDonationSchema.parse({ approve: true, note: "ok" })).toEqual({
      approve: true,
      note: "ok",
    });
    expect(reviewDonationSchema.parse({ approve: false }).approve).toBe(false);
  });

  it("requires approve to be a boolean", () => {
    expect(() => reviewDonationSchema.parse({})).toThrow();
  });
});

describe("createDonationResultSchema", () => {
  it("accepts a donation with a checkout", () => {
    const out = createDonationResultSchema.parse({
      donation: {
        _id: "d1",
        amount: 1000,
        currency: "ETB",
        paymentMethod: "chapa",
        status: "pending",
        requiresManualReview: false,
        isAnonymous: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      checkout: { checkoutUrl: "https://pay.example.com/x", gateway: "chapa" },
    });
    expect(out.checkout?.gateway).toBe("chapa");
  });
});
