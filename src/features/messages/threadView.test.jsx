import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ThreadView from "./threadView";

jest.mock("../../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));
const { useAuth } = require("../../context/AuthContext");

jest.mock("./api", () => ({
  fetchMessagesByThread: jest.fn().mockResolvedValue([]),
  sendMessage: jest.fn(),
  markThreadAsRead: jest.fn().mockResolvedValue(),
}));

describe("ThreadView", () => {
  it("shows view profile link for other participant", async () => {
    useAuth.mockReturnValue({ user: { user_id: 1, username: "me" } });
    render(
      <MemoryRouter>
        <ThreadView
          threadId="user-1-2"
          otherUser={{ other_user_id: 2, other_username: "alice" }}
          onMessageSent={() => {}}
        />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText(/alice/i)).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /View profile/i })).toHaveAttribute("href", "/profile/2");
  });
});
