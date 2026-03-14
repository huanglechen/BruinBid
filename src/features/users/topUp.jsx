import { useState } from "react";
import { Navigate } from "react-router-dom";
import Layout from "../../components/Layout";
import ErrorMessage from "../../components/ErrorMessage";
import { useAuth } from "../../context/AuthContext";
import { fetchJSON } from "../../lib/fetcher";

const PRESET_AMOUNTS = [1, 5, 10, 50, 100];
const MAX_BALANCE = 9999999;

export default function TopUpPage() {
  const { user, setUser } = useAuth();
  const [selected, setSelected] = useState(PRESET_AMOUNTS[0]);
  const [custom, setCustom] = useState("");
  const [status, setStatus] = useState({ loading: false, error: "", success: "" });

  if (!user || !user.user_id) {
    return <Navigate to="/login" replace />;
  }

  const handlePreset = (amount) => {
    setSelected(amount);
    setCustom("");
  };

  const currentBalance = Number(user.balance ?? 0);
  const remainingCapacity = Math.max(0, MAX_BALANCE - currentBalance);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const amount = custom ? Number(custom) : selected;
    if (!Number.isInteger(amount) || amount <= 0) {
      setStatus({ loading: false, error: "Enter a positive whole number.", success: "" });
      return;
    }
    if (amount > remainingCapacity) {
      setStatus({
        loading: false,
        error: `Balance cannot exceed $${MAX_BALANCE.toLocaleString()}. You can add at most $${remainingCapacity.toLocaleString()}.`,
        success: "",
      });
      return;
    }

    setStatus({ loading: true, error: "", success: "" });
    try {
      const res = await fetchJSON(`/api/users/${user.user_id}/topup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      if (res?.user) {
        setUser((prev) => ({ ...(prev || {}), ...res.user }));
      }
      setStatus({ loading: false, error: "", success: `Added $${amount.toLocaleString()} to your balance.` });
      setTimeout(() => {
        setStatus((prev) => ({ ...prev, success: "" }));
      }, 2500);
      setCustom("");
    } catch (err) {
      setStatus({ loading: false, error: err?.message || "Top up failed.", success: "" });
    }
  };

  if (remainingCapacity <= 0) {
    return (
      <Layout title="Top up" subtitle="Choose a preset amount or enter your own." maxWidth={900}>
        <SectionCard>
          <p style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700 }}>Top up unavailable</p>
          <p style={{ margin: 0, color: "#444" }}>
            Your balance is at the maximum of ${MAX_BALANCE.toLocaleString()}. Spend some funds before topping up again.
          </p>
        </SectionCard>
      </Layout>
    );
  }

 return (
    <div className="topup-tab-content" style={{ maxWidth: 900, margin: "0 auto" }}>
      
      {/* Manually add the header since we removed Layout */}
      <div style={{ marginBottom: 24, borderBottom: "1px solid #eee", paddingBottom: 16 }}>
        <h2 style={{ margin: "0 0 8px 0", color: "#1a237e" }}>Top Up</h2>
        <p style={{ margin: 0, color: "#666" }}>Choose a preset amount or enter your own.</p>
      </div>

      {/* Existing Content */}
      <BalanceHeader currentBalance={currentBalance} remainingCapacity={remainingCapacity} />
      
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginTop: 20 }}>
        <form onSubmit={handleSubmit} style={{ margin: 0 }}>
          <SectionCard>
            <p style={{ margin: "0 0 6px", fontSize: 14, color: "#1a237e", letterSpacing: 0.4 }}>Add funds</p>
            <p style={{ margin: "0 0 12px", fontSize: 18, fontWeight: 700 }}>Pick an amount to top up</p>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
              {PRESET_AMOUNTS.map((amount) => {
                const isActive = selected === amount && !custom;
                return (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => handlePreset(amount)}
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      border: isActive ? "2px solid #1a237e" : "1px solid #d0d7ff",
                      background: isActive ? "#e8eaf6" : "#fff",
                      cursor: "pointer",
                      fontWeight: 600,
                      minWidth: 70,
                    }}
                  >
                    ${amount}
                  </button>
                );
              })}
            </div>

            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ fontWeight: 600 }}>Custom amount</span>
              <input
                type="number"
                min="1"
                max={remainingCapacity || MAX_BALANCE}
                step="1"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="Enter whole dollars"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid #d0d7ff",
                  fontSize: 16,
                }}
              />
              <small style={{ color: "#555" }}>
                Current balance: ${currentBalance.toLocaleString()} · Limit: ${MAX_BALANCE.toLocaleString()}
              </small>
            </label>

            <ErrorMessage>{status.error}</ErrorMessage>
            {status.success ? (
              <div
                role="alert"
                style={{
                  margin: "6px 0",
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "linear-gradient(120deg, rgba(26,35,126,0.12), rgba(26,35,126,0.18))",
                  color: "#0f172a",
                  fontWeight: 700,
                  boxShadow: "0 8px 16px rgba(0,0,0,0.06)",
                }}
              >
                {status.success}
              </div>
            ) : null}
            <button
              type="submit"
              disabled={status.loading}
              style={{
                marginTop: 4,
                padding: "12px 14px",
                background: "#1a237e",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                fontWeight: 700,
                cursor: status.loading ? "wait" : "pointer",
              }}
            >
              {status.loading ? "Processing…" : "Top Up"}
            </button>
          </SectionCard>
        </form>
      </div>
    </div>
  );
}

function BalanceHeader({ currentBalance, remainingCapacity }) {
  return (
    <div
      style={{
        borderRadius: 14,
        background: "linear-gradient(120deg, #0d47a1, #1976d2)",
        color: "#fff",
        padding: 18,
        boxShadow: "0 12px 30px rgba(0,0,0,0.16)",
        marginBottom: 12,
      }}
    >
      <p style={{ margin: 0, opacity: 0.8, letterSpacing: 0.3 }}>Current balance</p>
      <p style={{ margin: "4px 0 6px", fontSize: 30, fontWeight: 700 }}>${currentBalance.toLocaleString()}</p>
    </div>
  );
}

function SectionCard({ children, tone = "default" }) {
  const palette =
    tone === "muted"
      ? { bg: "#f8f9fb", border: "#e0e7ff" }
      : { bg: "#fff", border: "#e0e0e0" };
  return (
    <div
      style={{
        border: `1px solid ${palette.border}`,
        borderRadius: 12,
        padding: 16,
        background: palette.bg,
        boxShadow: "0 6px 16px rgba(0,0,0,0.06)",
        display: "grid",
        gap: 10,
        alignContent: "start",
        minWidth: 0,
      }}
    >
      {children}
    </div>
  );
}
