import { fetchJSON } from "../../lib/fetcher";

// SECURITY: All user IDs are now derived from JWT token on server
export async function fetchNotificationsForUser() {
  return fetchJSON(`/api/notifications`);
}

export async function getUnreadNotificationCount() {
  return fetchJSON(`/api/notifications/unread-count`);
}

export async function markNotificationAsRead(notificationId) {
  return fetchJSON(`/api/notifications/${notificationId}/read`, {
    method: "PATCH",
  });
}

export async function markAllNotificationsAsRead() {
  return fetchJSON(`/api/notifications/read-all`, {
    method: "PATCH",
  });
}
