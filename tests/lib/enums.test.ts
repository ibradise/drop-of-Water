import { describe, expect, it } from "vitest";
import {
  BADGE_LEVELS,
  CAMPAIGN_STATUSES,
  CERTIFICATE_TIERS,
  CERTIFICATE_TYPES,
  DONATION_STATUSES,
  ENTITY_TYPES,
  HIGH_VALUE_DONATION_THRESHOLD,
  IMPACT_UPDATE_STATUSES,
  PAYMENT_METHODS,
  PROJECT_STATUSES,
  ROLE_GROUPS,
  ROLES,
  SPONSORSHIP_TYPES,
  hasAnyRole,
} from "@/lib/enums";

describe("hasAnyRole", () => {
  it("returns true when the user has an allowed role", () => {
    expect(hasAnyRole(["donor", "content_manager"], ROLE_GROUPS.adminDashboard)).toBe(false);
    expect(hasAnyRole(["donor", "system_admin"], ROLE_GROUPS.adminDashboard)).toBe(true);
  });

  it("returns false for empty roles or allowed list", () => {
    expect(hasAnyRole([], ROLE_GROUPS.adminDashboard)).toBe(false);
    expect(hasAnyRole(["donor"], [])).toBe(false);
  });

  it("checks finance access", () => {
    expect(hasAnyRole(["finance_admin"], ROLE_GROUPS.finance)).toBe(true);
    expect(hasAnyRole(["content_manager"], ROLE_GROUPS.finance)).toBe(false);
  });

  it("checks content contributor access", () => {
    expect(hasAnyRole(["content_contributor"], ROLE_GROUPS.contentContributors)).toBe(true);
    expect(hasAnyRole(["donor"], ROLE_GROUPS.contentContributors)).toBe(false);
  });
});

describe("role groups", () => {
  it("only contains valid roles", () => {
    for (const group of Object.values(ROLE_GROUPS)) {
      for (const role of group) {
        expect(ROLES).toContain(role);
      }
    }
  });

  it("keeps campaign managers out of the admin dashboard group", () => {
    for (const role of ROLE_GROUPS.campaignManagers) {
      if (role === "program_director" || role === "system_admin") continue;
      expect(ROLE_GROUPS.adminDashboard).not.toContain(role);
    }
  });
});

describe("constants", () => {
  it("has the expected enums", () => {
    expect(ROLES).toHaveLength(11);
    expect(ENTITY_TYPES).toContain("individual");
    expect(PROJECT_STATUSES).toContain("fundable");
    expect(CAMPAIGN_STATUSES).toContain("pending_approval");
    expect(DONATION_STATUSES).toContain("manual_review");
    expect(IMPACT_UPDATE_STATUSES).toContain("submitted");
    expect(SPONSORSHIP_TYPES).toContain("matching");
    expect(CERTIFICATE_TYPES).toEqual(["fundraising", "volunteer_time"]);
    expect(BADGE_LEVELS).toContain("champion");
    expect(PAYMENT_METHODS).toContain("chapa");
  });

  it("has the high value threshold in smallest units (5000 ETB)", () => {
    expect(HIGH_VALUE_DONATION_THRESHOLD).toBe(500_000);
  });

  it("has ascending certificate tiers", () => {
    const t = CERTIFICATE_TIERS.fundraising;
    expect(t.bronze).toBeLessThan(t.silver);
    expect(t.silver).toBeLessThan(t.gold);
    expect(t.gold).toBeLessThan(t.champion);
  });
});
