import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import ErrorMessage from "../../components/ErrorMessage";
import { useAuth } from "../../context/AuthContext";
import { formatSqlDateAsLocal } from "../../lib/dates";
import { fetchAuctionsBySeller } from "./api";

const STATUS_STYLES = {
  active: { background: "#e6f4ea", color: "#1b5e20" },
  closed: { background: "#f5e6e6", color: "#7b1e1e" },
};

function formatCurrency(value) {
  if (value == null) return "—";
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

export default function MyAuctions() {
  const { user } = useAuth();
  const { userId } = useParams();
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  const targetUserId = userId ? Number(userId) : user?.user_id;
  const isSelf = !userId || Number(userId) === user?.user_id;

  const loadAuctions = useCallback(async () => {
    if (!targetUserId) return;
    setLoading(true);
    setError("");
    try {
    const data = await fetchAuctionsBySeller(targetUserId);
    console.log("✅ fetchAuctionsBySeller returned:", data);
    setAuctions(data);
  } catch (e) {
    console.error("❌ fetch failed:", e);
    setError("Failed to load auctions.");
  } finally {
    setLoading(false);
  }
}, [targetUserId]);

  useEffect(() => {
      loadAuctions();
  }, [loadAuctions]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }
 
  return (
    // FIX 1: Add global padding to container so text and cards align
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: "0 15px" }}>
      
      {/* FIX 2: Remove paddingLeft from text */}
      <p style={{ margin: "0 0 20px", color: "#666", fontSize: "13px" }}>
          Auctions close automatically at their scheduled end time.
      </p>

      {loading ? (
        <div>Loading…</div>
      ) : error ? (
        <ErrorMessage>{error}</ErrorMessage>
      ) : auctions.length === 0 ? (
        <p>
          {isSelf
            ? "You have no auctions yet."
            : "This user has no auctions yet."
          }
        </p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: 16,
            width: "100%",
          }}
        >
          {auctions.map((auction) => {
            const highestBidderLabel = auction.highest_bidder
              ? `${auction.highest_bidder}${auction.highest_bidder_id ? ` · #${auction.highest_bidder_id}` : ""}`
              : "No bids yet";
            return (
              <article
                key={auction.auction_id}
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
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  {/* FIX 3: Match Title style (Bold, 16px) */}
                  <Link 
                    to={`/auctions/${auction.auction_id}`} 
                    className="card-title" 
                    style={{ fontWeight: 'bold', color: '#333', textDecoration: 'none', fontSize: '16px' }}
                  >
                    {auction.title}
                  </Link>
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: "uppercase",
                      ...STATUS_STYLES[auction.status],
                    }}
                  >
                    {auction.status}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "#555" }}>
                  <span>Seller · {auction.seller || "Unknown"}</span>
                  <span>{formatSqlDateAsLocal(auction.end_time) || "—"}</span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
                  <PriceBlock label="Starting bid" value={formatCurrency(auction.starting_bid)} />
                  <PriceBlock
                    label="Highest bid"
                    value={auction.current_bid != null ? formatCurrency(auction.current_bid) : "N/A"}
                    highlight
                  />
                </div>

                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "space-between", alignItems: "center" }}>
                    <InfoLabel label="Highest bidder" value={highestBidderLabel} />

                    {/* FIX 4: Compact button style matching Bids page */}
                    <Link
                    to={`/auctions/${auction.auction_id}`}
                    style={{
                        padding: "6px 12px",
                        borderRadius: 999,
                        border: "1px solid #1a237e",
                        color: "#1a237e",
                        textDecoration: "none",
                        fontWeight: 600,
                        fontSize: "13px",
                        whiteSpace: "nowrap"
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
        padding: "10px 12px",
      }}
    >
      <p style={{ margin: "0 0 4px", fontSize: 11, color: "#666", textTransform: "uppercase", letterSpacing: 0.5 }}>
        {label}
      </p>
      <strong style={{ fontSize: 16 }}>{value}</strong>
    </div>
  );
}

function InfoLabel({ label, value, align = "left", minWidth = 0 }) {
  return (
    <div style={{ flex: "1 1 0", minWidth, textAlign: align }}>
      <p style={{ margin: "0 0 2px", fontSize: 12, color: "#666", textAlign: align }}>{label}</p>
      <p style={{ margin: 0, fontWeight: 600, textAlign: align, fontSize: "14px" }}>{value}</p>
    </div>
  );
}