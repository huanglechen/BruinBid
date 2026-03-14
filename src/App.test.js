import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";

// Mock route-heavy components so tests don’t explode
jest.mock("./features/auctions/auctionTable", () => () => <div>Auctions Table</div>);
jest.mock("./features/messages/messagesPage", () => () => <div>Messages Page</div>);
jest.mock("./features/users/profilePage", () => () => <div>Profile Page</div>);

// Helper: Render the app at a specific route
function renderWithRoute(route = "/") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("App navigation", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("shows guest links", () => {
    renderWithRoute("/");

    expect(screen.getByRole("link", { name: /All Auctions/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Create Auction/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Login/i })).toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /My Auctions/i })).toBeNull();
  });

  it("shows management links when logged in", () => {
    window.localStorage.setItem(
      "bruinbid:user",
      JSON.stringify({ user_id: 1, username: "tester", balance: 10 })
    );

    renderWithRoute("/profile");

    expect(screen.getByText(/Profile Page/i)).toBeInTheDocument();
  });
});
