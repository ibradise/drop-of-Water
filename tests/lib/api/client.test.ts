import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { ApiError, api, apiFetch, setTokenProvider } from "@/lib/api/client";

const BASE = "https://api.test";

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  setTokenProvider(null);
});
afterAll(() => server.close());

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", `${BASE}/`);
});

describe("ApiError", () => {
  it("joins array messages and exposes status flags", () => {
    const err = new ApiError(400, ["Bad title", "Bad budget"], { error: "BadRequest" });
    expect(err.message).toBe("Bad title, Bad budget");
    expect(err.messages).toEqual(["Bad title", "Bad budget"]);
    expect(err.error).toBe("BadRequest");
    expect(err.isValidation).toBe(true);
    expect(err.isUnauthorized).toBe(false);
  });

  it("sets all status flags correctly", () => {
    expect(new ApiError(401, "x").isUnauthorized).toBe(true);
    expect(new ApiError(403, "x").isForbidden).toBe(true);
    expect(new ApiError(404, "x").isNotFound).toBe(true);
    expect(new ApiError(409, "x").isConflict).toBe(true);
  });
});

describe("apiFetch", () => {
  it("builds URL and serializes query params", async () => {
    let seenUrl = "";
    server.use(
      http.get(`${BASE}/items`, ({ request }) => {
        seenUrl = request.url;
        return HttpResponse.json({ ok: true });
      }),
    );

    await api.get("/items", {
      query: {
        page: 2,
        status: "active",
        empty: "",
        missing: undefined,
        flag: true,
        tags: ["a", "b"],
      },
    });

    const url = new URL(seenUrl);
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("status")).toBe("active");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
    expect(url.searchParams.get("flag")).toBe("true");
    expect(url.searchParams.getAll("tags")).toEqual(["a", "b"]);
  });

  it("sends the auth token and skips it when skipAuth is true", async () => {
    let authHeader: string | null = null;
    server.use(
      http.get(`${BASE}/secure`, ({ request }) => {
        authHeader = request.headers.get("authorization");
        return HttpResponse.json({});
      }),
    );
    setTokenProvider(async () => "tok-123");

    await api.get("/secure");
    expect(authHeader).toBe("Bearer tok-123");

    await api.get("/secure", { skipAuth: true });
    expect(authHeader).toBeNull();
  });

  it("sends JSON bodies for POST and PATCH", async () => {
    let method = "";
    let body: unknown = null;
    server.use(
      http.post(`${BASE}/items`, async ({ request }) => {
        method = request.method;
        body = await request.json();
        return HttpResponse.json({ id: "1" }, { status: 201 });
      }),
    );

    const res = await api.post<{ id: string }>("/items", { title: "Hi" });
    expect(method).toBe("POST");
    expect(body).toEqual({ title: "Hi" });
    expect(res).toEqual({ id: "1" });
  });

  it("throws ApiError with backend message on failure", async () => {
    server.use(
      http.get(`${BASE}/fail`, () => HttpResponse.json({ message: ["Nope"] }, { status: 403 })),
    );

    await expect(api.get("/fail")).rejects.toMatchObject({
      statusCode: 403,
      message: "Nope",
    });
  });

  it("throws ApiError for plain text errors", async () => {
    server.use(
      http.get(`${BASE}/text`, () => new HttpResponse("Server exploded", { status: 500 })),
    );

    const err = await api.get("/text").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).statusCode).toBe(500);
    expect((err as ApiError).payload).toBe("Server exploded");
  });

  it("returns undefined for an empty successful body", async () => {
    server.use(http.delete(`${BASE}/items/1`, () => new HttpResponse(null, { status: 204 })));
    await expect(api.delete("/items/1")).resolves.toBeUndefined();
  });

  it("throws when the API URL is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    await expect(apiFetch("/x")).rejects.toBeInstanceOf(ApiError);
  });
});
