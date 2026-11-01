import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
const MOCK_ENABLED = process.env.NEXT_PUBLIC_API_MOCK === "true";

const PUBLIC_PROJECT_STATUSES = new Set(["fundable", "funded", "in_progress", "completed"]);
const PUBLIC_CAMPAIGN_STATUSES = new Set(["active"]);

function asItems(payload: unknown): Record<string, unknown>[] {
  if (!payload || typeof payload !== "object") return [];
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];
  return data.filter(
    (item): item is Record<string, unknown> => item !== null && typeof item === "object",
  );
}

async function fetchCollection(path: string): Promise<Record<string, unknown>[]> {
  if (!API_URL || MOCK_ENABLED) return [];
  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return [];
    return asItems(await response.json());
  } catch {
    // A sitemap must never fail a request: fall back to the static routes.
    return [];
  }
}

function idOf(item: Record<string, unknown>): string {
  return typeof item._id === "string" ? item._id : "";
}

function statusOf(item: Record<string, unknown>): string {
  return typeof item.status === "string" ? item.status : "";
}

function lastModifiedOf(item: Record<string, unknown>): Date | undefined {
  if (typeof item.updatedAt !== "string") return undefined;
  const date = new Date(item.updatedAt);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, campaigns] = await Promise.all([
    fetchCollection("/projects?limit=100"),
    fetchCollection("/campaigns?limit=100"),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/projects`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/campaigns`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/certificates`, changeFrequency: "monthly", priority: 0.4 },
  ];

  const projectRoutes: MetadataRoute.Sitemap = projects
    .filter((item) => PUBLIC_PROJECT_STATUSES.has(statusOf(item)))
    .map((item) => {
      const id = idOf(item);
      if (!id) return null;
      return {
        url: `${SITE_URL}/projects/${id}`,
        lastModified: lastModifiedOf(item),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const campaignRoutes: MetadataRoute.Sitemap = campaigns
    .filter((item) => PUBLIC_CAMPAIGN_STATUSES.has(statusOf(item)))
    .map((item) => {
      const id = idOf(item);
      if (!id) return null;
      return {
        url: `${SITE_URL}/campaigns/${id}`,
        lastModified: lastModifiedOf(item),
        changeFrequency: "daily" as const,
        priority: 0.8,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  return [...staticRoutes, ...projectRoutes, ...campaignRoutes];
}
