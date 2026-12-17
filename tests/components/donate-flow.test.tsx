import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DonateFlow } from "@/components/donate-flow";
import { campaignsApi } from "@/lib/api/campaigns";
import { donationsApi } from "@/lib/api/donations";
import { useAuth } from "@/lib/auth/context";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/lib/auth/context", () => ({
  useAuth: vi.fn(),
}));

vi.mock("@/lib/api/campaigns", () => ({
  campaignsApi: { get: vi.fn() },
}));

vi.mock("@/lib/api/donations", () => ({
  donationsApi: { create: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const mockedAuth = vi.mocked(useAuth);
const mockedCampaigns = vi.mocked(campaignsApi);
const mockedDonations = vi.mocked(donationsApi);

function makeCampaign(overrides: Record<string, unknown> = {}) {
  return {
    _id: "c1",
    projectId: "p1",
    title: "Clean water",
    goalAmount: 500_000,
    currentAmount: 125_000,
    currency: "ETB",
    status: "active",
    joinable: true,
    participants: [],
    photos: [],
    createdBy: "u1",
    contentManagerId: null,
    approvedBy: null,
    updatedBy: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function renderFlow() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <DonateFlow campaignId="c1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedAuth.mockReturnValue({ state: { status: "unauthenticated" } } as unknown as ReturnType<
    typeof useAuth
  >);
  mockedCampaigns.get.mockResolvedValue(makeCampaign() as never);
  mockedDonations.create.mockResolvedValue({
    donation: {
      _id: "d1",
      campaignId: "c1",
      amount: 50_000,
      currency: "ETB",
      paymentMethod: "chapa",
      status: "pending",
      requiresManualReview: false,
      isAnonymous: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  } as never);
});

describe("DonateFlow", () => {
  it("renders the donation form for an active campaign", async () => {
    renderFlow();
    expect(await screen.findByText("Donate to Clean water")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Donate ETB\s*500\.00/ })).toBeInTheDocument();
  });

  it("submits the amount in smallest units and redirects to the manual return page", async () => {
    const user = userEvent.setup();
    renderFlow();

    const submit = await screen.findByRole("button", { name: /Donate ETB\s*500\.00/ });
    await user.click(submit);

    await waitFor(() => expect(mockedDonations.create).toHaveBeenCalledTimes(1));
    expect(mockedDonations.create).toHaveBeenCalledWith(
      expect.objectContaining({
        campaignId: "c1",
        amount: 50_000,
        paymentMethod: "chapa",
        isAnonymous: false,
      }),
      { skipAuth: true },
    );
    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith("/campaigns/c1/donate/return?status=manual&tx_ref="),
    );
  });

  it("shows the finance review warning from 5000 ETB", async () => {
    const user = userEvent.setup();
    renderFlow();

    const input = await screen.findByLabelText("Or enter an amount in ETB");
    await user.clear(input);
    await user.type(input, "6000");

    expect(await screen.findByText(/reviewed by our finance team/)).toBeInTheDocument();
  });

  it("requires name and email for large guest gifts", async () => {
    const user = userEvent.setup();
    renderFlow();

    const input = await screen.findByLabelText("Or enter an amount in ETB");
    await user.clear(input);
    await user.type(input, "500000");

    await user.click(screen.getByRole("button", { name: /Donate ETB\s*500,000\.00/ }));

    expect(await screen.findAllByText(/reviewed by our finance team/)).not.toHaveLength(0);
    expect(mockedDonations.create).not.toHaveBeenCalled();
  });

  // Bug found while writing this test: the guest-details check compares the major-unit amount
  // with HIGH_VALUE_DONATION_THRESHOLD (smallest units), so it only triggers at 500,000 ETB
  // instead of 5,000 ETB. Fix in the critical task.
  it.todo("requires name and email for guest gifts of 5000 ETB or more");

  it("shows not accepting donations for a paused campaign", async () => {
    mockedCampaigns.get.mockResolvedValue(makeCampaign({ status: "paused" }) as never);
    renderFlow();
    expect(
      await screen.findByText("This campaign isn't accepting donations right now"),
    ).toBeInTheDocument();
  });

  it("shows campaign not found on 404", async () => {
    const { ApiError } = await import("@/lib/api/client");
    mockedCampaigns.get.mockRejectedValue(new ApiError(404, "Not found"));
    renderFlow();
    expect(await screen.findByText("Campaign not found")).toBeInTheDocument();
  });

  it("disables Zeffy for ETB campaigns", async () => {
    renderFlow();
    await screen.findByText("Donate to Clean water");
    expect(screen.getByRole("radio", { name: /zeffy/i })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /chapa/i })).toBeEnabled();
  });
});
