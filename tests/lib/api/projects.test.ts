import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { projectsApi } from "@/lib/api/projects";

const BASE = "https://api.test";

const rawProject = {
  _id: "p1",
  title: "Borehole",
  budget: "2500000",
  currency: "ETB",
  currentFunding: "0",
  costBreakdown: [],
  status: "fundable",
  milestones: [],
  photos: [],
  proofOfImpact: [],
  createdBy: { _id: "u1", email: "a@b.com", name: "A", roles: ["system_admin"], id: "u1" },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const pageMeta = {
  total: 1,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", BASE);
});

describe("projectsApi", () => {
  it("lists and gets projects", async () => {
    server.use(
      http.get(`${BASE}/projects`, () => HttpResponse.json({ data: [rawProject], meta: pageMeta })),
      http.get(`${BASE}/projects/fundable`, () =>
        HttpResponse.json({ data: [rawProject], meta: pageMeta }),
      ),
      http.get(`${BASE}/projects/:id`, () => HttpResponse.json(rawProject)),
    );

    expect((await projectsApi.list()).data[0].budget).toBe(2_500_000);
    expect((await projectsApi.fundable()).data).toHaveLength(1);
    expect((await projectsApi.get("p1"))._id).toBe("p1");
  });

  it("creates a project", async () => {
    let body: unknown = null;
    server.use(
      http.post(`${BASE}/projects`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(rawProject, { status: 201 });
      }),
    );
    const p = await projectsApi.create({ title: "Borehole", budget: 2_500_000, currency: "ETB" });
    expect(body).toMatchObject({ title: "Borehole", budget: 2_500_000, currency: "ETB" });
    expect(p._id).toBe("p1");
  });

  it("wraps sub-resource bodies in { items: [...] }", async () => {
    const bodies: Record<string, unknown> = {};
    server.use(
      http.post(`${BASE}/projects/:id/milestones`, async ({ request }) => {
        bodies.milestones = await request.json();
        return HttpResponse.json(rawProject);
      }),
      http.post(`${BASE}/projects/:id/cost-items`, async ({ request }) => {
        bodies.costItems = await request.json();
        return HttpResponse.json(rawProject);
      }),
      http.post(`${BASE}/projects/:id/photos`, async ({ request }) => {
        bodies.photos = await request.json();
        return HttpResponse.json(rawProject);
      }),
      http.post(`${BASE}/projects/:id/proofs`, async ({ request }) => {
        bodies.proofs = await request.json();
        return HttpResponse.json(rawProject);
      }),
    );

    await projectsApi.addMilestones("p1", { title: "Start", status: "pending" });
    await projectsApi.addCostItems("p1", [{ item: "Cement", amount: 100 }]);
    await projectsApi.addPhotos("p1", ["https://example.com/a.jpg"]);
    await projectsApi.addProofs("p1", { type: "image", url: "https://example.com/p.jpg" });

    expect(bodies.milestones).toEqual({ items: [{ title: "Start", status: "pending" }] });
    expect(bodies.costItems).toEqual({ items: [{ item: "Cement", amount: 100 }] });
    expect(bodies.photos).toEqual({ items: ["https://example.com/a.jpg"] });
    expect(bodies.proofs).toEqual({
      items: [{ type: "image", url: "https://example.com/p.jpg" }],
    });
  });

  it("keeps an already wrapped body as is", async () => {
    let body: unknown = null;
    server.use(
      http.post(`${BASE}/projects/:id/milestones`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(rawProject);
      }),
    );
    await projectsApi.addMilestones("p1", { items: [{ title: "Start", status: "pending" }] });
    expect(body).toEqual({ items: [{ title: "Start", status: "pending" }] });
  });

  it("updates and removes a project", async () => {
    const seen: string[] = [];
    server.use(
      http.patch(`${BASE}/projects/:id`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawProject);
      }),
      http.delete(`${BASE}/projects/:id`, ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawProject);
      }),
    );
    await projectsApi.update("p1", { status: "in_progress" });
    await projectsApi.remove("p1");
    expect(seen).toEqual(["PATCH /projects/p1", "DELETE /projects/p1"]);
  });

  it("removes sub-resources with the right paths and query", async () => {
    const seen: string[] = [];
    server.use(
      http.patch(`${BASE}/projects/:id/milestones/:mid`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawProject);
      }),
      http.delete(`${BASE}/projects/:id/milestones/:mid`, ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawProject);
      }),
      http.delete(`${BASE}/projects/:id/cost-items/:cid`, ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawProject);
      }),
      http.delete(`${BASE}/projects/:id/photos`, ({ request }) => {
        const u = new URL(request.url);
        seen.push(`DELETE ${u.pathname}${u.search}`);
        return HttpResponse.json(rawProject);
      }),
      http.delete(`${BASE}/projects/:id/proofs/:pid`, ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawProject);
      }),
    );

    await projectsApi.updateMilestone("p1", "m1", { status: "completed" });
    await projectsApi.removeMilestone("p1", "m1");
    await projectsApi.removeCostItem("p1", "ci1");
    await projectsApi.removePhoto("p1", 2);
    await projectsApi.removeProof("p1", "pr1");

    expect(seen).toEqual([
      "PATCH /projects/p1/milestones/m1",
      "DELETE /projects/p1/milestones/m1",
      "DELETE /projects/p1/cost-items/ci1",
      "DELETE /projects/p1/photos?index=2",
      "DELETE /projects/p1/proofs/pr1",
    ]);
  });
});
