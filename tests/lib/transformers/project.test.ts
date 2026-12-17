import { describe, expect, it } from "vitest";
import { toProject, toProjectList, type RawProject } from "@/lib/transformers/project";

const baseRaw: RawProject = {
  _id: "p1",
  title: "Borehole in Sidama",
  budget: "2500000",
  currency: "ETB",
  currentFunding: "0",
  costBreakdown: [],
  status: "fundable",
  milestones: [],
  photos: [],
  proofOfImpact: [],
  createdBy: "u1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("toProject", () => {
  it("parses numeric strings and defaults", () => {
    const p = toProject(baseRaw);
    expect(p.budget).toBe(2_500_000);
    expect(p.currentFunding).toBe(0);
    expect(p.location).toBeNull();
    expect(p.updatedBy).toBeNull();
    expect(p.deletedAt).toBeNull();
  });

  it("unwraps populated creator and updater", () => {
    const p = toProject({
      ...baseRaw,
      createdBy: { _id: "u2", email: "a@b.com", name: "A", roles: ["project_manager"], id: "u2" },
      updatedBy: { _id: "u3" },
      location: { lat: 6.8, lng: 38.4 },
    });
    expect(p.createdBy).toBe("u2");
    expect(p.updatedBy).toBe("u3");
    expect(p.location).toEqual({ lat: 6.8, lng: 38.4 });
  });

  it("keeps null location when present", () => {
    const p = toProject({ ...baseRaw, location: null });
    expect(p.location).toBeNull();
  });

  it("converts a list", () => {
    const list = toProjectList({
      data: [baseRaw],
      meta: { total: 1, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    expect(list.data).toHaveLength(1);
    expect(list.meta.page).toBe(1);
  });
});
