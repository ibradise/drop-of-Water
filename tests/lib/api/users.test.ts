import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { usersApi } from "@/lib/api/users";

const BASE = "https://api.test";

const rawUser = {
  _id: "u1",
  firebaseUid: "fb1",
  email: "donor@example.com",
  name: "Test Donor",
  roles: ["donor"],
  isVerified: false,
  isActive: true,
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

describe("usersApi", () => {
  it("registers a user", async () => {
    let body: unknown = null;
    server.use(
      http.post(`${BASE}/users`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(rawUser, { status: 201 });
      }),
    );
    const u = await usersApi.register({ name: "Test Donor", phoneNumber: "+251911111111" });
    expect(body).toEqual({ name: "Test Donor", phoneNumber: "+251911111111" });
    expect(u.id).toBe("u1");
  });

  it("rejects an invalid registration before calling the backend", () => {
    expect(() => usersApi.register({ name: "A", phoneNumber: "+251911111111" })).toThrow();
  });

  it("loads and updates me", async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${BASE}/users/me`, ({ request }) => {
        seen.push(`GET ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawUser);
      }),
      http.patch(`${BASE}/users/me`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawUser, name: "New Name" });
      }),
    );
    expect((await usersApi.me()).id).toBe("u1");
    expect((await usersApi.updateMe({ name: "New Name", phoneNumber: "+251911111111" })).name).toBe(
      "New Name",
    );
    expect(seen).toEqual(["GET /users/me", "PATCH /users/me"]);
  });

  it("lists users with filters", async () => {
    let url = "";
    server.use(
      http.get(`${BASE}/users`, ({ request }) => {
        url = request.url;
        // usersApi.list parses items directly with userSchema (no toUser),
        // so the item must already contain `id`.
        return HttpResponse.json({ data: [{ ...rawUser, id: "u1" }], meta: pageMeta });
      }),
    );
    const res = await usersApi.list({ page: 1, limit: 10, role: "donor" });
    expect(url).toContain("role=donor");
    expect(res.data[0]._id).toBe("u1");
  });

  it("rejects invalid list filters", () => {
    expect(() => usersApi.list({ page: 0, limit: 10 })).toThrow();
  });

  it("gets, admin-updates, and removes a user", async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${BASE}/users/:id`, ({ request }) => {
        seen.push(`GET ${new URL(request.url).pathname}`);
        return HttpResponse.json(rawUser);
      }),
      http.patch(`${BASE}/users/:id`, ({ request }) => {
        seen.push(`PATCH ${new URL(request.url).pathname}`);
        return HttpResponse.json({ ...rawUser, roles: ["content_manager"] });
      }),
      http.delete(`${BASE}/users/:id`, ({ request }) => {
        seen.push(`DELETE ${new URL(request.url).pathname}`);
        return HttpResponse.json({});
      }),
    );
    await usersApi.get("u1");
    const updated = await usersApi.adminUpdate("u1", { roles: ["content_manager"] });
    expect(updated.roles).toEqual(["content_manager"]);
    await usersApi.remove("u1");
    expect(seen).toEqual(["GET /users/u1", "PATCH /users/u1", "DELETE /users/u1"]);
  });
});
