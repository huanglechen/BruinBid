import { fetchJSON } from "../../lib/fetcher";

// SECURITY: All user IDs are now derived from JWT token on server
export async function fetchThreadsForUser() {
  return fetchJSON(`/api/messages/threads`);
}

export async function fetchMessagesByThread(threadId) {
  return fetchJSON(`/api/messages?thread_id=${encodeURIComponent(threadId)}`);
}

export async function sendMessage(receiverId, content) {
  // SECURITY: Remove sender_id - server will use authenticated user's ID from JWT
  return fetchJSON("/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      receiver_id: receiverId,
      content: content,
    }),
  });
}

export async function markMessageAsRead(messageId) {
  return fetchJSON(`/api/messages/${messageId}/read`, {
    method: "PATCH",
  });
}

export async function markThreadAsRead(threadId) {
  return fetchJSON(`/api/messages/thread/${encodeURIComponent(threadId)}/read`, {
    method: "PATCH",
  });
}

export async function deleteMessage(messageId) {
  return fetchJSON(`/api/messages/${messageId}`, {
    method: "DELETE",
  });
}

export async function getUnreadMessageCount() {
  return fetchJSON(`/api/messages/unread-count`);
}
