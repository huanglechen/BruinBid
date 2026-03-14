import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import ErrorMessage from "../../components/ErrorMessage";
import { useAuth } from "../../context/AuthContext";
import { formatSqlDateAsLocal } from "../../lib/dates";
import { fetchJSON } from "../../lib/fetcher";

const STATUS_STYLES = {
  leading: { background: "#e6f4ea", color: "#1b5e20" },
  outbid: { background: "#fff3e0", color: "#e65100" },
  closed: { background: "#f5e6e6", color: "#7b1e1e" },
  won: { background: "#e0f7fa", color: "#006064" },
};

export default function BidHistory() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", bids: [] });
  const userId = user?.user_id;

  useEffect(() => {
    if (!userId) return;
    let isMounted = true;

    async function loadBids() {
      setState((prev) => ({ ...prev, loading: true, error: "" }));
      try {
        const data = await fetchJSON(`/api/bids/user/${userId}`);
        if (isMounted) setState({ loading: false, error: "", bids: data });
      } catch (err) {
        if (isMounted) setState({ loading: false, error: err?.message || "Could not load bids.", bids: [] });
      }
    }

    loadBids();
    return () => {
      isMounted = false;
    };
  }, [userId]);

  const bids = useMemo(() => dedupeUserBids(state.bids), [state.bids]);
  const activeBids = bids.filter((bid) => bid.status === "active");
  const closedBids = bids.filter((bid) => bid.status !== "active");

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    // FIX 1: Added padding to the main container so everything aligns vertically
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: "0 16px" }}>
      
      {/* FIX 2: Removed paddingLeft here */}
      <p style={{ margin: "0 0 30px", color: "#666", fontSize: "13px" }}>
        Active bids show whether you're leading or outbid; closed bids show your bidding results.
      </p>

      {state.loading ? (
        <div>Loading…</div>
      ) : state.error ? (
        <ErrorMessage>{state.error}</ErrorMessage>
      ) : bids.length === 0 ? (
        <p>You have not placed any bids yet.</p>
      ) : (
        <>
          <SectionHeading label="Active" count={activeBids.length} />
          {activeBids.length === 0 ? (
            <p style={{ marginBottom: 32 }}>You have no active bids right now.</p>
          ) : (
            <BidGrid>
              {activeBids.map((bid) => (
                <BidCard key={bid.auction_id} bid={bid} userId={userId} />
              ))}
            </BidGrid>
          )}

          <SectionHeading label="Closed" count={closedBids.length} />
          {closedBids.length === 0 ? (
            <p>None of your auctions have closed yet.</p>
          ) : (
            <BidGrid>
              {closedBids.map((bid) => (
                <BidCard key={bid.auction_id} bid={bid} userId={userId} />
              ))}
            </BidGrid>
          )}
        </>
      )}
    </div>
  );
}

function BidGrid({ children }) {
  return (
    <div
      style={{
        display: "grid",
        // FIX 3: Changed 'repeat(3...)' to 'auto-fill' for responsive alignment
        gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
        gap: 16,
        marginBottom: 32,
        width: "100%",
      }}
    >
      {children}
    </div>
  );
}

function SectionHeading({ label, count }) {
  return (
    // FIX 4: Removed paddingLeft here
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, marginTop: 8 }}>
      <h2 style={{ fontSize: 20, margin: 0 }}>{label}</h2>
      <span style={{ fontSize: 13, color: "#666" }}>({count})</span>
    </div>
  );
}

function BidCard({ bid, userId }) {
  const isLeading = isLeadingBid(bid);
  const isClosed = bid.status !== "active";
  const didWin = isClosed && Number(bid.winner_id) === Number(userId);

  const badgeVariant = isClosed ? (didWin ? "won" : "closed") : isLeading ? "leading" : "outbid";
  const badgeLabel = isClosed ? (didWin ? "Won" : "Closed") : isLeading ? "Leading" : "Outbid";

  return (
    <article
      style={{
        border: "1px solid #e0e0e0",
        borderRadius: 12,
        padding: 16,
        background: "#fff",
        boxShadow: "0 4px 12px rgba(0,0,0,0.04)",
        display: "flex",
        flexDirection: "column",
        gap: 12
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        {/* FIX 5: Added style to Link to make it look like a title */}
        <Link 
          to={`/auctions/${bid.auction_id}`} 
          style={{ fontWeight: 'bold', color: '#333', textDecoration: 'none', fontSize: '16px'}}
        >
          {bid.title}
        </Link>
        <span
          style={{
            padding: "4px 10px",
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 700,
            textTransform: "uppercase",
            ...STATUS_STYLES[badgeVariant],
          }}
        >
          {badgeLabel}
        </span>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "#555" }}>
        <span>Seller · {bid.seller || "Unknown"}</span>
        <span>{formatSqlDateAsLocal(bid.end_time) || "—"}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
        <PriceBlock label="Your top bid" value={formatCurrency(bid.amount)} highlight={isLeading} />
        <PriceBlock label="Highest bid" value={formatCurrency(bid.winning_amount)} highlight={!isLeading} />
      </div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "space-between", alignItems: "center" }}>
        <InfoLabel label="Highest bidder" value={bid.highest_bidder || "No bids yet"} />
        <Link
          to={`/auctions/${bid.auction_id}`}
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
}

// Helper components...
function PriceBlock({ label, value, highlight }) {
  return (
    <div
      style={{
        background: highlight ? "#fff9e6" : "#f1f6ff",
        borderRadius: 8,
        padding: "10px 12px"
      }}
    >
      <p
        style={{
          margin: "0 0 4px",
          fontSize: 11,
          color: "#666",
          textTransform: "uppercase",
          letterSpacing: 0.5,
        }}
      >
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

function isLeadingBid(bid) {
  return bid?.status === "active" && Number(bid?.amount) === Number(bid?.winning_amount);
}

function dedupeUserBids(bids) {
  const byAuction = {};
  for (const bid of bids) {
    const existing = byAuction[bid.auction_id];
    const amount = Number(bid.amount);
    const existingAmount = existing ? Number(existing.amount) : -Infinity;
    if (!existing || amount > existingAmount || (amount === existingAmount && new Date(bid.timestamp) > new Date(existing.timestamp))) {
      byAuction[bid.auction_id] = bid;
    }
  }
  return Object.values(byAuction);
}

function formatCurrency(value) {
  if (value == null) return "—";
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}
