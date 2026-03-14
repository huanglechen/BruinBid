import { fetchJSON } from "../../lib/fetcher";

// Lightweight client for Auctions API
export async function fetchAuctions() {
  return fetchJSON("/api/auctions");
}

export async function createAuction(payload) {
  // SECURITY: Remove seller_id - server will use authenticated user's ID from JWT
  const { seller_id, ...safePayload } = payload;
  return fetchJSON("/api/auctions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(safePayload),
  });
}

export async function fetchAuctionById(id) {
  return fetchJSON(`/api/auctions/${id}`);
}

export async function fetchAuctionsBySeller(userId) {
  return fetchJSON(`/api/auctions?user_id=${userId}`);
}
