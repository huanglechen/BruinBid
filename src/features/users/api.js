import { fetchJSON } from "../../lib/fetcher";
// Placeholder API helpers for Users (to be implemented)
export async function fetchUsers() {
  // TODO: implement `/api/users` endpoint on server
  throw new Error("Not implemented");
}

export async function fetchUserById(userId) {
  // Public profile fields only (username, bio, avatar)
  return fetchJSON(`/api/users/${userId}/public`);
}

export async function fetchAuctionsBySeller(userId) {
  return fetchJSON(`/api/auctions?seller_id=${userId}`);
}
