import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AuctionDetail from "./auctionDetail";

const router = require("react-router-dom");
jest.mock("../../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));
const { useAuth } = require("../../context/AuthContext");

describe("AuctionDetail", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ user: { user_id: 1, username: "tester" } });
    router.__setMockParams({ auctionId: "1" });
    global.fetch = jest.fn((url, options = {}) => {
      if (url === "/api/auctions/1") {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            auction_id: 1,
            seller_id: 99,
            title: "Vintage Jacket",
            seller: "charlie",
            seller_user_id: 99,
            status: "active",
            starting_bid: 80,
            current_bid: 120,
            min_increment: 10,
            highest_bidder: "bob",
            highest_bidder_id: 2,
            end_time: "2030-01-01T00:00:00Z",
            category: "Apparel",
            images: [
              { image_url: "/img-1.jpg" },
              { image_url: "/img-2.jpg" },
            ],
          }),
        });
      }
      if (url.startsWith("/api/bids") && options.method !== "POST") {
        return Promise.resolve({
          ok: true,
          json: async () => [
            {
              bid_id: 10,
              bidder_id: 2,
              amount: 120,
              timestamp: "2030-01-01T00:00:00Z",
              username: "bob",
            },
          ],
        });
      }
      if (url === "/api/bids" && options.method === "POST") {
        return Promise.resolve({ ok: true, json: async () => ({}) });
      }
      return Promise.reject(new Error("Unknown URL"));
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
    delete global.fetch;
  });

  it("loads auction details and displays bids", async () => {
    render(<AuctionDetail />);

    expect(await screen.findByText("Vintage Jacket")).toBeInTheDocument();
    expect(screen.getByText(/Highest bidder/i)).toBeInTheDocument();
    expect(screen.getByText(/bob · #2/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View profile/i })).toHaveAttribute("href", "/profile/99");
  });

  it("submits a new bid", async () => {
    render(<AuctionDetail />);

    await screen.findByText("Vintage Jacket");

    fireEvent.change(screen.getByPlaceholderText(/≥/i), { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Bid/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith("/api/bids", expect.any(Object));
    });
  });

  it("prevents bidding on own auction", async () => {
    useAuth.mockReturnValue({ user: { user_id: 99, username: "seller" } });
    render(<AuctionDetail />);

    await screen.findByText("Vintage Jacket");
    fireEvent.change(screen.getByPlaceholderText(/≥/i), { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Bid/i }));

    expect(await screen.findByText(/cannot bid on your own auction/i)).toBeInTheDocument();
  });

  it("asks unauthenticated users to log in", async () => {
    useAuth.mockReturnValue({ user: null });
    render(<AuctionDetail />);

    expect(await screen.findByRole("link", { name: /log in/i })).toBeInTheDocument();
  });

  it("surfaces insufficient balance errors", async () => {
    const originalFetch = global.fetch;
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          auction_id: 1,
          seller_id: 99,
          seller_user_id: 99,
          title: "Vintage Jacket",
          seller: "charlie",
          status: "active",
          starting_bid: 80,
          current_bid: 120,
          end_time: "2030-01-01T00:00:00Z",
          category: "Apparel",
          min_increment: 10,
          highest_bidder: "bob",
          highest_bidder_id: 2,
        }),
      })
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () => JSON.stringify({ error: "Insufficient balance for this bid." }),
      });

    render(<AuctionDetail />);

    await screen.findByText("Vintage Jacket");
    fireEvent.change(screen.getByPlaceholderText(/≥/i), { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Bid/i }));

    expect(await screen.findByText(/Insufficient balance/i)).toBeInTheDocument();
    global.fetch = originalFetch;
    errorSpy.mockRestore();
  });

  it("renders quick bid buttons and submits the chosen amount", async () => {
    render(<AuctionDetail />);

    await screen.findByText("Vintage Jacket");
    fireEvent.click(screen.getByRole("button", { name: /\$140/ }));
    fireEvent.click(screen.getByRole("button", { name: /Submit Bid/i }));

    await waitFor(() => {
      const postCall = global.fetch.mock.calls.find(
        ([url, options]) => url === "/api/bids" && options?.method === "POST"
      );
      expect(postCall).toBeDefined();
      const [, options] = postCall;
      expect(JSON.parse(options.body)).toMatchObject({ auction_id: 1, bidder_id: 1, amount: 140 });
    });
  });

  it("validates bids below the minimum increment", async () => {
    render(<AuctionDetail />);

    await screen.findByText("Vintage Jacket");
    global.fetch.mockClear();

    fireEvent.change(screen.getByPlaceholderText(/≥/i), { target: { value: "125" } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Bid/i }));

    expect(await screen.findByText(/Bid must be at least 10 higher than 120\./i)).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("shows an error when loading the auction fails", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    global.fetch = jest.fn().mockRejectedValue(new Error("network down"));

    render(<AuctionDetail />);

    expect(await screen.findByText(/Failed to load auction/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Return to auctions/i })).toBeInTheDocument();

    errorSpy.mockRestore();
  });

  it("lets users cycle through auction images", async () => {
    render(<AuctionDetail />);

    expect(await screen.findByAltText(/Auction 1/i)).toHaveAttribute("src", "/img-1.jpg");

    fireEvent.click(screen.getByRole("button", { name: /Next image/i }));
    expect(await screen.findByAltText(/Auction 2/i)).toHaveAttribute("src", "/img-2.jpg");

    fireEvent.click(screen.getByRole("button", { name: /Previous image/i }));
    expect(await screen.findByAltText(/Auction 1/i)).toHaveAttribute("src", "/img-1.jpg");
  });

  it("shows Not found when the auction payload is missing", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => null })
      .mockResolvedValueOnce({ ok: true, json: async () => [] });

    render(<AuctionDetail />);

    expect(await screen.findByText(/Not found/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Return to auctions/i })).toBeInTheDocument();
  });

  it("rejects invalid bid amounts before hitting the API", async () => {
    render(<AuctionDetail />);

    await screen.findByText("Vintage Jacket");
    fireEvent.change(screen.getByPlaceholderText(/≥/i), { target: { value: "-5" } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Bid/i }));

    expect(await screen.findByText(/Enter a valid bid amount/i)).toBeInTheDocument();
    const postCalls = global.fetch.mock.calls.filter(([, options]) => options?.method === "POST");
    expect(postCalls.length).toBe(0);
  });
});
