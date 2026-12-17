import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { campaignsApi } from "@/lib/api/campaigns";

const BASE = "https://api.test";

const rawCampaign = {
  _id: "c1",
  projectId: {
    _id: "p1",
    title: "P",
    budget: 1,
    currency: "ETB",
    currentFunding: 0,
    status: "fundable",
    id: "p1",
  },
  title: "Clean water",
  goalAmount: "100000",
  currentAmount: "25000",
  currency: "ETB",
  status: "active",
  joinable: true,
  participants: [],
  photos: [],
  createdBy: { _id: "u1", email: "a@b.com", name: "A", roles: ["donor"], id: "u1" },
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

describe("campaignsApi", () => {
  it("lists campaigns and transforms raw refs", async () => {
    let url = "";
    server.use(
      http.get(`${BASE}/campaigns`, ({ request }) => {
        url = request.url;
        return HttpResponse.json({ data: [rawCampaign], meta: pageMeta });
      }),
    );

    const res = await campaignsApi.list({ page: 1, limit: 10, status: "active" });
    expect(url).toContain("status=active");
    expect(res.data[0].projectId).toBe("p1");
    expect(res.data[0].goalAmount).toBe(100_000);
    expect(res.data[0].createdBy).toBe("u1");
  });

  it("fetches active campaigns", async () => {
    server.use(
      http.get(`${BASE}/campaigns/active`, () =>
        HttpResponse.json({ data: [rawCampaign], meta: pageMeta }),
      ),
    );
    const res = await campaignsApi.active();
    expect(res.data).toHaveLength(1);
  });

  it("fetches campaigns by project", async () => {
    let path = "";
    server.use(
      http.get(`${BASE}/campaigns/project/:projectId`, ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json({ data: [rawCampaign], meta: pageMeta });
      }),
    );
    await campaignsApi.byProject("p9");
    expect(path).toBe("/campaigns/project/p9");
  });

  it("gets one campaign with includeSponsorships query", async () => {
    let url = "";
    server.use(
      http.get(`${BASE}/campaigns/:id`, ({ request }) => {
        url = request.url;
        return HttpResponse.json({ ...rawCampaign, sponsorships: [{ _id: "s1" }] });
      }),
    );

    const c = await campaignsApi.get("c1", true);
    expect(url).toContain("includeSponsorships=true");
    expect(c.sponsorships).toHaveLength(1);
  });

  it("creates a campaign after validation", async () => {
    let body: unknown = null;
    server.use(
      http.post(`${BASE}/campaigns`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(rawCampaign, { status: 201 });
      }),
    );

    const c = await campaignsApi.create({
      projectId: "p1",
      title: "Clean water",
      goalAmount: 100_000,
      currency: "ETB",
    });
    expect(body).toMatchObject({ projectId: "p1", title: "Clean water", goalAmount: 100_000 });
    expect(c._id).toBe("c1");
  });

  it("rejects an invalid create body before calling the backend", async () => {
    expect(() => campaignsApi.create({ projectId: "", title: "", goalAmount: 1 })).toThrow();
  });

  it("updates a campaign", async () => {
    let method = "";
    server.use(
      http.patch(`${BASE}/campaigns/:id`, ({ request }) => {
        method = request.method;
        return HttpResponse.json(rawCampaign);
      }),
    );
    const c = await campaignsApi.update("c1", { title: "New" });
    expect(method).toBe("PATCH");
    expect(c._id).toBe("c1");
  });

  it("calls action endpoints with the right paths", async () => {
    const seen: string[] = [];
    server.use(
      http.post(`${BASE}/campaigns/:id/:action`, ({ request }) => {
        seen.push(new URL(request.url).pathname + new URL(request.url).search);
        return HttpResponse.json({});
      }),
    );
    server.use(
      http.delete(`${BASE}/campaigns/:id`, ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        return HttpResponse.json({});
      }),
    );

    await campaignsApi.submit("c1");
    await campaignsApi.approve("c1", "u9");
    await campaignsApi.reject("c1");
    await campaignsApi.join("c1", "co_fundraiser");
    await campaignsApi.remove("c1");

    expect(seen).toEqual([
      "/campaigns/c1/submit",
      "/campaigns/c1/approve",
      "/campaigns/c1/reject",
      "/campaigns/c1/join?role=co_fundraiser",
      "DELETE /campaigns/c1",
    ]);
  });
});
