import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AuctionTable from "./auctionTable";
import userEvent from "@testing-library/user-event";

describe("AuctionTable", () => {
  afterEach(() => {
    jest.resetAllMocks();
    delete global.fetch;
  });

  it("renders rows returned from the API", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          auction_id: 1,
          title: "MacBook",
          seller: "alice",
          seller_user_id: 5,
          starting_bid: 1000,
          current_bid: 1200,
          highest_bidder: "bob",
          highest_bidder_id: 7,
          status: "active",
          end_time: "2025-01-01T10:00:00Z",
        },
      ],
    });

    render(
      <MemoryRouter>
        <AuctionTable />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText("MacBook")).toBeInTheDocument());
    expect(screen.getByText(/Seller · alice/i)).toBeInTheDocument();
    expect(screen.getByText(/bob · #7/i)).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/auctions");
  });

  it("shows an error when the request fails", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500 });

    render(
      <MemoryRouter>
        <AuctionTable />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText(/Failed to load auctions/i)).toBeInTheDocument());
  });

  it("filters by keyword across title and seller", async () => {
    const data = [
      { auction_id: 1, title: "Vintage Camera", seller: "alice", status: "active", starting_bid: 10, current_bid: 20, end_time: "2030-01-01T00:00:00Z" },
      { auction_id: 2, title: "Desk Lamp", seller: "bob", status: "active", starting_bid: 5, current_bid: 8, end_time: "2030-02-01T00:00:00Z" },
    ];
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => data });

    render(
      <MemoryRouter>
        <AuctionTable />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText("Vintage Camera")).toBeInTheDocument());
    await userEvent.type(screen.getByPlaceholderText(/camera|alice/i), "bob");

    expect(screen.queryByText("Vintage Camera")).not.toBeInTheDocument();
    expect(screen.getByText("Desk Lamp")).toBeInTheDocument();
  });

  it("filters by status and end date", async () => {
    const data = [
      { auction_id: 1, title: "Old Book", seller: "alice", status: "active", starting_bid: 1, current_bid: 2, end_time: "2031-01-01T00:00:00Z" },
      { auction_id: 2, title: "Rare Coin", seller: "bob", status: "closed", starting_bid: 1, current_bid: 3, end_time: "2030-01-01T00:00:00Z" },
    ];
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => data });

    render(
      <MemoryRouter>
        <AuctionTable />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText("Old Book")).toBeInTheDocument());

    await userEvent.selectOptions(screen.getByLabelText(/Status/i), "closed");
    expect(screen.queryByText("Old Book")).not.toBeInTheDocument();
    expect(screen.getByText("Rare Coin")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText(/Status/i), "all");
    await userEvent.type(screen.getByLabelText(/End before/i), "2030-01-01");
    expect(screen.getByText("Rare Coin")).toBeInTheDocument();
    expect(screen.queryByText("Old Book")).not.toBeInTheDocument();
  });
});
