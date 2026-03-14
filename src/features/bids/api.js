import { fetchJSON } from "../../lib/fetcher";

export async function fetchBidsByAuction(auctionId) {
  return fetchJSON(`/api/bids?auction_id=${auctionId}`);
}

export async function placeBid(payload) {
  return fetchJSON("/api/bids", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
