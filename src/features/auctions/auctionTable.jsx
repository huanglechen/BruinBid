import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatSqlDateAsLocal } from "../../lib/dates";
import defaultCover from "../../assets/BruinBid.png";

function formatCurrency(value) {
  if (value == null) return "—";
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

const STATUS_STYLES = {
  active: { background: "#e6f4ea", color: "#1b5e20" },
  closed: { background: "#f5e6e6", color: "#7b1e1e" },
};

function AuctionTable() {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    query: "",
    status: "all",
    endBefore: "",
  });

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auctions");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setAuctions(data);
    } catch (e) {
      setError("Failed to load auctions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredAuctions = useMemo(() => {
    const query = filters.query.trim().toLowerCase();
    const endBeforeDate = filters.endBefore ? new Date(`${filters.endBefore}T23:59:59`) : null;
    return auctions.filter((a) => {
      const titleMatch = a.title && a.title.toLowerCase().includes(query);
      const sellerMatch = a.seller && a.seller.toLowerCase().includes(query);
      const matchesQuery = !query || titleMatch || sellerMatch;
      const matchesStatus = filters.status === "all" || a.status === filters.status;
      const matchesEnd =
        !endBeforeDate ||
        (a.end_time && !Number.isNaN(new Date(a.end_time).getTime()) && new Date(a.end_time) <= endBeforeDate);
      return matchesQuery && matchesStatus && matchesEnd;
    });
  }, [auctions, filters]);

  const hasFilters = filters.query || filters.status !== "all" || filters.endBefore;

  return (
    <div className="App" style={{ maxWidth: 990, margin: "40px auto", padding: 16 }}>
      <section className="search-hero">
        <div className="search-head">
          <h1 className="search-title">All Auctions</h1>
          <p className="search-subtitle">Search by title, seller, or end date to quickly find the right listing.</p>
        </div>
        <div className="search-grid">
          <label className="search-field">
            <span>Title or seller</span>
            <div className="search-input">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M11 4a7 7 0 0 1 5.652 11.15l3.599 3.598a1 1 0 0 1-1.414 1.414l-3.598-3.599A7 7 0 1 1 11 4Zm0 2a5 5 0 1 0 0 10a5 5 0 0 0 0-10Z"
                  fill="currentColor"
                />
              </svg>
              <input
                type="search"
                placeholder="Try “camera” or “alice”"
                value={filters.query}
                onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
              />
            </div>
          </label>
          <label className="search-field">
            <span>Status</span>
            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="closed">Closed</option>
            </select>
          </label>
          <label className="search-field">
            <span>End before</span>
            <input
              type="date"
              value={filters.endBefore}
              onChange={(e) => setFilters((f) => ({ ...f, endBefore: e.target.value }))}
            />
          </label>
          <div className="search-actions">
            <div className="search-chip">
              {filteredAuctions.length} match{filteredAuctions.length === 1 ? "" : "es"}
            </div>
            {hasFilters && (
              <button
                type="button"
                className="reset-button"
                onClick={() => setFilters({ query: "", status: "all", endBefore: "" })}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>

      {error ? <div style={{ color: "#b00020", marginBottom: 8 }}>{error}</div> : null}
      {loading ? (
        <div>Loading…</div>
      ) : filteredAuctions.length === 0 ? (
        <div>No auctions yet. Try seeding the database.</div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(300px, 320px))",
            gap: 16,
            gridAutoFlow: "row dense",
            alignItems: "stretch",
            justifyItems: "stretch",
            maxWidth: 1000,
            width: "100%",
            overflow: "hidden",
          }}
        >
          {filteredAuctions.map((a) => {
            const statusStyle = STATUS_STYLES[a.status] || { background: "#eee", color: "#444" };
            const highestBidderLabel = a.highest_bidder
              ? `${a.highest_bidder}${a.highest_bidder_id ? ` · #${a.highest_bidder_id}` : ""}`
              : "No bids yet";
            const coverImage = a.images && a.images.length > 0 ? a.images[0].image_url : defaultCover;
            return (
              <article
                key={a.auction_id}
                style={{
                  border: "1px solid #e0e0e0",
                  borderRadius: 12,
                  padding: 16,
                  background: "#fff",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.04)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                {coverImage && (
                  <div
                    style={{
                      width: "100%",
                      aspectRatio: "16/9",
                      borderRadius: 8,
                      overflow: "hidden",
                      marginBottom: 4,
                    }}
                  >
                    <img
                      src={coverImage}
                      alt={a.title || "Auction cover"}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <Link to={`/auctions/${a.auction_id}`} className="card-title">
                    {a.title}
                  </Link>
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: 0.5,
                      ...statusStyle,
                    }}
                  >
                    {a.status}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "#555" }}>
                  <span>Seller · {a.seller || "Unknown"}</span>
                  <span>{formatSqlDateAsLocal(a.end_time) || "—"}</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
                  <PriceBlock label="Starting bid" value={formatCurrency(a.starting_bid)} />
                  <PriceBlock
                    label="Highest bid"
                    value={a.current_bid != null ? formatCurrency(a.current_bid) : "N/A"}
                    highlight
                  />
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <InfoLabel label="Highest bidder" value={highestBidderLabel} align="left" />
                  <Link
                    to={`/auctions/${a.auction_id}`}
                    style={{
                      marginLeft: "auto",
                      padding: "8px 14px",
                      borderRadius: 999,
                      border: "1px solid #1a237e",
                      color: "#1a237e",
                      textDecoration: "none",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                    }}
                  >
                    View details →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PriceBlock({ label, value, highlight }) {
  return (
    <div
      style={{
        background: highlight ? "#fff9e6" : "#f1f6ff",
        borderRadius: 8,
        padding: "12px 14px",
      }}
    >
      <p style={{ margin: "0 0 4px", fontSize: 12, color: "#666", textTransform: "uppercase", letterSpacing: 0.5 }}>
        {label}
      </p>
      <strong style={{ fontSize: 18 }}>{value}</strong>
    </div>
  );
}

function InfoLabel({ label, value, align = "left", minWidth = 140 }) {
  return (
    <div style={{ flex: "1 1 0", minWidth, textAlign: align }}>
      <p style={{ margin: "0 0 2px", fontSize: 12, color: "#666", textAlign: align }}>{label}</p>
      <p style={{ margin: 0, fontWeight: 600, color: "#222", textAlign: align }}>{value}</p>
    </div>
  );
}

export default AuctionTable;
