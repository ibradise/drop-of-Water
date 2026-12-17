import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { adminApi } from "@/lib/api/admin";

const BASE = "https://api.test";

const pageMeta = {
  total: 1,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

const rawDonation = {
  _id: "d1",
  campaignId: "c1",
  amount: "10000",
  currency: "ETB",
  paymentMethod: "chapa",
  status: "pending",
  requiresManualReview: false,
  isAnonymous: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const rawUpdate = {
  _id: "i1",
  projectId: "p1",
  authorId: "u1",
  title: "Update",
  content: "Done.",
  attachments: [],
  status: "submitted",
  updatedBy: "u1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const summary = {
  projects: {
    total: "5",
    byStatus: { fundable: "2" },
    totalBudget: 1000.9,
    totalFunding: "not-a-number",
    estimatedPeopleServed: 100,
    beneficiaries: 50,
  },
  campaigns: {
    total: 4,
    byStatus: { active: 3 },
    pendingApproval: 1,
    active: 3,
    totalGoalAmount: 5000,
    totalRaisedAmount: 2000,
    goalCompletionPercent: 40,
  },
  donations: {
    total: 10,
    byStatus: { completed: 8 },
    pendingManualReview: 1,
    completedCount: 8,
    totalRaised: 2000,
    totalDrops: 200,
    averageDonation: 250,
    totalRefunded: 0,
  },
  impactUpdates: { total: 3, byStatus: { published: 2 }, pendingApproval: 1, published: 2 },
  users: { total: 20, active: 18 },
  generatedAt: "2026-01-01T00:00:00.000Z",
};

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", BASE);
});

describe("adminApi", () => {
  it("parses the dashboard summary and normalizes aggregates", async () => {
    server.use(http.get(`${BASE}/admin/dashboard/summary`, () => HttpResponse.json(summary)));
    const data = await adminApi.dashboardSummary();
    expect(data.projects.total).toBe(5);
    expect(data.projects.totalBudget).toBe(1000);
    expect(data.projects.totalFunding).toBe(0);
    expect(data.donations.total).toBe(10);
  });

  it("loads the review queue", async () => {
    server.use(
      http.get(`${BASE}/admin/review-queue`, () =>
        HttpResponse.json({
          donations: { data: [rawDonation], meta: pageMeta },
          impactUpdates: { data: [rawUpdate], meta: pageMeta },
        }),
      ),
    );
    const queue = await adminApi.reviewQueue();
    expect(queue.donations.data).toHaveLength(1);
    expect(queue.impactUpdates.data).toHaveLength(1);
  });

  it("lists admin projects, campaigns, donations, and pending updates", async () => {
    const rawProject = {
      _id: "p1",
      title: "P",
      budget: 1,
      currency: "ETB",
      currentFunding: 0,
      costBreakdown: [],
      status: "fundable",
      milestones: [],
      photos: [],
      proofOfImpact: [],
      createdBy: "u1",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const rawCampaign = {
      _id: "c1",
      projectId: "p1",
      title: "C",
      goalAmount: 1,
      currentAmount: 0,
      currency: "ETB",
      status: "active",
      joinable: true,
      participants: [],
      photos: [],
      createdBy: "u1",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    server.use(
      http.get(`${BASE}/admin/projects`, () =>
        HttpResponse.json({ data: [rawProject], meta: pageMeta }),
      ),
      http.get(`${BASE}/admin/campaigns`, () =>
        HttpResponse.json({ data: [rawCampaign], meta: pageMeta }),
      ),
      http.get(`${BASE}/admin/donations`, () =>
        HttpResponse.json({ data: [rawDonation], meta: pageMeta }),
      ),
      http.get(`${BASE}/admin/impact-updates/pending`, () =>
        HttpResponse.json({ data: [rawUpdate], meta: pageMeta }),
      ),
    );
    expect((await adminApi.projects()).data).toHaveLength(1);
    expect((await adminApi.campaigns()).data).toHaveLength(1);
    expect((await adminApi.donations({ highValue: true })).data).toHaveLength(1);
    expect((await adminApi.pendingImpactUpdates()).data).toHaveLength(1);
  });

  it("reviews a donation and approves an impact update", async () => {
    const seen: string[] = [];
    server.use(
      http.patch(`${BASE}/admin/donations/:id/review`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawDonation, status: "completed" });
      }),
      http.patch(`${BASE}/admin/impact-updates/:id/approve`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawUpdate, status: "published" });
      }),
    );
    expect((await adminApi.reviewDonation("d1", { approve: true })).status).toBe("completed");
    expect((await adminApi.approveImpactUpdate("i1", {})).status).toBe("published");
    expect(seen).toEqual([
      "PATCH /admin/donations/d1/review",
      "PATCH /admin/impact-updates/i1/approve",
    ]);
  });

  it("rejects an invalid review body", () => {
    expect(() =>
      adminApi.reviewDonation("d1", { approve: "yes" } as unknown as { approve: boolean }),
    ).toThrow();
  });

  // Known critical bug from the audit: adminApi.rejectImpactUpdate calls
  // PATCH /admin/impact-updates/:id/reject, which is not in API.md.
  // The documented path is PATCH /impact-updates/:id/reject. Fix in the critical task.
  it.todo("rejects an impact update on the documented /impact-updates/:id/reject path");
});
