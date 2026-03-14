import { useEffect, useState, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import Layout from "../../components/Layout";
import ErrorMessage from "../../components/ErrorMessage";
import { fetchAuctionById } from "./api";
import { fetchBidsByAuction, placeBid } from "../bids/api";
import { useAuth } from "../../context/AuthContext";
import { formatSqlDateAsLocal } from "../../lib/dates";


const STATUS_STYLES = {
  active: { background: "#e6f4ea", color: "#1b5e20" },
  closed: { background: "#f5e6e6", color: "#7b1e1e" },
};

function formatCurrency(value) {
  if (value == null) return "—";
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

export default function AuctionDetail() {
  const { auctionId } = useParams();
  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bidForm, setBidForm] = useState({ selectedOption: "", customAmount: "" });
  const [bidStatus, setBidStatus] = useState({ submitting: false, error: "" });
  const { user } = useAuth();

  const loadData = useCallback(async () => {
    if (!auctionId) return;
    setError("");
    try {
      const [auctionData, bidsData] = await Promise.all([fetchAuctionById(auctionId), fetchBidsByAuction(auctionId)]);
      setAuction(auctionData);
      setBids(bidsData);
    } catch (err) {
      console.error(err);
      setError("Failed to load auction.");
    } finally {
      setLoading(false);
    }
  }, [auctionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!auction) return;
    const next = (auction.current_bid ?? auction.starting_bid ?? 0) + (auction.min_increment ?? 1);
    setBidForm(({ selectedOption, customAmount }) => ({
      selectedOption: selectedOption || String(next),
      customAmount,
    }));
  }, [auction?.current_bid, auction?.starting_bid, auction?.min_increment, auction]);

  const handleCustomChange = (event) => {
    const value = event.target.value;
    setBidForm((prev) => ({ ...prev, customAmount: value, selectedOption: "custom" }));
  };

  const handleBidSubmit = async (event) => {
    event.preventDefault();
    if (!user) {
      setBidStatus({ submitting: false, error: "Please log in to place a bid." });
      return;
    }
    const bidderId = Number(user.user_id);
    const rawAmount =
      bidForm.selectedOption === "custom"
        ? Number(bidForm.customAmount)
        : Number(bidForm.selectedOption);
    const amount = rawAmount;
    if (!Number.isFinite(amount) || amount <= 0) {
      setBidStatus({ submitting: false, error: "Enter a valid bid amount." });
      return;
    }
    const baseline = auction?.current_bid ?? auction?.starting_bid ?? 0;
    const increment = auction?.min_increment ?? 1;
    if (amount < baseline + increment) {
      setBidStatus({ submitting: false, error: `Bid must be at least ${increment} higher than ${baseline}.` });
      return;
    }
    if (auction?.seller_id === user.user_id) {
      setBidStatus({ submitting: false, error: "You cannot bid on your own auction." });
      return;
    }

    setBidStatus({ submitting: true, error: "" });
    try {
      await placeBid({ auction_id: Number(auctionId), bidder_id: bidderId, amount });
      setBidForm({ selectedOption: String(amount), customAmount: "" });
      await loadData();
    } catch (err) {
      console.error(err);
      setBidStatus({ submitting: false, error: err?.message || "Could not place bid." });
      return;
    }
    setBidStatus({ submitting: false, error: "" });
  };

  const navigate = useNavigate();
  
  const handleMessageSeller = () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (auction.seller_id === user.user_id) {
      return; // Don't show button for own auction
    }
    // Navigate to messages page with seller info
    navigate(`/messages?seller_id=${auction.seller_id}`);
  };

  if (loading) {
    return (
      <Layout title="Loading auction">
        <div>Loading…</div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout title="Auction">
        <ErrorMessage>{error}</ErrorMessage>
        <Link to="/">Return to auctions</Link>
      </Layout>
    );
  }

  if (!auction) {
    return (
      <Layout title="Auction">
        <p>Not found.</p>
        <Link to="/">Return to auctions</Link>
      </Layout>
    );
  }

  const highestBid = auction.current_bid ?? auction.starting_bid;
  const increment = auction.min_increment ?? 1;
  const highestBidderLabel = auction.highest_bidder
    ? `${auction.highest_bidder}${auction.highest_bidder_id ? ` · #${auction.highest_bidder_id}` : ""}`
    : "No bids yet";
  const nextBidAmount = highestBid + increment;
  const quickBidOptions = [nextBidAmount, nextBidAmount + increment, nextBidAmount + increment * 2];

  return (
    <Layout>
      <div
        style={{
          border: "1px solid #e0e0e0",
          borderRadius: 16,
          padding: 24,
          marginBottom: 24,
          background: "#fff",
          boxShadow: "0 12px 30px rgba(0,0,0,0.05)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ margin: 0, textTransform: "uppercase", letterSpacing: 1, fontSize: 12, color: "#666" }}>Auction Detail</div>
            <h1 style={{ margin: "4px 0 8px", fontSize: 22 }}>{auction.title}</h1>
            <div style={{ margin: "0 0 6px", color: "#333", fontSize: 14, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontWeight: 700, color: "#0f172a" }}>Seller:</span>
              <span style={{ fontWeight: 700, color: "#0f172a" }}>{auction.seller || "Unknown"}</span>
              {auction.seller_id ? (
                <>
                  <Link
                    to={`/profile/${auction.seller_id}`}
                    className="nav-pill"
                    style={{
                      padding: "6px 12px",
                      height: "auto",
                      lineHeight: 1.2,
                      fontSize: 13,
                      background: "transparent",
                      borderColor: "#1a237e",
                      color: "#1a237e",
                    }}
                  >
                    View profile
                  </Link>
                  {user && auction.seller_id !== user.user_id && (
                    <button
                      onClick={handleMessageSeller}
                      className="nav-pill"
                      style={{
                        padding: "6px 12px",
                        height: "auto",
                        lineHeight: 1.2,
                        fontSize: 13,
                        background: "transparent",
                        borderColor: "#1a237e",
                        color: "#1a237e",
                        cursor: "pointer",
                      }}
                    >
                      Send message
                    </button>
                  )}
                </>
              ) : null}
            </div>
            <p style={{ margin: 0, color: "#555", fontSize: 14 }}>Highest bidder · {highestBidderLabel}</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <span
              style={{
                padding: "6px 14px",
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 600,
                textTransform: "uppercase",
                ...STATUS_STYLES[auction.status],
              }}
            >
              {auction.status}
            </span>
            <p style={{ margin: "12px 0 0", fontSize: 13, color: "#666" }}>Ends</p>
            <p style={{ margin: 0, fontWeight: 600 }}>{formatSqlDateAsLocal(auction.end_time) || "—"}</p>
          </div>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <StatCard label="Starting bid" value={formatCurrency(auction.starting_bid)} />
        <StatCard
          label="Current bid"
          value={auction.current_bid != null ? formatCurrency(auction.current_bid) : "N/A"}
          highlight
        />
        <StatCard label="Min increment" value={formatCurrency(increment)} />
      </div>

      {auction.description ? (
        <section
          style={{
            marginBottom: 24,
            border: "1px solid #e0e0e0",
            borderRadius: 12,
            padding: 16,
            background: "#fff",
          }}
        >
          <h3 style={{ margin: "0 0 8px" }}>Description</h3>
          <p style={{ whiteSpace: "pre-line", margin: 0, wordBreak: "break-word", overflowWrap: "break-word" }}>
            {auction.description}
          </p>
        </section>
      ) : null}

      {auction.images && auction.images.length > 0 && (
        <ImageGallery images={auction.images} />
      )}

      <section
        style={{
          marginBottom: 32,
          border: "1px solid #e0e0e0",
          borderRadius: 12,
          padding: 16,
          background: "#fff",
        }}
      >
        <h3 style={{ marginBottom: 12 }}>Place a bid</h3>
        {user ? (
          <form onSubmit={handleBidSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <p style={{ margin: "0 0 8px", fontSize: 12, letterSpacing: 0.5, textTransform: "uppercase", color: "#666" }}>
                Quick picks
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {quickBidOptions.map((option) => {
                  const isActive = bidForm.selectedOption === String(option);
                  return (
                    <button
                      type="button"
                      key={option}
                      onClick={() => setBidForm({ selectedOption: String(option), customAmount: "" })}
                      className="nav-pill"
                      style={{
                        borderColor: "#1a237e",
                        borderWidth: isActive ? 2 : 1,
                        color: "#1a237e",
                        background: isActive ? "rgba(26,35,126,0.08)" : "transparent",
                      }}
                    >
                      {formatCurrency(option)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p style={{ margin: "0 0 8px", fontSize: 12, letterSpacing: 0.5, textTransform: "uppercase", color: "#666" }}>
                Custom amount
              </p>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  border: "1px solid #d0d7ff",
                  borderRadius: 999,
                  padding: "6px 12px",
                  maxWidth: 280,
                }}
              >
                <span style={{ fontWeight: 600, color: "#1a237e" }}>US$</span>
                <input
                  name="customAmount"
                  type="number"
                  min={nextBidAmount}
                  step={increment}
                  value={bidForm.customAmount || ""}
                  onChange={handleCustomChange}
                  placeholder={`≥ ${formatCurrency(nextBidAmount)}`}
                  style={{
                    flex: 1,
                    border: "none",
                    background: "transparent",
                    fontSize: 16,
                    outline: "none",
                  }}
                />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="submit" disabled={bidStatus.submitting} className="nav-pill nav-pill--primary">
                {bidStatus.submitting ? "Submitting…" : "Submit Bid"}
              </button>
            </div>
          </form>
        ) : (
          <p>
            Please <Link to="/login">log in</Link> to place a bid.
          </p>
        )}
        <ErrorMessage>{bidStatus.error}</ErrorMessage>
        <small style={{ color: "#555" }}>
          Minimum increment: {formatCurrency(increment)} · Current requirement: {formatCurrency(highestBid + increment)} or more.
        </small>
      </section>

      <section
        style={{
          border: "1px solid #e0e0e0",
          borderRadius: 12,
          padding: 16,
          background: "#fff",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>Recent bids</h3>
          <span style={{ color: "#666" }}>{bids.length} entries</span>
        </div>
        {bids.length === 0 ? (
          <p>No bids yet.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", borderBottom: "1px solid #eee", padding: "6px 4px" }}>Bidder</th>
                <th style={{ textAlign: "left", borderBottom: "1px solid #eee", padding: "6px 4px" }}>Amount</th>
                <th style={{ textAlign: "left", borderBottom: "1px solid #eee", padding: "6px 4px" }}>Placed</th>
              </tr>
            </thead>
            <tbody>
              {bids.map((bid) => (
                <tr key={bid.bid_id}>
                  <td style={{ padding: "6px 4px" }}>
                    <Link to={`/profile/${bid.bidder_id}`} className="user-link">
                    {bid.username || `User #${bid.bidder_id}`}
                    </Link>
                  </td>
                  <td style={{ padding: "6px 4px" }}>{formatCurrency(bid.amount)}</td>
                  <td style={{ padding: "6px 4px" }}>{formatSqlDateAsLocal(bid.timestamp) || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <div style={{ marginTop: 24 }}>
        <Link to="/">← Back to all auctions</Link>
      </div>
    </Layout>
  );
}

function StatCard({ label, value, highlight }) {
  return (
    <div
      style={{
        background: highlight ? "#f1f6ff" : "#f7f7f7",
        borderRadius: 12,
        padding: "14px 16px",
      }}
    >
      <p style={{ margin: "0 0 6px", fontSize: 12, color: "#666", textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</p>
      <strong style={{ fontSize: 18 }}>{value}</strong>
    </div>
  );
}

function ImageGallery({ images }) {
  const [currentIndex, setCurrentIndex] = useState(0);

  if (!images || images.length === 0) {
    return null;
  }

  const currentImage = images[currentIndex];
  const hasMultiple = images.length > 1;

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  return (
    <section
      style={{
        marginBottom: 24,
        border: "1px solid #e0e0e0",
        borderRadius: 12,
        padding: 16,
        background: "#fff",
      }}
    >
      <h3 style={{ margin: "0 0 12px" }}>Images</h3>
      <div
        style={{
          position: "relative",
          width: "100%",
          aspectRatio: "16/9",
          borderRadius: 8,
          overflow: "hidden",
          background: "#f5f5f5",
        }}
      >
        <img
          src={currentImage.image_url}
          alt={`Auction ${currentIndex + 1}`}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />
        {hasMultiple && (
          <>
            <button
              onClick={goToPrevious}
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                background: "rgba(0,0,0,0.6)",
                color: "#fff",
                border: "none",
                borderRadius: "50%",
                width: 40,
                height: 40,
                cursor: "pointer",
                fontSize: 20,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "background 0.2s",
              }}
              onMouseEnter={(e) => (e.target.style.background = "rgba(0,0,0,0.8)")}
              onMouseLeave={(e) => (e.target.style.background = "rgba(0,0,0,0.6)")}
              aria-label="Previous image"
            >
              ←
            </button>
            <button
              onClick={goToNext}
              style={{
                position: "absolute",
                right: 12,
                top: "50%",
                transform: "translateY(-50%)",
                background: "rgba(0,0,0,0.6)",
                color: "#fff",
                border: "none",
                borderRadius: "50%",
                width: 40,
                height: 40,
                cursor: "pointer",
                fontSize: 20,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "background 0.2s",
              }}
              onMouseEnter={(e) => (e.target.style.background = "rgba(0,0,0,0.8)")}
              onMouseLeave={(e) => (e.target.style.background = "rgba(0,0,0,0.6)")}
              aria-label="Next image"
            >
              →
            </button>
          </>
        )}
      </div>
      {hasMultiple && (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 8,
            marginTop: 12,
          }}
        >
          {images.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentIndex(index)}
              style={{
                width: index === currentIndex ? 10 : 8,
                height: index === currentIndex ? 10 : 8,
                borderRadius: "50%",
                border: "none",
                background: index === currentIndex ? "#1a237e" : "#ccc",
                cursor: "pointer",
                transition: "all 0.2s",
                padding: 0,
              }}
              aria-label={`Go to image ${index + 1}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
