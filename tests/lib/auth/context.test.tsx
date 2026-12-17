import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/lib/auth/context";
import { usersApi } from "@/lib/api/users";
import { ApiError } from "@/lib/api/client";

const hoisted = vi.hoisted(() => ({
  authCallback: null as null | ((user: unknown) => void),
  signOut: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  isFirebaseConfigured: () => true,
  getFirebaseAuth: () => ({ currentUser: null }),
  getFirebaseMessaging: async () => null,
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: unknown) => void) => {
    hoisted.authCallback = cb;
    return () => {};
  },
  signInWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: hoisted.signOut,
  createUserWithEmailAndPassword: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  GoogleAuthProvider: vi.fn(),
}));

vi.mock("@/lib/api/users", () => ({
  usersApi: { me: vi.fn() },
}));

vi.mock("@/lib/api/notifications", () => ({
  notificationsApi: { registerDevice: vi.fn() },
}));

const mockedMe = vi.mocked(usersApi.me);

const fakeFirebaseUser = {
  uid: "fb1",
  getIdToken: vi.fn().mockResolvedValue("tok"),
};

const dowUser = {
  _id: "u1",
  id: "u1",
  firebaseUid: "fb1",
  email: "donor@example.com",
  name: "Test Donor",
  roles: ["donor"],
  isVerified: false,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function Probe() {
  const { state } = useAuth();
  return (
    <div>
      <span data-testid="status">{state.status}</span>
      {state.status === "authenticated" ? <span data-testid="name">{state.user.name}</span> : null}
    </div>
  );
}

function renderAuth() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  hoisted.authCallback = null;
});

describe("AuthProvider", () => {
  it("becomes unauthenticated when Firebase has no user", async () => {
    renderAuth();
    hoisted.authCallback?.(null);
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"));
  });

  it("loads the DoW profile after sign-in", async () => {
    mockedMe.mockResolvedValue(dowUser as never);
    renderAuth();
    hoisted.authCallback?.(fakeFirebaseUser);
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("authenticated"));
    expect(screen.getByTestId("name")).toHaveTextContent("Test Donor");
  });

  it("moves to onboarding when the backend returns 401", async () => {
    mockedMe.mockRejectedValue(new ApiError(401, "Unauthorized"));
    renderAuth();
    hoisted.authCallback?.(fakeFirebaseUser);
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("needs-onboarding"));
  });

  it("signs out and clears the session", async () => {
    mockedMe.mockResolvedValue(dowUser as never);
    function SignOutProbe() {
      const { state, signOut } = useAuth();
      return (
        <>
          <span data-testid="status">{state.status}</span>
          <button onClick={() => void signOut()}>Sign out</button>
        </>
      );
    }
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <SignOutProbe />
        </AuthProvider>
      </QueryClientProvider>,
    );
    hoisted.authCallback?.(fakeFirebaseUser);
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("authenticated"));
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(hoisted.signOut).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"));
  });

  // Known major bug from the audit: a network/500 error also sets needs-onboarding.
  it.todo("does not send a signed-in user to onboarding on network or 500 errors");
});
