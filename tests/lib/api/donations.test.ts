import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { donationsApi } from "@/lib/api/donations";
import { setTokenProvider } from "@/lib/api/client";

const BASE = "https://api.test";

const rawDonation = {
  _id: "d1",
  campaignId: { _id: "c1" },
  amount: "10000",
  currency: "ETB",
  paymentMethod: "chapa",
  status: "pending",
  requiresManualReview: false,
  isAnonymous: false,
  createdBy: "u1",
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
afterEach(() => {
  server.resetHandlers();
  setTokenProvider(null);
});
afterAll(() => server.close());

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", BASE);
});

describe("donationsApi", () => {
  it("creates a guest donation without an auth header", async () => {
    let auth: string | null = null;
    let body: unknown = null;
    server.use(
      http.post(`${BASE}/donations`, async ({ request }) => {
        auth = request.headers.get("authorization");
        body = await request.json();
        return HttpResponse.json(
          {
            donation: rawDonation,
            checkout: { checkoutUrl: "https://pay.example.com/1", gateway: "chapa" },
          },
          { status: 201 },
        );
      }),
    );
    setTokenProvider(async () => "tok");

    const res = await donationsApi.create(
      { campaignId: "c1", amount: 10000, paymentMethod: "chapa" },
      { skipAuth: true },
    );
    expect(auth).toBeNull();
    expect(body).toMatchObject({ campaignId: "c1", amount: 10000, paymentMethod: "chapa" });
    expect(res.checkout?.gateway).toBe("chapa");
    expect(res.donation.campaignId).toBe("c1");
  });

  it("creates a signed-in donation with the auth header", async () => {
    let auth: string | null = null;
    server.use(
      http.post(`${BASE}/donations`, ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json({ donation: rawDonation }, { status: 201 });
      }),
    );
    setTokenProvider(async () => "tok");

    await donationsApi.create({ campaignId: "c1", amount: 10000, paymentMethod: "chapa" });
    expect(auth).toBe("Bearer tok");
  });

  it("fetches donations for a campaign", async () => {
    server.use(
      http.get(`${BASE}/donations/campaign/:id`, () =>
        HttpResponse.json({ data: [rawDonation], meta: pageMeta }),
      ),
    );
    const res = await donationsApi.forCampaign("c1", { page: 1, limit: 50 });
    expect(res.data[0].amount).toBe(10_000);
  });

  it("fetches my donations with status filter", async () => {
    let url = "";
    server.use(
      http.get(`${BASE}/donations/me`, ({ request }) => {
        url = request.url;
        return HttpResponse.json({ data: [rawDonation], meta: pageMeta });
      }),
    );
    await donationsApi.mine({ page: 1, limit: 20, status: "completed" });
    expect(url).toContain("status=completed");
  });

  it("fetches the review queue", async () => {
    server.use(
      http.get(`${BASE}/donations/review-queue`, () =>
        HttpResponse.json({ data: [rawDonation], meta: pageMeta }),
      ),
    );
    const res = await donationsApi.reviewQueue();
    expect(res.data).toHaveLength(1);
  });

  it("gets and reviews a donation", async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${BASE}/donations/:id`, ({ request }) => {
        seen.push(`GET ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawDonation);
      }),
    );
    server.use(
      http.patch(`${BASE}/donations/:id/review`, async ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawDonation, status: "completed" });
      }),
    );

    await donationsApi.get("d1");
    const reviewed = await donationsApi.review("d1", { approve: true, note: "ok" });
    expect(seen).toEqual(["GET /donations/d1", "PATCH /donations/d1/review"]);
    expect(reviewed.status).toBe("completed");
  });

  it("reviews only with a valid body", async () => {
    expect(() =>
      donationsApi.review("d1", { approve: "yes" } as unknown as { approve: boolean }),
    ).toThrow();
  });

  it("refunds and removes a donation", async () => {
    const seen: string[] = [];
    server.use(
      http.post(`${BASE}/donations/:id/refund`, ({ request }) => {
        seen.push(`POST ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawDonation, status: "refunded" });
      }),
    );
    server.use(
      http.delete(`${BASE}/donations/:id`, ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        return HttpResponse.json({});
      }),
    );

    const refunded = await donationsApi.refund("d1");
    expect(refunded.status).toBe("refunded");
    await donationsApi.remove("d1");
    expect(seen).toEqual(["POST /donations/d1/refund", "DELETE /donations/d1"]);
  });
});
