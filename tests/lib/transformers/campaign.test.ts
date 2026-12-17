import { describe, expect, it } from "vitest";
import { toCampaign, toCampaignList, type RawCampaign } from "@/lib/transformers/campaign";

const baseRaw: RawCampaign = {
  _id: "c1",
  projectId: "p1",
  title: "Clean water for Gedeo",
  goalAmount: "500000",
  currentAmount: 125000,
  currency: "ETB",
  status: "active",
  joinable: true,
  participants: [],
  photos: ["https://example.com/a.jpg"],
  createdBy: "u1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("toCampaign", () => {
  it("parses numeric strings and null defaults", () => {
    const c = toCampaign(baseRaw);
    expect(c.goalAmount).toBe(500_000);
    expect(c.currentAmount).toBe(125_000);
    expect(c.projectId).toBe("p1");
    expect(c.createdBy).toBe("u1");
    expect(c.contentManagerId).toBeNull();
    expect(c.approvedBy).toBeNull();
    expect(c.updatedBy).toBeNull();
    expect(c.deletedAt).toBeNull();
    expect(c.startDate).toBeNull();
  });

  it("unwraps populated refs for project, creator, participants", () => {
    const c = toCampaign({
      ...baseRaw,
      projectId: {
        _id: "p2",
        title: "Project",
        budget: 100,
        currency: "ETB",
        currentFunding: 0,
        status: "fundable",
        id: "p2",
      },
      createdBy: { _id: "u2", email: "a@b.com", name: "A", roles: ["donor"], id: "u2" },
      contentManagerId: {
        _id: "u3",
        email: "c@b.com",
        name: "C",
        roles: ["content_manager"],
        id: "u3",
      },
      approvedBy: { _id: "u4", email: "d@b.com", name: "D", roles: ["system_admin"], id: "u4" },
      participants: [
        {
          _id: "part1",
          userId: { _id: "u5", email: "e@b.com", name: "E", roles: ["donor"], id: "u5" },
          role: "co_fundraiser",
          joinedAt: "2026-01-02T00:00:00.000Z",
        },
      ],
    });
    expect(c.projectId).toBe("p2");
    expect(c.createdBy).toBe("u2");
    expect(c.contentManagerId).toBe("u3");
    expect(c.approvedBy).toBe("u4");
    expect(c.participants[0].userId).toBe("u5");
    expect(c.participants[0].role).toBe("co_fundraiser");
  });

  it("keeps sponsorships when present", () => {
    const c = toCampaign({ ...baseRaw, sponsorships: [{ _id: "s1" }] });
    expect(c.sponsorships).toHaveLength(1);
  });

  it("converts a list", () => {
    const list = toCampaignList({
      data: [baseRaw],
      meta: { total: 1, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    expect(list.data[0]._id).toBe("c1");
  });
});
