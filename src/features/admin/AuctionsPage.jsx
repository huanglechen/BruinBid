import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { adminFetchJSON } from "../../lib/adminApi";
import { formatSqlDateAsLocal } from "../../lib/dates";

const STATUS_STYLES = {
  active: { background: "#dcfce7", color: "#166534" },
  closed: { background: "#fee2e2", color: "#7f1d1d" },
};

export default function AuctionsPage() {
  const [auctions, setAuctions] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("all");
  const [sellerId, setSellerId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const location = useLocation();

  // sync filters from query params when arriving via link
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const statusParam = params.get("status");
    const seller = params.get("seller_id");
    if (statusParam && ["active", "closed", "all"].includes(statusParam) && statusParam !== status) {
      setStatus(statusParam);
    }
    if (seller && seller !== sellerId) {
      setSellerId(seller);
    }
    if (params.get("page")) {
      const pageParam = Number(params.get("page"));
      if (Number.isInteger(pageParam) && pageParam > 0 && pageParam !== page) {
        setPage(pageParam);
      }
    }
  }, [location.search]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        params.set("page", page);
        params.set("page_size", pageSize);
        if (status !== "all") params.set("status", status);
        if (sellerId) params.set("seller_id", sellerId);
        const data = await adminFetchJSON(`/auctions?${params.toString()}`);
        if (cancelled) return;
        setAuctions(data.auctions || []);
        setTotal(data.total || 0);
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load auctions");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [page, pageSize, status, sellerId]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / pageSize)), [total, pageSize]);

  return (
    <AdminLayout
      title="Auctions"
      subtitle="Monitor all active and closed auctions with seller context and bid activity."
      actions={
        <div style={{ display: "flex", gap: 8 }}>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            style={pillSelect}
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="closed">Closed</option>
          </select>
          <input
            type="number"
            placeholder="Seller ID"
            value={sellerId}
            onChange={(e) => {
              setSellerId(e.target.value);
              setPage(1);
            }}
            style={pillInput}
          />
        </div>
      }
    >
      {error ? <div style={{ color: "#fca5a5", marginBottom: 12 }}>{error}</div> : null}
      {loading ? (
        <div style={{ color: "#9ca3af" }}>Loading auctions…</div>
      ) : (
        <div style={{ border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, overflow: "hidden" }}>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1.2fr 1fr 1fr 1fr", background: "#0b1224", padding: "10px 12px", color: "#94a3b8", fontWeight: 700, textTransform: "uppercase", fontSize: 12 }}>
            <span>Title</span>
            <span>Seller</span>
            <span>Status</span>
            <span>Current Bid</span>
            <span>End</span>
          </div>
          {auctions.length === 0 ? (
            <div style={{ padding: 16, color: "#94a3b8" }}>No auctions found.</div>
          ) : (
            auctions.map((a) => {
              const badge = STATUS_STYLES[a.status] || { background: "#e5e7eb", color: "#111827" };
              return (
                <div
                  key={a.auction_id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "2fr 1.2fr 1fr 1fr 1fr",
                    padding: "12px",
                    background: "rgba(255,255,255,0.02)",
                    borderTop: "1px solid rgba(255,255,255,0.05)",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <Link to={`/admin/auctions/${a.auction_id}`} style={{ color: "#e5e7eb", fontWeight: 700, textDecoration: "none" }}>
                      {a.title}
                    </Link>
                    <span style={{ color: "#9ca3af", fontSize: 12 }}>
                      #{a.auction_id} · {a.bid_count || 0} bids · min +{a.min_increment ?? 1}
                    </span>
                  </div>
                  <div>
                    <div style={{ color: "#e5e7eb", fontWeight: 600 }}>{a.seller_username || "—"}</div>
                    <div style={{ color: "#9ca3af", fontSize: 12 }}>{a.seller_email || "—"}</div>
                  </div>
                  <span
                    style={{
                      padding: "6px 10px",
                      borderRadius: 999,
                      fontWeight: 700,
                      fontSize: 12,
                      justifySelf: "flex-start",
                      ...badge,
                    }}
                  >
                    {a.status}
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, color: "#e5e7eb" }}>{formatCurrency(a.current_bid)}</div>
                    <div style={{ color: "#9ca3af", fontSize: 12 }}>Start {formatCurrency(a.starting_bid)}</div>
                  </div>
                  <div style={{ color: "#e5e7eb" }}>{formatSqlDateAsLocal(a.end_time) || "—"}</div>
                </div>
              );
            })
          )}
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14, color: "#94a3b8" }}>
        <span>
          Page {page} / {totalPages} · {total} total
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

function formatCurrency(value) {
  if (value == null) return "—";
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

const pillInput = {
  background: "#0b1224",
  border: "1px solid rgba(255,255,255,0.08)",
  color: "#e5e7eb",
  padding: "8px 10px",
  borderRadius: 10,
};

const pillSelect = {
  ...pillInput,
  minWidth: 120,
};

const pagerButton = {
  background: "#0b1224",
  color: "#e5e7eb",
  border: "1px solid rgba(255,255,255,0.08)",
  padding: "8px 10px",
  borderRadius: 10,
  cursor: "pointer",
};
