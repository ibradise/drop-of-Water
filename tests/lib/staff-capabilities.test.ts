import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useStaffCapabilities } from "@/lib/staff-capabilities";
import { useAuth } from "@/lib/auth/context";

vi.mock("@/lib/auth/context", () => ({
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

function mockRoles(roles: string[] | null) {
  if (roles === null) {
    mockedUseAuth.mockReturnValue({
      state: { status: "unauthenticated" },
    } as unknown as ReturnType<typeof useAuth>);
    return;
  }
  mockedUseAuth.mockReturnValue({
    state: {
      status: "authenticated",
      firebaseUser: {},
      user: { roles },
    },
  } as unknown as ReturnType<typeof useAuth>);
}

describe("useStaffCapabilities", () => {
  it("gives no capabilities when unauthenticated", () => {
    mockRoles(null);
    const { result } = renderHook(() => useStaffCapabilities());
    expect(result.current.isStaff).toBe(false);
    expect(result.current.isFinance).toBe(false);
    expect(result.current.isContentManager).toBe(false);
  });

  it("gives no capabilities to a plain donor", () => {
    mockRoles(["donor"]);
    const { result } = renderHook(() => useStaffCapabilities());
    expect(Object.values(result.current).every((v) => v === false)).toBe(true);
  });

  it("gives system admin all capabilities", () => {
    mockRoles(["system_admin"]);
    const { result } = renderHook(() => useStaffCapabilities());
    expect(Object.values(result.current).every((v) => v === true)).toBe(true);
  });

  it("separates content managers from finance and project managers", () => {
    mockRoles(["content_manager"]);
    const { result } = renderHook(() => useStaffCapabilities());
    expect(result.current.isContentManager).toBe(true);
    expect(result.current.isCampaignManager).toBe(true);
    expect(result.current.isFinance).toBe(false);
    expect(result.current.isProjectManager).toBe(false);
    expect(result.current.isStaff).toBe(false);
  });

  it("gives finance admins finance and staff access", () => {
    mockRoles(["finance_admin"]);
    const { result } = renderHook(() => useStaffCapabilities());
    expect(result.current.isFinance).toBe(true);
    expect(result.current.isStaff).toBe(true);
    expect(result.current.isContentManager).toBe(false);
  });
});
