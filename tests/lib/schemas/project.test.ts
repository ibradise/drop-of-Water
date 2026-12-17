import { describe, expect, it } from "vitest";
import { createProjectSchema, updateProjectSchema } from "@/lib/schemas/project";

describe("createProjectSchema", () => {
  it("accepts a valid project and parses the budget", () => {
    const out = createProjectSchema.parse({ title: "Borehole", budget: "250000" });
    expect(out.budget).toBe(250_000);
  });

  it("rejects an empty title", () => {
    expect(() => createProjectSchema.parse({ title: "", budget: 100 })).toThrow();
  });

  it("rejects unknown fields", () => {
    expect(() => createProjectSchema.parse({ title: "OK", budget: 1, foo: "bar" })).toThrow();
  });

  it("rejects out-of-range coordinates", () => {
    expect(() =>
      createProjectSchema.parse({ title: "OK", budget: 1, location: { lat: 100, lng: 0 } }),
    ).toThrow();
  });

  it("rejects an invalid cost item amount", () => {
    expect(() =>
      createProjectSchema.parse({
        title: "OK",
        budget: 1,
        costBreakdown: [{ item: "Cement", amount: 1.5 }],
      }),
    ).toThrow();
  });

  // Known gap from the audit: decimal strings pass `parseFloat` and fail the backend.
  it.todo("rejects a decimal budget string like '100.5'");
});

describe("updateProjectSchema", () => {
  it("allows partial updates including status", () => {
    const out = updateProjectSchema.parse({ status: "in_progress" });
    expect(out.status).toBe("in_progress");
  });

  it("rejects an invalid status", () => {
    expect(() => updateProjectSchema.parse({ status: "done" })).toThrow();
  });
});
