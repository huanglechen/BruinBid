import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { adminFetchJSON } from "../../lib/adminApi";
import { formatSqlDateAsLocal } from "../../lib/dates";

export default function UserDetailPage() {
  const { userId } = useParams();
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const data = await adminFetchJSON(`/users/${userId}`);
        if (cancelled) return;
        setUser(data);
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load user");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <AdminLayout
      title={user ? user.username : "User detail"}
      subtitle={user ? `User #${user.user_id} · ${user.email}` : "Loading user…"}
    >
      {error ? <div style={{ color: "#fca5a5", marginBottom: 12 }}>{error}</div> : null}
      {loading && !user ? <div style={{ color: "#9ca3af" }}>Loading…</div> : null}
      {user ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14, marginBottom: 16 }}>
          <Card label="Role" value={<RoleBadge role={user.role} />} />
          <Card label="Balance" value={formatCurrency(user.balance)} />
          <Card label="Joined" value={formatSqlDateAsLocal(user.created_at) || "—"} />
          <Card label="Last login" value={formatSqlDateAsLocal(user.last_login) || "—"} />
          <Card label="Auctions listed" value={user.auctions_count ?? 0} />
          <Card label="Bids placed" value={user.bids_count ?? 0} />
        </div>
      ) : null}

      {user?.bio ? (
        <div style={{ marginBottom: 16, padding: 12, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
          <div style={{ color: "#94a3b8", textTransform: "uppercase", fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Bio</div>
          <div style={{ color: "#e5e7eb", lineHeight: 1.5 }}>{user.bio}</div>
        </div>
      ) : null}

      <div style={{ display: "flex", gap: 12 }}>
        <Link to={`/admin/auctions?seller_id=${userId}`} style={linkButton}>
          View their auctions
        </Link>
        <Link to={`/admin/auctions`} style={linkButton}>
          Back to auctions
        </Link>
      </div>
    </AdminLayout>
  );
}

function RoleBadge({ role }) {
  const palette =
    role === "admin"
      ? { background: "#fef3c7", color: "#92400e" }
      : { background: "#e0f2fe", color: "#075985" };
  return (
    <span style={{ padding: "6px 10px", borderRadius: 999, fontWeight: 700, fontSize: 12, ...palette }}>
      {role || "user"}
    </span>
  );
}

function Card({ label, value }) {
  return (
    <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ color: "#94a3b8", fontSize: 12, textTransform: "uppercase", marginBottom: 4, fontWeight: 700 }}>{label}</div>
      <div style={{ color: "#e5e7eb", fontSize: 18, fontWeight: 800 }}>{value}</div>
    </div>
  );
}

function formatCurrency(value) {
  if (value == null) return "—";
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

const linkButton = {
  background: "#0b1224",
  color: "#e5e7eb",
  border: "1px solid rgba(255,255,255,0.08)",
  padding: "10px 12px",
  borderRadius: 10,
  textDecoration: "none",
  fontWeight: 700,
};
