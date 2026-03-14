import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import WithdrawPage from "./withdraw";

jest.mock("../../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

const { useAuth } = require("../../context/AuthContext");

describe("WithdrawPage", () => {
  const setUser = jest.fn();

  beforeEach(() => {
    useAuth.mockReturnValue({ user: { user_id: 1, username: "tester", balance: 100 }, setUser });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ user: { user_id: 1, balance: 75 } }),
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
    delete global.fetch;
  });

  it("submits a preset withdrawal", async () => {
    render(<WithdrawPage />);

    fireEvent.click(screen.getByRole("button", { name: "$10" }));
    fireEvent.click(screen.getByRole("button", { name: /Withdraw/i }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    expect(setUser).toHaveBeenCalledWith(expect.any(Function));
  });

  it("blocks withdrawals larger than the balance", async () => {
    render(<WithdrawPage />);

    fireEvent.change(screen.getByPlaceholderText(/Enter whole dollars/i), { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: /Withdraw/i }));

    expect(await screen.findByText(/You only have/)).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("shows zero-balance message", () => {
    useAuth.mockReturnValueOnce({ user: { user_id: 1, username: "tester", balance: 0 }, setUser });
    render(<WithdrawPage />);
    expect(screen.getByText(/available balance is \$0/i)).toBeInTheDocument();
  });
});
