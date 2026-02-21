import { useState } from "react";

export default function PnrForm({ onSubmit, loading }) {
  const [pnr, setPnr] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    if (!pnr.trim()) return;
    onSubmit(pnr.trim());
  }

  return (
    <form onSubmit={handleSubmit} className="panel">
      <h3 className="panel-title">Check PNR</h3>
      <p className="muted" style={{ marginTop: -6 }}>
        Enter a valid 10-digit PNR to fetch departure intelligence.
      </p>
      <div className="row">
      <input
        value={pnr}
        onChange={(event) => setPnr(event.target.value)}
        placeholder="Enter PNR number"
        maxLength={10}
      />
      <button type="submit" disabled={loading}>
        {loading ? "Checking..." : "Check"}
      </button>
      </div>
    </form>
  );
}
