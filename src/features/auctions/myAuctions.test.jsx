import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

// --- MOCK API BEFORE IMPORTING THE COMPONENT ---
jest.mock("./api", () => ({
  fetchAuctionsBySeller: jest.fn(),
}));

// --- IMPORT COMPONENT AFTER MOCK IS APPLIED ---
import MyAuctions from "./myAuctions";
import { formatSqlDateAsLocal } from "../../lib/dates";

// --- MOCK AUTH CONTEXT ---
jest.mock("../../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

const { useAuth } = require("../../context/AuthContext");
const { fetchAuctionsBySeller } = require("./api");

describe("MyAuctions", () => {
  const sampleAuctions = [
    {
      auction_id: 1,
      title: "Camera",
      status: "active",
      seller: "aaa",
      end_time: "2030-01-01 12:00:00",
      starting_bid: 1,
      current_bid: 3,
      highest_bidder: "ccc",
      highest_bidder_id: 3,
    },
  ];

  beforeEach(() => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    // logged-in user
    useAuth.mockReturnValue({ user: { user_id: 1, username: "tester" } });

    // mock fetchAuctionsBySeller return value
    fetchAuctionsBySeller.mockResolvedValue(sampleAuctions);
  });

  afterEach(() => {
    jest.clearAllMocks();
    console.log.mockRestore();
  });

  const renderWithRouter = (ui) => {
    return render(
      <MemoryRouter initialEntries={["/profile/my-auctions"]}>
        <Routes>
          <Route path="/profile/my-auctions" element={ui} />
        </Routes>
      </MemoryRouter>
    );
  };

  // -----------------------------------------------------
  it("renders user auctions with read-only data", async () => {
    renderWithRouter(<MyAuctions />);

    expect(await screen.findByText("Camera")).toBeInTheDocument();
    expect(screen.getByText("active")).toBeInTheDocument();

    const expected = formatSqlDateAsLocal(sampleAuctions[0].end_time);
    expect(screen.getByText(expected)).toBeInTheDocument();
  });
  // -----------------------------------------------------

  it("redirects to login when logged out", () => {
    useAuth.mockReturnValueOnce({ user: null });

    render(
      <MemoryRouter initialEntries={["/profile/my-auctions"]}>
        <Routes>
          <Route path="/profile/my-auctions" element={<MyAuctions />} />
          <Route path="/login" element={<div>Fake Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Fake Login Page")).toBeInTheDocument();
  });

  // -----------------------------------------------------
  it("shows end times in the user locale without edit controls", async () => {
    renderWithRouter(<MyAuctions />);

    const expected = formatSqlDateAsLocal(sampleAuctions[0].end_time);
    expect(await screen.findByText(expected)).toBeInTheDocument();

    expect(screen.queryByRole("button", { name: /edit/i })).not.toBeInTheDocument();
  });
  // -----------------------------------------------------
});
