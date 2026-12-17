import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { impactUpdatesApi } from "@/lib/api/impact-updates";

const BASE = "https://api.test";

const rawUpdate = {
  _id: "i1",
  projectId: { _id: "p1" },
  campaignId: null,
  authorId: "u1",
  title: "Water is flowing",
  content: "Done.",
  attachments: [],
  status: "draft",
  updatedBy: "u1",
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

describe("impactUpdatesApi", () => {
  it("lists impact updates and transforms refs", async () => {
    server.use(
      http.get(`${BASE}/impact-updates`, () =>
        HttpResponse.json({ data: [rawUpdate], meta: pageMeta }),
      ),
      http.get(`${BASE}/impact-updates/pending`, () =>
        HttpResponse.json({ data: [rawUpdate], meta: pageMeta }),
      ),
      http.get(`${BASE}/impact-updates/project/:id`, () =>
        HttpResponse.json({ data: [rawUpdate], meta: pageMeta }),
      ),
      http.get(`${BASE}/impact-updates/campaign/:id`, () =>
        HttpResponse.json({ data: [rawUpdate], meta: pageMeta }),
      ),
    );

    const list = await impactUpdatesApi.list({ page: 1, limit: 10, status: "draft" });
    expect(list.data[0].projectId).toBe("p1");
    expect((await impactUpdatesApi.pending()).data).toHaveLength(1);
    expect((await impactUpdatesApi.forProject("p1")).data).toHaveLength(1);
    expect((await impactUpdatesApi.forCampaign("c1")).data).toHaveLength(1);
  });

  it("gets, creates, and updates an update", async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${BASE}/impact-updates/:id`, ({ request }) => {
        seen.push(`GET ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawUpdate);
      }),
      http.post(`${BASE}/impact-updates`, ({ request }) => {
        seen.push(`POST ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawUpdate, { status: 201 });
      }),
      http.patch(`${BASE}/impact-updates/:id`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawUpdate, title: "New" });
      }),
    );

    await impactUpdatesApi.get("i1");
    await impactUpdatesApi.create({ projectId: "p1", title: "Water is flowing", content: "Done." });
    const updated = await impactUpdatesApi.update("i1", { title: "New" });
    expect(updated.title).toBe("New");
    expect(seen).toEqual([
      "GET /impact-updates/i1",
      "POST /impact-updates",
      "PATCH /impact-updates/i1",
    ]);
  });

  it("rejects an invalid create body", () => {
    expect(() => impactUpdatesApi.create({ projectId: "p1", title: "", content: "" })).toThrow();
  });

  it("submits, approves, rejects, and removes with the right paths", async () => {
    const seen: string[] = [];
    server.use(
      http.post(`${BASE}/impact-updates/:id/submit`, ({ request }) => {
        seen.push(`POST ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawUpdate, status: "submitted" });
      }),
      http.patch(`${BASE}/impact-updates/:id/approve`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawUpdate, status: "published" });
      }),
      http.patch(`${BASE}/impact-updates/:id/reject`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawUpdate, status: "rejected" });
      }),
      http.delete(`${BASE}/impact-updates/:id`, ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        return HttpResponse.json({});
      }),
    );

    expect((await impactUpdatesApi.submit("i1")).status).toBe("submitted");
    expect(
      (await impactUpdatesApi.approve("i1", { publishedAt: "2026-01-02T00:00:00.000Z" })).status,
    ).toBe("published");
    expect((await impactUpdatesApi.reject("i1", { reason: "Needs a photo" })).status).toBe(
      "rejected",
    );
    await impactUpdatesApi.remove("i1");

    expect(seen).toEqual([
      "POST /impact-updates/i1/submit",
      "PATCH /impact-updates/i1/approve",
      "PATCH /impact-updates/i1/reject",
      "DELETE /impact-updates/i1",
    ]);
  });

  it("rejects invalid approve/reject bodies", () => {
    expect(() =>
      impactUpdatesApi.approve("i1", { extra: true } as unknown as { publishedAt?: string }),
    ).toThrow();
    expect(() =>
      impactUpdatesApi.reject("i1", { reason: 5 } as unknown as { reason?: string }),
    ).toThrow();
  });
});
