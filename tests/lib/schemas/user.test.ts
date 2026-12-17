import { describe, expect, it } from "vitest";
import {
  adminUpdateUserSchema,
  registerUserSchema,
  updateMeSchema,
  userListFiltersSchema,
} from "@/lib/schemas/user";

describe("registerUserSchema", () => {
  it("accepts a valid registration without roles", () => {
    const out = registerUserSchema.parse({ name: "Test Donor", phoneNumber: "+251911111111" });
    expect(out.name).toBe("Test Donor");
  });

  it("rejects a short name or bad phone", () => {
    expect(() => registerUserSchema.parse({ name: "A", phoneNumber: "+251911111111" })).toThrow();
    expect(() => registerUserSchema.parse({ name: "Test Donor", phoneNumber: "123" })).toThrow();
  });

  it("rejects unknown fields", () => {
    expect(() =>
      registerUserSchema.parse({ name: "Test Donor", phoneNumber: "+251911111111", x: 1 }),
    ).toThrow();
  });
});

describe("updateMeSchema", () => {
  it("accepts profile updates with social links operations", () => {
    const out = updateMeSchema.parse({
      name: "New Name",
      phoneNumber: "+251911111111",
      profile: {
        bio: "Hello",
        socialLinks: { add: [{ platform: "x", profileUrl: "https://x.com/a", isPrimary: true }] },
      },
    });
    expect(out.profile?.socialLinks?.add).toHaveLength(1);
  });

  it("rejects an invalid social URL", () => {
    expect(() =>
      updateMeSchema.parse({
        phoneNumber: "+251911111111",
        profile: { socialLinks: { add: [{ platform: "x", profileUrl: "bad", isPrimary: true }] } },
      }),
    ).toThrow();
  });
});

describe("adminUpdateUserSchema", () => {
  it("accepts role changes", () => {
    const out = adminUpdateUserSchema.parse({ roles: ["content_manager"], isVerified: true });
    expect(out.roles).toEqual(["content_manager"]);
  });

  it("rejects an unknown role", () => {
    expect(() => adminUpdateUserSchema.parse({ roles: ["super_admin"] })).toThrow();
  });
});

describe("userListFiltersSchema", () => {
  it("accepts valid filters", () => {
    expect(userListFiltersSchema.parse({ role: "donor", page: 2, limit: 50 }).page).toBe(2);
  });

  it("rejects page 0 and limit above 100", () => {
    expect(() => userListFiltersSchema.parse({ page: 0 })).toThrow();
    expect(() => userListFiltersSchema.parse({ limit: 101 })).toThrow();
  });
});
