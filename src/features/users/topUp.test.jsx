import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import TopUpPage from "./topUp";

jest.mock("../../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

const { useAuth } = require("../../context/AuthContext");

describe("TopUpPage", () => {
  const setUser = jest.fn();

  beforeEach(() => {
    useAuth.mockReturnValue({ user: { user_id: 1, username: "tester", balance: 10 }, setUser });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ user: { user_id: 1, balance: 15 } }),
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
    delete global.fetch;
  });

  it("submits a preset amount", async () => {
    render(<TopUpPage />);

    fireEvent.click(screen.getByRole("button", { name: "$5" }));
    fireEvent.click(screen.getByRole("button", { name: /Top Up/i }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    expect(setUser).toHaveBeenCalledWith(expect.any(Function));
  });

  it("blocks top ups when the balance is at the maximum", () => {
    useAuth.mockReturnValue({ user: { user_id: 1, username: "tester", balance: 9999999 }, setUser });
    render(<TopUpPage />);
    expect(screen.getByText(/balance is at the maximum/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Top Up/i })).not.toBeInTheDocument();
  });

  it("shows an error if the submitted amount exceeds the remaining capacity", async () => {
    useAuth.mockReturnValue({ user: { user_id: 1, username: "tester", balance: 9999990 }, setUser });
    render(<TopUpPage />);

    fireEvent.change(screen.getByPlaceholderText(/Enter whole dollars/i), { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: /Top Up/i }));

    expect(await screen.findByText(/You can add at most \$9/)).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
