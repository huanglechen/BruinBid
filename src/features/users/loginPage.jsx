import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "../../components/Layout";
import ErrorMessage from "../../components/ErrorMessage";
import { useAuth } from "../../context/AuthContext";

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (response.ok) {
        const data = await response.json();
        // Ensure token is stored in localStorage immediately (before state update)
        localStorage.setItem("bruinbid:token", data.token);
        localStorage.setItem("bruinbid:user", JSON.stringify(data.user));
        // Update state (which will also save to localStorage via useEffect, but we've already done it)
        login(data.token, data.user);
        // Small delay to ensure state is updated before navigation
        // This prevents components from loading before auth context is ready
        await new Promise(resolve => setTimeout(resolve, 50));
        navigate("/");
      } else {
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const errorData = await response.json();
          setError(errorData.error || "Login failed. Please try again.");
        } else {
          setError(`API Error: ${response.status} ${response.statusText}.`);
        }
      }
    } catch (err) {
      setError("A network error occurred. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="Welcome back" subtitle="Sign in to bid, list, and message other Bruins." maxWidth={520}>
      <form
        onSubmit={handleSubmit}
        style={{
          border: "1px solid #e0e0e0",
          borderRadius: 16,
          padding: 24,
          background: "#fff",
          boxShadow: "0 12px 30px rgba(0,0,0,0.04)",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: "100%", marginTop: 4 }}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ width: "100%", marginTop: 4 }}
          />
        </label>

        <ErrorMessage>{error}</ErrorMessage>
        <button type="submit" disabled={loading} className="nav-pill nav-pill--primary" style={{ alignSelf: "flex-start" }}>
          {loading ? "Logging in…" : "Log In"}
        </button>
        <small style={{ color: "#555" }}>
          New here? <Link to="/signup">Create an account</Link>.
        </small>
      </form>
    </Layout>
  );
}

export default LoginPage;
