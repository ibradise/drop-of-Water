import { describe, expect, it } from "vitest";
import { toDonation, toDonationList, type RawDonation } from "@/lib/transformers/donation";

const baseRaw: RawDonation = {
  _id: "d1",
  campaignId: "c1",
  amount: "10000",
  currency: "ETB",
  paymentMethod: "chapa",
  status: "pending",
  requiresManualReview: false,
  isAnonymous: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("toDonation", () => {
  it("parses numeric strings and defaults nullable fields", () => {
    const d = toDonation(baseRaw);
    expect(d.amount).toBe(10_000);
    expect(d.campaignId).toBe("c1");
    expect(d.paidAt).toBeNull();
    expect(d.transactionId).toBeUndefined();
    expect(d.donorId).toBeNull();
  });

  it("unwraps populated refs", () => {
    const d = toDonation({
      ...baseRaw,
      campaignId: { _id: "c2" },
      projectId: { _id: "p2" },
      donorId: { _id: "u2" },
      createdBy: { _id: "u3" },
      updatedBy: { _id: "u4" },
    });
    expect(d.campaignId).toBe("c2");
    expect(d.projectId).toBe("p2");
    expect(d.donorId).toBe("u2");
    expect(d.createdBy).toBe("u3");
    expect(d.updatedBy).toBe("u4");
  });

  it("keeps numbers as numbers", () => {
    const d = toDonation({ ...baseRaw, amount: 2500, paidAt: "2026-01-02T00:00:00.000Z" });
    expect(d.amount).toBe(2500);
    expect(d.paidAt).toBe("2026-01-02T00:00:00.000Z");
  });

  it("converts a paginated list", () => {
    const list = toDonationList({
      data: [baseRaw, { ...baseRaw, _id: "d2", amount: 500 }],
      meta: { total: 2, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    expect(list.data).toHaveLength(2);
    expect(list.data[1].amount).toBe(500);
    expect(list.meta.total).toBe(2);
  });
});
