import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { adminFetchJSON } from "../../lib/adminApi";
import { formatSqlDateAsLocal } from "../../lib/dates";

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page, page_size: pageSize });
        if (query.trim()) params.set("q", query.trim());
        const data = await adminFetchJSON(`/users?${params.toString()}`);
        if (cancelled) return;
        setUsers(data.users || []);
        setTotal(data.total || 0);
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load users");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [page, pageSize, query]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / pageSize)), [total, pageSize]);

  return (
    <AdminLayout
      title="Users"
      subtitle="Browse all users with roles, balances, and recent activity."
      actions={
        <input
          type="search"
          placeholder="Search username or email"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          style={pillInput}
        />
      }
    >
      {error ? <div style={{ color: "#fca5a5", marginBottom: 12 }}>{error}</div> : null}
      {loading ? (
        <div style={{ color: "#9ca3af" }}>Loading users…</div>
      ) : (
        <div style={{ border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, overflow: "hidden" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1.5fr 0.8fr 1fr 1fr", background: "#0b1224", padding: "10px 12px", color: "#94a3b8", fontWeight: 700, fontSize: 12, textTransform: "uppercase" }}>
            <span>User</span>
            <span>Email</span>
            <span>Role</span>
            <span>Balance</span>
            <span>Created</span>
          </div>
          {users.length === 0 ? (
            <div style={{ padding: 16, color: "#94a3b8" }}>No users found.</div>
          ) : (
            users.map((u) => (
              <div
                key={u.user_id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.5fr 1.5fr 0.8fr 1fr 1fr",
                  padding: "12px",
                  background: "rgba(255,255,255,0.02)",
                  borderTop: "1px solid rgba(255,255,255,0.05)",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <div>
                  <Link to={`/admin/users/${u.user_id}`} style={{ color: "#e5e7eb", fontWeight: 700, textDecoration: "none" }}>
                    {u.username}
                  </Link>
                  <div style={{ color: "#9ca3af", fontSize: 12 }}>#{u.user_id}</div>
                </div>
                <div style={{ color: "#e5e7eb" }}>{u.email}</div>
                <div>
                  <RoleBadge role={u.role} />
                </div>
                <div style={{ color: "#e5e7eb", fontWeight: 700 }}>{formatCurrency(u.balance)}</div>
                <div style={{ color: "#e5e7eb" }}>{formatSqlDateAsLocal(u.created_at) || "—"}</div>
              </div>
            ))
          )}
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14, color: "#94a3b8" }}>
        <span>
          Page {page} / {totalPages} · {total} users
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
  minWidth: 220,
};

const pagerButton = {
  background: "#0b1224",
  color: "#e5e7eb",
  border: "1px solid rgba(255,255,255,0.08)",
  padding: "8px 10px",
  borderRadius: 10,
  cursor: "pointer",
};
