import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { certificatesApi } from "@/lib/api/certificates";
import { notificationsApi } from "@/lib/api/notifications";
import { sponsorshipsApi } from "@/lib/api/sponsorships";

const BASE = "https://api.test";
const pageMeta = {
  total: 1,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

const rawCertificate = {
  id: "cert1",
  type: "fundraising",
  title: "Bronze fundraiser",
  description: "Thank you",
  badgeLevel: "bronze",
  recipient: { id: "u1", name: "Test Donor" },
  totalAmount: 1000,
  totalHours: 0,
  currency: "ETB",
  relatedCampaignIds: ["c1"],
  certificateCode: "ABC123",
  isPublic: true,
  issuedAt: "2026-01-01T00:00:00.000Z",
  version: 1,
  supersededAt: null,
};

const rawSponsorship = {
  _id: "s1",
  campaignId: { _id: "c1" },
  corporateName: "Acme",
  amount: "500000",
  currency: "ETB",
  type: "matching",
  isActive: true,
  createdBy: "u1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", BASE);
});

describe("certificatesApi", () => {
  it("lists mine, generates, fetches by code, and sets visibility", async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${BASE}/certificates/me`, ({ request }) => {
        seen.push(`GET ${new URL(request.url).pathname}${new URL(request.url).search}`);
        return HttpResponse.json({ data: [rawCertificate], meta: pageMeta });
      }),
      http.post(`${BASE}/certificates/generate`, ({ request }) => {
        seen.push(`POST ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawCertificate, { status: 201 });
      }),
      http.get(`${BASE}/certificates/:code`, ({ request }) => {
        seen.push(`GET ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawCertificate);
      }),
      http.patch(`${BASE}/certificates/:id/visibility`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawCertificate, isPublic: false });
      }),
    );

    expect(
      (await certificatesApi.mine({ page: 1, limit: 10, type: "fundraising" })).data[0].id,
    ).toBe("cert1");
    expect((await certificatesApi.generate({ type: "fundraising" })).id).toBe("cert1");
    expect((await certificatesApi.byCode("ABC123")).certificateCode).toBe("ABC123");
    expect((await certificatesApi.setVisibility("cert1", { isPublic: false })).isPublic).toBe(
      false,
    );

    expect(seen).toEqual([
      "GET /certificates/me?page=1&limit=10&type=fundraising",
      "POST /certificates/generate",
      "GET /certificates/ABC123",
      "PATCH /certificates/cert1/visibility",
    ]);
  });

  it("rejects an invalid generate body", () => {
    expect(() =>
      certificatesApi.generate({ type: "other" } as unknown as { type: "fundraising" }),
    ).toThrow();
  });
});

describe("notificationsApi", () => {
  it("lists notifications, registers, and unregisters a device", async () => {
    const seen: string[] = [];
    let deletedBody: unknown = null;
    server.use(
      http.get(`${BASE}/notifications/me`, () =>
        HttpResponse.json([
          {
            id: "n1",
            title: "Hi",
            body: "There",
            read: false,
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ]),
      ),
      http.post(`${BASE}/notifications/device-tokens`, ({ request }) => {
        seen.push(`POST ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ok: true });
      }),
      http.delete(`${BASE}/notifications/device-tokens`, async ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        deletedBody = await request.json();
        return HttpResponse.json({});
      }),
    );

    const list = await notificationsApi.mine();
    expect(list[0].id).toBe("n1");
    await notificationsApi.registerDevice("device-token-123");
    await notificationsApi.unregisterDevice("device-token-123");
    expect(seen).toEqual([
      "POST /notifications/device-tokens",
      "DELETE /notifications/device-tokens",
    ]);
    expect(deletedBody).toEqual({ token: "device-token-123" });
  });

  it("rejects an empty device token", () => {
    expect(() => notificationsApi.registerDevice("")).toThrow();
  });
});

describe("sponsorshipsApi", () => {
  it("lists, creates, updates, and removes sponsorships", async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${BASE}/campaigns/:id/sponsorships`, ({ request }) => {
        seen.push(`GET ${new URL(request.url).pathname}`);
        return HttpResponse.json({ data: [rawSponsorship], meta: pageMeta });
      }),
      http.post(`${BASE}/campaigns/:id/sponsorships`, ({ request }) => {
        seen.push(`POST ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawSponsorship, { status: 201 });
      }),
      http.patch(`${BASE}/sponsorships/:id`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawSponsorship, isActive: false });
      }),
      http.delete(`${BASE}/sponsorships/:id`, ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        return HttpResponse.json({});
      }),
    );

    const list = await sponsorshipsApi.listForCampaign("c1");
    expect(list.data[0].campaignId).toBe("c1");
    expect(list.data[0].amount).toBe(500_000);
    await sponsorshipsApi.create("c1", { corporateName: "Acme", type: "matching" });
    expect((await sponsorshipsApi.update("s1", { isActive: false })).isActive).toBe(false);
    await sponsorshipsApi.remove("s1");
    expect(seen).toEqual([
      "GET /campaigns/c1/sponsorships",
      "POST /campaigns/c1/sponsorships",
      "PATCH /sponsorships/s1",
      "DELETE /sponsorships/s1",
    ]);
  });

  it("rejects an invalid create body", () => {
    expect(() => sponsorshipsApi.create("c1", { corporateName: "" })).toThrow();
  });
});
