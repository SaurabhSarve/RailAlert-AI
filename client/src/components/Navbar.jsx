import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link className="brand" to="/">
          Smart Train
        </Link>
        <Link to="/">Dashboard</Link>
        <span className="spacer muted">{user?.name || "User"}</span>
        <button className="btn-subtle" onClick={logout}>
          Logout
        </button>
      </div>
    </nav>
  );
}
