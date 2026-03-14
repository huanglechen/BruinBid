import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { adminFetchJSON } from "../../lib/adminApi";
import { formatSqlDateAsLocal } from "../../lib/dates";

export default function AuctionDetailPage() {
  const { auctionId } = useParams();
  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);
  const [totalBids, setTotalBids] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadAuction() {
      setLoading(true);
      setError("");
      try {
        const details = await adminFetchJSON(`/auctions/${auctionId}`);
        if (cancelled) return;
        setAuction(details);
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load auction");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadAuction();
    return () => {
      cancelled = true;
    };
  }, [auctionId]);

  useEffect(() => {
    let cancelled = false;
    async function loadBids() {
      try {
        const params = new URLSearchParams({ page, page_size: pageSize });
        const data = await adminFetchJSON(`/auctions/${auctionId}/bids?${params.toString()}`);
        if (cancelled) return;
        setBids(data.bids || []);
        setTotalBids(data.total || 0);
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load bids");
      }
    }
    loadBids();
    return () => {
      cancelled = true;
    };
  }, [auctionId, page, pageSize]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(totalBids / pageSize)), [totalBids, pageSize]);

  return (
    <AdminLayout
      title={auction ? auction.title : "Auction detail"}
      subtitle={
        auction
          ? `Seller #${auction.seller_id} · ${auction.seller_username || ""} · Ends ${formatSqlDateAsLocal(auction.end_time) || "—"}`
          : "Loading auction…"
      }
    >
      {error ? <div style={{ color: "#fca5a5", marginBottom: 12 }}>{error}</div> : null}
      {loading && !auction ? <div style={{ color: "#9ca3af" }}>Loading…</div> : null}
      {auction ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14, marginBottom: 16 }}>
          <Card label="Status" value={<StatusBadge status={auction.status} />} />
          <Card label="Current bid" value={formatCurrency(auction.current_bid)} helper={`Start ${formatCurrency(auction.starting_bid)}`} />
          <Card label="Min increment" value={`+${auction.min_increment || 1}`} />
          <Card label="Bid count" value={auction.bid_count || 0} />
          <Card label="Seller" value={auction.seller_username || "—"} helper={auction.seller_email || `#${auction.seller_id}`} />
          <Card label="Ends" value={formatSqlDateAsLocal(auction.end_time) || "—"} />
        </div>
      ) : null}

      {auction?.description ? (
        <div style={{ marginBottom: 16, padding: 12, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
          <div style={{ color: "#94a3b8", textTransform: "uppercase", fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Description</div>
          <div style={{ color: "#e5e7eb", lineHeight: 1.5 }}>{auction.description}</div>
        </div>
      ) : null}

      <div style={{ marginBottom: 10, color: "#94a3b8", fontSize: 13, textTransform: "uppercase", fontWeight: 700 }}>Bids</div>
      <div style={{ border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", background: "#0b1224", padding: "10px 12px", color: "#94a3b8", fontWeight: 700, fontSize: 12 }}>
          <span>Bidder</span>
          <span>Amount</span>
          <span>Timestamp</span>
          <span>Refunded?</span>
        </div>
        {bids.length === 0 ? (
          <div style={{ padding: 16, color: "#94a3b8" }}>No bids yet.</div>
        ) : (
          bids.map((b) => (
            <div
              key={b.bid_id}
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr 1fr",
                padding: "12px",
                background: "rgba(255,255,255,0.02)",
                borderTop: "1px solid rgba(255,255,255,0.05)",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ color: "#e5e7eb", fontWeight: 700 }}>{b.bidder_username || "—"}</div>
                <div style={{ color: "#9ca3af", fontSize: 12 }}>{b.bidder_email || `#${b.bidder_id}`}</div>
              </div>
              <div style={{ color: "#e5e7eb", fontWeight: 700 }}>{formatCurrency(b.amount)}</div>
              <div style={{ color: "#e5e7eb" }}>{formatSqlDateAsLocal(b.timestamp) || "—"}</div>
              <div style={{ color: b.refunded ? "#fca5a5" : "#34d399", fontWeight: 700 }}>
                {b.refunded ? "Refunded" : "Held"}
              </div>
            </div>
          ))
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14, color: "#94a3b8" }}>
        <span>
          Page {page} / {totalPages} · {totalBids} bids
        </span>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} style={pagerButton}>
            Prev
          </button>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} style={pagerButton}>
            Next
          </button>
        </div>
      </div>
    </AdminLayout>
  );
}

function Card({ label, value, helper }) {
  return (
    <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ color: "#94a3b8", fontSize: 12, textTransform: "uppercase", marginBottom: 4, fontWeight: 700 }}>{label}</div>
      <div style={{ color: "#e5e7eb", fontSize: 18, fontWeight: 800 }}>{value}</div>
      {helper ? <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 2 }}>{helper}</div> : null}
    </div>
  );
}

function StatusBadge({ status }) {
  const palette =
    status === "active"
      ? { background: "#dcfce7", color: "#166534" }
      : status === "closed"
      ? { background: "#fee2e2", color: "#7f1d1d" }
      : { background: "#e5e7eb", color: "#111827" };
  return (
    <span style={{ padding: "6px 10px", borderRadius: 999, fontWeight: 700, fontSize: 12, ...palette }}>
      {status || "—"}
    </span>
  );
}

function formatCurrency(value) {
  if (value == null) return "—";
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

const pagerButton = {
  background: "#0b1224",
  color: "#e5e7eb",
  border: "1px solid rgba(255,255,255,0.08)",
  padding: "8px 10px",
  borderRadius: 10,
  cursor: "pointer",
};
