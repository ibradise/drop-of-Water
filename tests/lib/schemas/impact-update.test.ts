import { describe, expect, it } from "vitest";
import {
  createImpactUpdateSchema,
  rejectImpactUpdateSchema,
  updateImpactUpdateSchema,
} from "@/lib/schemas/impact-update";

describe("createImpactUpdateSchema", () => {
  it("accepts a valid update", () => {
    const out = createImpactUpdateSchema.parse({
      projectId: "p1",
      title: "Water is flowing",
      content: "The borehole is complete.",
    });
    expect(out.projectId).toBe("p1");
  });

  it("rejects missing content and too many attachments", () => {
    expect(() => createImpactUpdateSchema.parse({ projectId: "p1", title: "X" })).toThrow();
    const attachments = Array.from({ length: 21 }, (_, i) => ({
      type: "image" as const,
      url: `https://example.com/${i}.jpg`,
    }));
    expect(() =>
      createImpactUpdateSchema.parse({ projectId: "p1", title: "X", content: "Y", attachments }),
    ).toThrow();
  });

  it("rejects unknown fields", () => {
    expect(() =>
      createImpactUpdateSchema.parse({ projectId: "p1", title: "X", content: "Y", nope: 1 }),
    ).toThrow();
  });
});

describe("updateImpactUpdateSchema", () => {
  it("allows partial updates", () => {
    expect(updateImpactUpdateSchema.parse({ title: "New" }).title).toBe("New");
  });

  it("rejects an invalid attachment type", () => {
    expect(() =>
      updateImpactUpdateSchema.parse({
        attachments: [{ type: "exe", url: "https://example.com/a" }],
      }),
    ).toThrow();
  });
});

describe("rejectImpactUpdateSchema", () => {
  it("accepts a reason or empty body", () => {
    expect(rejectImpactUpdateSchema.parse({}).reason).toBeUndefined();
    expect(rejectImpactUpdateSchema.parse({ reason: "Needs a photo" }).reason).toBe(
      "Needs a photo",
    );
  });
});
