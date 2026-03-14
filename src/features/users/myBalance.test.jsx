import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MyBalancePage from "./myBalance";

jest.mock("../../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

const { useAuth } = require("../../context/AuthContext");

describe("MyBalancePage", () => {
  beforeEach(() => {
    jest.resetModules();
    useAuth.mockReturnValue({ user: { user_id: 1, username: "tester" } });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ available: 100, reserved: 50, total: 150 }),
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
    delete global.fetch;
  });

  const renderWithRouter = () =>
    render(
      <MemoryRouter>
        <MyBalancePage />
      </MemoryRouter>
    );

  it("loads and displays balance figures", async () => {
    renderWithRouter();
    await waitFor(() => expect(screen.getByText(/\$150/)).toBeInTheDocument());
    expect(screen.getByText(/Available balance/i)).toBeInTheDocument();
    expect(screen.getByText(/Reserved in bids/i)).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith("/api/users/1/balance", expect.any(Object));
  });

  it("redirects when logged out", () => {
    useAuth.mockReturnValueOnce({ user: null });
    const { container } = renderWithRouter();
    expect(container).toBeEmptyDOMElement();
  });
});
