import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function onChange(event) {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(form);
      navigate("/");
    } catch {
      setError("Login failed. Check credentials.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-wrap">
      <section className="auth-card">
      <h1 className="page-title" style={{ fontSize: "1.7rem" }}>Welcome Back</h1>
      <p className="muted">Sign in to manage your train alerts and departure plans.</p>
      <form onSubmit={onSubmit} className="auth-form">
        <input name="email" placeholder="Email" onChange={onChange} value={form.email} />
        <input
          name="password"
          type="password"
          placeholder="Password"
          onChange={onChange}
          value={form.password}
        />
        <button type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
      {error && <p className="status-error">{error}</p>}
      <p className="muted">
        New user? <Link to="/register">Register</Link>
      </p>
      </section>
    </main>
  );
}
