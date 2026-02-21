import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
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
      await register(form);
      navigate("/login");
    } catch {
      setError("Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-wrap">
      <section className="auth-card">
      <h1 className="page-title" style={{ fontSize: "1.7rem" }}>Create Account</h1>
      <p className="muted">Set up your profile and start receiving smart train alerts.</p>
      <form onSubmit={onSubmit} className="auth-form">
        <input name="name" placeholder="Name" onChange={onChange} value={form.name} />
        <input name="email" placeholder="Email" onChange={onChange} value={form.email} />
        <input
          name="password"
          type="password"
          placeholder="Password"
          onChange={onChange}
          value={form.password}
        />
        <button type="submit" disabled={loading}>
          {loading ? "Creating..." : "Create Account"}
        </button>
      </form>
      {error && <p className="status-error">{error}</p>}
      <p className="muted">
        Already have an account? <Link to="/login">Login</Link>
      </p>
      </section>
    </main>
  );
}
