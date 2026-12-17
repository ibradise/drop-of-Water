import { describe, expect, it } from "vitest";
import { toUser, type RawUser } from "@/lib/transformers/user";

const baseRaw: RawUser = {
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

describe("toUser", () => {
  it("adds id from _id and keeps fields", () => {
    const u = toUser(baseRaw);
    expect(u.id).toBe("u1");
    expect(u._id).toBe("u1");
    expect(u.email).toBe("donor@example.com");
    expect(u.roles).toEqual(["donor"]);
    expect(u.phoneNumber).toBeUndefined();
    expect(u.profile).toBeUndefined();
  });

  it("keeps profile and entity type when present", () => {
    const u = toUser({
      ...baseRaw,
      entityType: "university",
      phoneNumber: "+251911111111",
      profile: {
        bio: "Student",
        location: "Addis Ababa",
        socialLinks: [{ platform: "x", profileUrl: "https://x.com/a", isPrimary: true }],
      },
    });
    expect(u.entityType).toBe("university");
    expect(u.phoneNumber).toBe("+251911111111");
    expect(u.profile?.socialLinks).toHaveLength(1);
  });
});
