import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SignupPage from "./signupPage";

describe("SignupPage validation", () => {
  const setup = () => {
    render(
      <MemoryRouter>
        <SignupPage />
      </MemoryRouter>
    );
    const [passwordInput] = screen.getAllByLabelText(/Password/i);
    return {
      username: screen.getByLabelText(/Username/i),
      email: screen.getByLabelText(/Email/i),
      password: passwordInput,
      confirm: screen.getByLabelText(/Confirm Password/i),
      submit: screen.getByRole("button", { name: /create account/i }),
    };
  };

  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
    delete global.fetch;
  });

  it("blocks submission when the email is invalid", async () => {
    const elements = setup();
    fireEvent.change(elements.username, { target: { value: "alice" } });
    fireEvent.change(elements.email, { target: { value: "invalid-email" } });
    fireEvent.change(elements.password, { target: { value: "Password1" } });
    fireEvent.change(elements.confirm, { target: { value: "Password1" } });

    fireEvent.click(elements.submit);

    expect(await screen.findByText(/valid email address/i)).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("requires strong passwords", async () => {
    const elements = setup();
    fireEvent.change(elements.username, { target: { value: "bob" } });
    fireEvent.change(elements.email, { target: { value: "bob@example.com" } });
    fireEvent.change(elements.password, { target: { value: "weakpass" } });
    fireEvent.change(elements.confirm, { target: { value: "weakpass" } });

    fireEvent.click(elements.submit);

    expect(
      await screen.findByText(/Password must include lowercase, uppercase, and a number/i)
    ).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("prompts the user when the username is taken", async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ available: false }),
    });

    const elements = setup();
    fireEvent.change(elements.username, { target: { value: "charlie" } });
    fireEvent.change(elements.email, { target: { value: "charlie@example.com" } });
    fireEvent.change(elements.password, { target: { value: "Password1" } });
    fireEvent.change(elements.confirm, { target: { value: "Password1" } });

    fireEvent.click(elements.submit);

    expect(
      await screen.findByText(/Username already exists/i)
    ).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
