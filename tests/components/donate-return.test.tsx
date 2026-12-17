import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DonateReturn } from "@/components/donate-return";
import { donationsApi } from "@/lib/api/donations";
import { useAuth } from "@/lib/auth/context";

let searchParams = new URLSearchParams();
let nowValue = 1_700_000_000_000;

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
}));

vi.mock("@/lib/auth/context", () => ({
  useAuth: vi.fn(),
}));

vi.mock("@/lib/api/donations", () => ({
  donationsApi: {
    forCampaign: vi.fn(),
    mine: vi.fn(),
  },
}));

vi.mock("@/lib/use-now", () => ({
  useNow: () => nowValue,
}));

const mockedAuth = vi.mocked(useAuth);
const mockedApi = vi.mocked(donationsApi);

function renderReturn(campaignId = "c1") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const element = (
    <QueryClientProvider client={qc}>
      <DonateReturn campaignId={campaignId} />
    </QueryClientProvider>
  );
  const result = render(element);
  return { ...result, rerenderReturn: () => result.rerender(element) };
}

function donation(overrides: Record<string, unknown> = {}) {
  return {
    _id: "d1",
    campaignId: "c1",
    amount: 10_000,
    currency: "ETB",
    paymentMethod: "chapa",
    transactionId: "tx-1",
    paidAt: null,
    status: "completed",
    requiresManualReview: false,
    isAnonymous: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function page(data: unknown[]) {
  return {
    data,
    meta: {
      total: data.length,
      page: 1,
      limit: 50,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  searchParams = new URLSearchParams();
  nowValue = 1_700_000_000_000;
  mockedAuth.mockReturnValue({ state: { status: "unauthenticated" } } as unknown as ReturnType<
    typeof useAuth
  >);
  mockedApi.forCampaign.mockResolvedValue(page([]) as never);
  mockedApi.mine.mockResolvedValue(page([]) as never);
});

describe("DonateReturn", () => {
  it("shows an invalid state for ?status=completed without a tx_ref", () => {
    searchParams = new URLSearchParams("status=completed");
    renderReturn();
    expect(screen.getByText("We couldn't verify this payment")).toBeInTheDocument();
    expect(mockedApi.forCampaign).not.toHaveBeenCalled();
  });

  it("shows the manual review panel for ?status=manual", () => {
    searchParams = new URLSearchParams("status=manual&tx_ref=tx-1");
    renderReturn();
    expect(screen.getByText("Payment received, being reviewed")).toBeInTheDocument();
  });

  it("shows the failed panel for ?status=failed", () => {
    searchParams = new URLSearchParams("status=failed&tx_ref=tx-1");
    renderReturn();
    expect(screen.getByText("Payment failed")).toBeInTheDocument();
  });

  it("polls the campaign donations and settles when the transaction completes", async () => {
    searchParams = new URLSearchParams("status=success&tx_ref=tx-1&amount=100");
    mockedApi.forCampaign.mockResolvedValue(
      page([donation({ status: "completed", transactionId: "tx-1" })]) as never,
    );

    renderReturn();

    expect(await screen.findByText("Donation confirmed")).toBeInTheDocument();
    expect(mockedApi.forCampaign).toHaveBeenCalledWith("c1", { page: 1, limit: 50 });
  });

  it("polls my donations too when signed in", async () => {
    mockedAuth.mockReturnValue({ state: { status: "authenticated" } } as unknown as ReturnType<
      typeof useAuth
    >);
    searchParams = new URLSearchParams("status=pending&tx_ref=tx-1");
    mockedApi.mine.mockResolvedValue(page([donation({ status: "manual_review" })]) as never);

    renderReturn();

    expect(await screen.findByText("Payment received, being reviewed")).toBeInTheDocument();
    expect(mockedApi.mine).toHaveBeenCalledWith({ page: 1, limit: 50 });
  });

  it("shows a timeout after 40 seconds without settlement", async () => {
    nowValue = Date.now();
    searchParams = new URLSearchParams("status=pending&tx_ref=tx-1");
    mockedApi.forCampaign.mockResolvedValue(page([]) as never);

    const view = renderReturn();
    expect(await screen.findByText("Processing your donation…")).toBeInTheDocument();

    nowValue += 41_000;
    view.rerenderReturn();

    expect(await screen.findByText("Still confirming…")).toBeInTheDocument();
  });

  // Known critical bug from the audit: ?status=completed with any tx_ref shows "Donation confirmed"
  // without checking the backend. Fix in the critical task.
  it.todo("does not show Donation confirmed for ?status=completed without backend proof");
});
