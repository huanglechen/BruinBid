import { useEffect, useMemo, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import ErrorMessage from "../../components/ErrorMessage";
import { useAuth } from "../../context/AuthContext";
import { fetchJSON } from "../../lib/fetcher";

const currency = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export default function MyBalancePage() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", data: null });

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user?.user_id) return;
      setState((prev) => ({ ...prev, loading: true, error: "" }));
      try {
        const data = await fetchJSON(`/api/users/${user.user_id}/balance`);
        if (!active) return;
        setState({ loading: false, error: "", data });
      } catch (err) {
        if (!active) return;
        setState({ loading: false, error: err?.message || "Failed to load balance.", data: null });
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.user_id]);

  const figures = useMemo(() => {
    const available = state.data?.available ?? 0;
    const reserved = state.data?.reserved ?? 0;
    const total = state.data?.total ?? available + reserved;
    return {
      available,
      reserved,
      total,
    };
  }, [state.data]);

  const totalForProgress = figures.total || figures.available + figures.reserved;
  const availablePercent = totalForProgress > 0 ? Math.round((figures.available / totalForProgress) * 100) : 0;
  const reservedPercent = totalForProgress > 0 ? Math.max(0, 100 - availablePercent) : 0;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="balance-tab-content">
      {/* Optional: Add a local header if you want, but ProfilePage usually has the name */}

      {state.loading ? (
        <div>Loading Financial Data...</div>
      ) : (
        <>
          <ErrorMessage>{state.error}</ErrorMessage>
          {!state.error && (
            // Assuming BalanceHero is a component you have
            <BalanceHero 
               figures={figures} 
               availablePercent={availablePercent} 
               reservedPercent={reservedPercent} 
            />
          )}
        </>
      )}

      <div style={{ marginTop: 24 }}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link to="/profile/topup" className="nav-button">
            Top Up
          </Link>
          <Link to="/profile/withdraw" className="nav-button nav-button--gold">
            Withdraw
          </Link>
        </div>
      </div>
    </div>
  );
}

function BalanceHero({ figures, availablePercent, reservedPercent }) {
  const overviewTitle = "Balance overview";
  const overviewBody =
    "Funds held for active bids release automatically when you are outbid or when auctions close. Available funds can be used immediately for bids, top ups, or withdrawals.";
  return (
    <div
      style={{
        borderRadius: 14,
        background: "linear-gradient(120deg, #0d47a1, #1976d2)",
        color: "#fff",
        padding: 20,
        boxShadow: "0 12px 30px rgba(0,0,0,0.16)",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
        gap: 16,
        alignItems: "center",
        marginBottom: 12,
      }}
    >
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, opacity: 0.9, letterSpacing: 0.3 }}>
          <p style={{ margin: 0 }}>Account total</p>
          <InfoDot titleText={overviewTitle} bodyText={overviewBody} />
        </div>
        <p style={{ margin: "4px 0 6px", fontSize: 32, fontWeight: 700 }}>{currency.format(figures.total ?? 0)}</p>
        <div
          style={{
            height: 12,
            borderRadius: 999,
            background: "rgba(255,255,255,0.2)",
            overflow: "hidden",
            display: "flex",
          }}
        >
          <div style={{ width: `${availablePercent}%`, background: "rgba(255,255,255,0.85)" }} />
          <div style={{ width: `${reservedPercent}%`, background: "rgba(255,255,255,0.45)" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginTop: 6, opacity: 0.9 }}>
          <span>Available {availablePercent}%</span>
          <span>Reserved {reservedPercent}%</span>
        </div>
      </div>

      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
          <StatPill label="Available balance" value={figures.available} tone="available" description="You can bid or withdraw." />
          <StatPill label="Reserved in bids" value={figures.reserved} tone="reserved" description="Held while you're leading." />
        </div>
      </div>
    </div>
  );
}

const PILL_TONES = {
  available: {
    border: "rgba(255,255,255,0.45)",
    bg: "linear-gradient(120deg, rgba(255,255,255,0.18), rgba(255,255,255,0.06))",
    accent: "#ffffff",
    body: "rgba(255,255,255,0.9)",
  },
  reserved: {
    border: "rgba(255,255,255,0.45)",
    bg: "linear-gradient(120deg, rgba(251,192,45,0.85), rgba(245,127,23,0.85))",
    accent: "#2c2000",
    body: "#2c2000",
  },
};

function StatPill({ label, value, description, tone = "available" }) {
  const colors = PILL_TONES[tone] || PILL_TONES.available;
  return (
    <div
      style={{
        border: `1px solid ${colors.border}`,
        borderRadius: 12,
        padding: 12,
        background: colors.bg,
        color: colors.body || colors.accent,
      }}
    >
      <p style={{ margin: "0 0 6px", fontWeight: 700, color: colors.accent }}>{label}</p>
      <p style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 700, color: colors.accent }}>
        {currency.format(value ?? 0)}
      </p>
      <p style={{ margin: 0, opacity: 0.9, color: colors.body || colors.accent }}>{description}</p>
    </div>
  );
}

function InfoDot({ titleText = "Info", bodyText = "" }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const openTip = () => setOpen(true);
  const toggle = () => setOpen((prev) => !prev);
  const handleBlur = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setOpen(false);
    }
  };
  return (
    <span style={{ position: "relative", display: "inline-flex" }}>
      <button
        type="button"
        onMouseEnter={openTip}
        onFocus={openTip}
        onMouseLeave={close}
        onBlur={handleBlur}
        onClick={toggle}
        aria-label={`${titleText}: ${bodyText}`}
        aria-expanded={open}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        width: 18,
        height: 18,
        borderRadius: "50%",
        border: "1px solid rgba(255,255,255,0.9)",
        color: "#fff",
        background: "linear-gradient(145deg, #0d47a1, #1565c0)",
        boxShadow: "0 4px 10px rgba(0,0,0,0.18)",
        fontSize: 12,
        fontWeight: 700,
        cursor: "pointer",
        padding: 0,
        lineHeight: 1,
      }}
      >
        ?
      </button>
      {open ? (
        <span
          role="tooltip"
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: "50%",
            transform: "translateX(-50%)",
            whiteSpace: "normal",
            background: "#0d47a1",
            color: "#fff",
            borderRadius: 8,
            padding: "10px 12px",
            fontSize: 12,
            boxShadow: "0 10px 24px rgba(0,0,0,0.18)",
            border: "1px solid #0d47a1",
            zIndex: 5,
            maxWidth: 320,
            minWidth: 220,
            lineHeight: 1.5,
            textAlign: "left",
          }}
        >
          <strong style={{ display: "block", marginBottom: 6, color: "#fff" }}>{titleText}</strong>
          <span>{bodyText}</span>
        </span>
      ) : null}
    </span>
  );
}
