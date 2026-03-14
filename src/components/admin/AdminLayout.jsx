import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const NAV_LINKS = [
  { to: "/admin/auctions", label: "Auctions" },
  { to: "/admin/users", label: "Users" },
];

export default function AdminLayout({ title, subtitle, actions, children }) {
  const { logout, user } = useAuth();
  const location = useLocation();

  return (
    <div style={{ minHeight: "100vh", background: "#0f172a", color: "#0b1021" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 22px",
          background: "linear-gradient(120deg, #111827, #0f172a)",
          color: "#e5e7eb",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Link to="/admin/auctions" style={{ color: "#e5e7eb", fontWeight: 700, fontSize: 20, textDecoration: "none" }}>
            BruinBid <span style={{ color: "#67e8f9" }}>Admin</span>
          </Link>
          <span style={{ color: "#9ca3af", fontSize: 13 }}>control room</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {user ? (
            <span style={{ fontSize: 13, color: "#9ca3af" }}>
              {user.username} · <strong style={{ color: "#e5e7eb" }}>{user.role}</strong>
            </span>
          ) : null}
          <button
            onClick={logout}
            style={{
              border: "1px solid rgba(255,255,255,0.2)",
              background: "transparent",
              color: "#e5e7eb",
              padding: "6px 12px",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            Logout
          </button>
        </div>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", minHeight: "calc(100vh - 72px)" }}>
        <aside
          style={{
            background: "#0b1224",
            borderRight: "1px solid rgba(255,255,255,0.06)",
            padding: "20px 16px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {NAV_LINKS.map((link) => {
              const active = location.pathname.startsWith(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  style={{
                    color: active ? "#0f172a" : "#e5e7eb",
                    background: active ? "#67e8f9" : "transparent",
                    padding: "10px 12px",
                    borderRadius: 10,
                    fontWeight: 600,
                    textDecoration: "none",
                    transition: "all 120ms ease",
                  }}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </aside>

        <main style={{ padding: "28px 32px", background: "#0f172a" }}>
          <div
            style={{
              background: "#0b1224",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 14,
              padding: "20px",
              marginBottom: 20,
              color: "#e5e7eb",
              boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
              <div>
                <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>{title}</h1>
                {subtitle ? (
                  <p style={{ margin: "6px 0 0", color: "#9ca3af", maxWidth: 760 }}>{subtitle}</p>
                ) : null}
              </div>
              {actions ? <div style={{ display: "flex", gap: 8 }}>{actions}</div> : null}
            </div>
          </div>
          <div style={{ color: "#e5e7eb" }}>{children}</div>
        </main>
      </div>
    </div>
  );
}
