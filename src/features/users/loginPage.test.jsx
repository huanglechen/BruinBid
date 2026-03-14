import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LoginPage from "./loginPage";

jest.mock("../../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

const { useAuth } = require("../../context/AuthContext");

describe("LoginPage", () => {
  const login = jest.fn();
  const mockNavigate = jest.fn();

  beforeEach(() => {
    useAuth.mockReturnValue({ user: null, login });
    // Mock useNavigate from react-router-dom (already mocked in setupTests.js, but we can verify it works)
    jest.spyOn(require("react-router-dom"), "useNavigate").mockReturnValue(mockNavigate);
    global.fetch = jest.fn();
    localStorage.clear();
  });

  afterEach(() => {
    jest.resetAllMocks();
    delete global.fetch;
  });

  const setup = () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
    return {
      email: screen.getByLabelText(/Email/i),
      password: screen.getByLabelText(/Password/i),
      submit: screen.getByRole("button", { name: /log in/i }),
    };
  };

  it("renders login form with email and password fields", () => {
    setup();
    expect(screen.getByLabelText(/Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log in/i })).toBeInTheDocument();
    expect(screen.getByText(/Welcome back/i)).toBeInTheDocument();
  });

  it("successfully logs in with valid credentials", async () => {
    const mockUser = { user_id: 1, username: "alice", balance: 100 };
    const mockToken = "jwt-token";
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user: mockUser, token: mockToken }),
    });

    const elements = setup();
    fireEvent.change(elements.email, { target: { value: "alice@example.com" } });
    fireEvent.change(elements.password, { target: { value: "password123" } });
    fireEvent.click(elements.submit);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@example.com", password: "password123" }),
      });
    });

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith(mockToken, mockUser);
      expect(mockNavigate).toHaveBeenCalledWith("/");
    });
  });

  it("displays error message when login fails with invalid credentials", async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: {
        get: (header) => (header === "content-type" ? "application/json" : null),
      },
      json: async () => ({ error: "Invalid email or password." }),
    });

    const elements = setup();
    fireEvent.change(elements.email, { target: { value: "wrong@example.com" } });
    fireEvent.change(elements.password, { target: { value: "wrongpass" } });
    fireEvent.click(elements.submit);

    expect(await screen.findByText(/Invalid email or password/i)).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("displays error message when API returns non-JSON error", async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
      headers: {
        get: (header) => (header === "content-type" ? "text/html" : null),
      },
    });

    const elements = setup();
    fireEvent.change(elements.email, { target: { value: "test@example.com" } });
    fireEvent.change(elements.password, { target: { value: "password123" } });
    fireEvent.click(elements.submit);

    expect(await screen.findByText(/API Error: 500 Internal Server Error/i)).toBeInTheDocument();
  });

  it("displays error message when network request fails", async () => {
    global.fetch.mockRejectedValueOnce(new Error("Network error"));

    const elements = setup();
    fireEvent.change(elements.email, { target: { value: "test@example.com" } });
    fireEvent.change(elements.password, { target: { value: "password123" } });
    fireEvent.click(elements.submit);

    expect(await screen.findByText(/A network error occurred/i)).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it("shows loading state while submitting", async () => {
    let resolveFetch;
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve;
    });

    global.fetch.mockReturnValueOnce(fetchPromise);

    const elements = setup();
    fireEvent.change(elements.email, { target: { value: "test@example.com" } });
    fireEvent.change(elements.password, { target: { value: "password123" } });
    fireEvent.click(elements.submit);

    expect(screen.getByText(/Logging in…/i)).toBeInTheDocument();
    expect(elements.submit).toBeDisabled();

    resolveFetch({
      ok: true,
      json: async () => ({ user: { user_id: 1, username: "test" } }),
    });

    await waitFor(() => {
      expect(screen.queryByText(/Logging in…/i)).not.toBeInTheDocument();
    });
  });

  it("has a link to signup page", () => {
    setup();
    const signupLink = screen.getByRole("link", { name: /Create an account/i });
    expect(signupLink).toBeInTheDocument();
    expect(signupLink).toHaveAttribute("href", "/signup");
  });
});
