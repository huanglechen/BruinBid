import { render, screen, within, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BidHistory from "./BidHistory";

jest.mock("../../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));
jest.mock("../../lib/fetcher", () => ({
  fetchJSON: jest.fn(),
}));

const { useAuth } = require("../../context/AuthContext");
const { fetchJSON } = require("../../lib/fetcher");

describe("BidHistory", () => {
  const sampleBids = [
    {
      bid_id: 1,
      auction_id: 10,
      bidder_id: 1,
      amount: 300,
      winning_amount: 300,
      status: "active",
      title: "Camera",
      end_time: "2030-01-01 12:00:00",
      seller: "alice",
      highest_bidder: "tester",
      timestamp: "2030-01-01 00:00:00",
    },
    {
      bid_id: 2,
      auction_id: 11,
      bidder_id: 1,
      amount: 200,
      winning_amount: 250,
      status: "active",
      title: "Guitar",
      end_time: "2030-02-01 12:00:00",
      seller: "bob",
      highest_bidder: "carol",
      timestamp: "2030-01-02 00:00:00",
    },
    {
      // duplicate auction to ensure we keep the highest user bid
      bid_id: 3,
      auction_id: 11,
      bidder_id: 1,
      amount: 180,
      winning_amount: 250,
      status: "active",
      title: "Guitar",
      end_time: "2030-02-01 12:00:00",
      seller: "bob",
      highest_bidder: "carol",
      timestamp: "2030-01-01 00:00:00",
    },
    {
      bid_id: 4,
      auction_id: 12,
      bidder_id: 1,
      amount: 90,
      winning_amount: 140,
      status: "closed",
      title: "Laptop",
      end_time: "2020-01-01 12:00:00",
      seller: "dan",
      highest_bidder: "erin",
      winner_id: 2,
      timestamp: "2020-01-01 00:00:00",
    },
  ];

  function mockFetch(data = sampleBids) {
    fetchJSON.mockResolvedValue(data);
  }

  const renderPage = () =>
    render(
      <MemoryRouter>
        <BidHistory />
      </MemoryRouter>
    );

  beforeEach(() => {
    useAuth.mockReturnValue({ user: { user_id: 1, username: "tester" } });
    mockFetch();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it("renders active and closed bids with seller and highest bidder info", async () => {
    renderPage();

    expect(fetchJSON).toHaveBeenCalledWith("/api/bids/user/1");

    const cameraCard = await screen.findByText("Camera");
    expect(cameraCard).toBeInTheDocument();

    expect(screen.getByRole("heading", { name: "Active" })).toBeInTheDocument();
    expect(screen.getByText("(2)")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Closed" })).toBeInTheDocument();
    expect(screen.getByText("(1)")).toBeInTheDocument();

    const guitarCard = screen.getByText("Guitar").closest("article");
    expect(guitarCard).toBeTruthy();
    expect(within(guitarCard).getByText(/Seller · bob/i)).toBeInTheDocument();
    expect(within(guitarCard).getByText(/Highest bidder/i)).toBeInTheDocument();
    expect(within(guitarCard).getByText("carol")).toBeInTheDocument();
    expect(within(guitarCard).getByText(/^Highest bid$/i)).toBeInTheDocument();
    expect(within(guitarCard).getByRole("link", { name: /View details/i })).toHaveAttribute("href", "/auctions/11");
  });

  it("dedupes bids per auction and shows leading vs outbid badges", async () => {
    renderPage();

    await screen.findByText("Camera");

    // Only one card for the duplicated auction_id=11
    expect(screen.getAllByRole("link", { name: "Guitar" })).toHaveLength(1);

    const activeBadges = screen.getAllByText(/Leading|Outbid/);
    expect(activeBadges.map((el) => el.textContent)).toEqual(expect.arrayContaining(["Leading", "Outbid"]));

    expect(screen.getByRole("heading", { name: "Closed" })).toBeInTheDocument();
  });

  it("shows won badge for closed bids the user won", async () => {
    const winningBid = {
      bid_id: 5,
      auction_id: 99,
      bidder_id: 1,
      amount: 400,
      winning_amount: 400,
      status: "closed",
      title: "Headphones",
      end_time: "2030-03-01 12:00:00",
      seller: "sam",
      highest_bidder: "tester",
      winner_id: 1,
      timestamp: "2030-03-01 00:00:00",
    };
    mockFetch([winningBid]);

    renderPage();
    expect(await screen.findByText("Headphones")).toBeInTheDocument();
    expect(screen.getByText(/^Closed$/i)).toBeInTheDocument();
    expect(screen.getByText(/Won/i)).toBeInTheDocument();
  });

  it("shows an error when the load fails", async () => {
    fetchJSON.mockRejectedValueOnce(new Error("Failed to load bids."));
    renderPage();
    expect(await screen.findByText(/Failed to load bids/i)).toBeInTheDocument();
  });

  it("redirects to login when logged out", () => {
    useAuth.mockReturnValueOnce({ user: null });
    const { container } = renderPage();
    expect(container).toBeEmptyDOMElement();
  });
});
