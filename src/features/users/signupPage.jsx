import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import ErrorMessage from '../../components/ErrorMessage';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateForm({ username, email, password, confirmPassword }) {
  const trimmedUsername = username.trim();
  const trimmedEmail = email.trim().toLowerCase();

  if (!trimmedUsername) {
    return { error: "Username is required.", payload: null };
  }
  if (!EMAIL_REGEX.test(trimmedEmail)) {
    return { error: "Please enter a valid email address.", payload: null };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match.", payload: null };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters long.", payload: null };
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return { error: "Password must include lowercase, uppercase, and a number.", payload: null };
  }

  return { error: "", payload: { username: trimmedUsername, email: trimmedEmail, password } };
}

function SignupPage() {
  const [form, setForm] = useState({ username: '', email: '', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const checkUsernameAvailability = async (username) => {
    const res = await fetch(`/api/users/check?username=${encodeURIComponent(username)}`);
    if (!res.ok) {
      throw new Error('Unable to verify username availability.');
    }
    const data = await res.json();
    return data.available;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const { error: validationError, payload } = validateForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const usernameAvailable = await checkUsernameAvailability(payload.username);
      if (!usernameAvailable) {
        setError('Username already exists. Please choose another one.');
        return;
      }

      const attemptSignup = async () => fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      // Best-effort retry in case the API server is still warming up
      let response;
      try {
        response = await attemptSignup();
      } catch (_) {
        await new Promise((res) => setTimeout(res, 250));
        response = await attemptSignup();
      }

      if (response.ok) {
        navigate('/login');
      } else {
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const errorData = await response.json();
          if (errorData.error === 'Email or username already exists.') {
            setError('Email already exists. Please use another one.');
          } else {
            setError(errorData.error || 'Registration failed. Please try again.');
          }
        } else {
          setError(`API Error: ${response.status} ${response.statusText}. Server sent a non-JSON response.`);
        }
      }
    } catch (err) {
      console.error('Registration fetch failed:', err);
      setError('A network error occurred. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="Create an account" subtitle="Access bidding, listings, and private messages with a single login." maxWidth={520}>
      <form
        onSubmit={handleSubmit}
        style={{
          border: "1px solid #e0e0e0",
          borderRadius: 16,
          padding: 24,
          background: "#fff",
          boxShadow: "0 12px 30px rgba(0,0,0,0.04)",
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <label>
          Username
          <input
            name="username"
            type="text"
            value={form.username}
            onChange={handleChange}
            required
            style={{ width: "100%", marginTop: 4 }}
          />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            required
            style={{ width: "100%", marginTop: 4 }}
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            required
            style={{ width: "100%", marginTop: 4 }}
          />
          <small style={{ color: '#555', display: 'block', marginTop: 4 }}>
            Minimum 8 characters with upper, lower, and a number.
          </small>
        </label>
        <label>
          Confirm Password
          <input
            name="confirmPassword"
            type="password"
            value={form.confirmPassword}
            onChange={handleChange}
            required
            style={{ width: "100%", marginTop: 4 }}
          />
        </label>

        <ErrorMessage>{error}</ErrorMessage>

        <button type="submit" disabled={loading} className="nav-pill nav-pill--primary" style={{ alignSelf: "flex-start" }}>
          {loading ? 'Creating account...' : 'Create Account'}
        </button>
        <small style={{ color: "#555" }}>
          Already have an account? <Link to="/login">Log in</Link>.
        </small>
      </form>
    </Layout>
  );
}

export default SignupPage;
