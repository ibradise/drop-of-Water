import { describe, expect, it } from "vitest";
import { createCampaignSchema, updateCampaignSchema } from "@/lib/schemas/campaign";

describe("createCampaignSchema", () => {
  it("accepts a valid campaign and parses string goal", () => {
    const out = createCampaignSchema.parse({
      projectId: "p1",
      title: "Water for Gedeo",
      goalAmount: "50000",
    });
    expect(out.goalAmount).toBe(50_000);
    expect(out.currency).toBeUndefined();
  });

  it("rejects an empty title or project", () => {
    expect(() =>
      createCampaignSchema.parse({ projectId: "", title: "x", goalAmount: 1 }),
    ).toThrow();
    expect(() =>
      createCampaignSchema.parse({ projectId: "p1", title: "", goalAmount: 1 }),
    ).toThrow();
  });

  it("rejects unknown fields", () => {
    expect(() =>
      createCampaignSchema.parse({ projectId: "p1", title: "Ok", goalAmount: 1, hack: true }),
    ).toThrow();
  });

  it("rejects a bad currency length", () => {
    expect(() =>
      createCampaignSchema.parse({ projectId: "p1", title: "Ok", goalAmount: 1, currency: "US" }),
    ).toThrow();
  });
});

describe("updateCampaignSchema", () => {
  it("allows partial updates", () => {
    const out = updateCampaignSchema.parse({ title: "New title", status: "active" });
    expect(out.title).toBe("New title");
    expect(out.status).toBe("active");
  });

  it("rejects an invalid status", () => {
    expect(() => updateCampaignSchema.parse({ status: "approved" })).toThrow();
  });
});
