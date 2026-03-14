import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { NotificationBell } from "./NotificationBell";

jest.mock("../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));
const { useAuth } = require("../context/AuthContext");

jest.mock("../features/notifications/api", () => ({
  fetchNotificationsForUser: jest.fn(),
  getUnreadNotificationCount: jest.fn(),
  markNotificationAsRead: jest.fn(),
  markAllNotificationsAsRead: jest.fn(),
}));
const {
  fetchNotificationsForUser,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} = require("../features/notifications/api");

describe("NotificationBell", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ user: { user_id: 1, username: "alice" }, token: "jwt" });
    getUnreadNotificationCount.mockResolvedValue({ count: 2 });
    fetchNotificationsForUser.mockResolvedValue([
      {
        notification_id: 10,
        user_id: 1,
        auction_id: 1,
        message: "You were outbid on Camera",
        is_read: 0,
        created_at: new Date().toISOString(),
      },
      {
        notification_id: 11,
        user_id: 1,
        auction_id: 2,
        message: "Your bid is highest",
        is_read: 1,
        created_at: new Date().toISOString(),
      },
    ]);
    markNotificationAsRead.mockResolvedValue({});
    markAllNotificationsAsRead.mockResolvedValue({});
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("shows unread count and lists notifications", async () => {
    render(<NotificationBell />);

    await waitFor(() => expect(getUnreadNotificationCount).toHaveBeenCalled());
    expect(await screen.findByText("2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button"));

    expect(await screen.findByText(/You were outbid on Camera/)).toBeInTheDocument();
    expect(fetchNotificationsForUser).toHaveBeenCalled();
  });

  it("marks a notification as read when clicked", async () => {
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole("button"));

    const item = await screen.findByText(/You were outbid on Camera/);
    fireEvent.click(item);

    await waitFor(() => expect(markNotificationAsRead).toHaveBeenCalledWith(10));
  });

  it("marks all notifications as read and clears the badge", async () => {
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole("button"));

    fireEvent.click(screen.getByRole("button", { name: /Mark all read/i }));

    await waitFor(() => expect(markAllNotificationsAsRead).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText("2")).not.toBeInTheDocument());
  });
});
