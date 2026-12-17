import { describe, expect, it } from "vitest";
import {
  toImpactUpdate,
  toImpactUpdateList,
  type RawImpactUpdate,
} from "@/lib/transformers/impact-update";

const baseRaw: RawImpactUpdate = {
  _id: "i1",
  projectId: "p1",
  authorId: "u1",
  title: "Water is flowing",
  content: "The borehole is complete.",
  attachments: [],
  status: "draft",
  updatedBy: "u1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("toImpactUpdate", () => {
  it("handles string ids and null defaults", () => {
    const i = toImpactUpdate(baseRaw);
    expect(i.projectId).toBe("p1");
    expect(i.campaignId).toBeNull();
    expect(i.authorId).toBe("u1");
    expect(i.publishedAt).toBeNull();
    expect(i.rejectionReason).toBeNull();
    expect(i.approvedBy).toBeNull();
  });

  it("unwraps populated refs", () => {
    const i = toImpactUpdate({
      ...baseRaw,
      projectId: { _id: "p2" },
      campaignId: { _id: "c2" },
      authorId: { _id: "u2" },
      approvedBy: { _id: "u3" },
      updatedBy: { _id: "u4" },
      status: "published",
      publishedAt: "2026-01-02T00:00:00.000Z",
    });
    expect(i.projectId).toBe("p2");
    expect(i.campaignId).toBe("c2");
    expect(i.authorId).toBe("u2");
    expect(i.approvedBy).toBe("u3");
    expect(i.updatedBy).toBe("u4");
    expect(i.status).toBe("published");
  });

  it("defaults attachments when the field is missing", () => {
    const raw = { ...baseRaw } as Partial<RawImpactUpdate>;
    delete raw.attachments;
    const i = toImpactUpdate(raw as RawImpactUpdate);
    expect(i.attachments).toEqual([]);
  });

  it("converts a list", () => {
    const list = toImpactUpdateList({
      data: [baseRaw],
      meta: { total: 1, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    expect(list.data[0]._id).toBe("i1");
  });
});
