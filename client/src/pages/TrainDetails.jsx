import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getTrainDetails } from "../api/trainApi";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";

export default function TrainDetails() {
  const { trainNumber } = useParams();
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDetails() {
      setLoading(true);
      setError("");
      try {
        const response = await getTrainDetails(trainNumber, token);
        setData(response?.data || null);
      } catch {
        setError("Unable to load train details.");
      } finally {
        setLoading(false);
      }
    }

    fetchDetails();
  }, [token, trainNumber]);

  return (
    <main>
      <Navbar />
      <div className="app-shell">
        <section className="panel">
          <h1 className="page-title" style={{ fontSize: "1.8rem" }}>
            Train {trainNumber}
          </h1>
          <Link to="/">Back to dashboard</Link>
        </section>
        {loading && <section className="panel"><p className="muted">Loading train details...</p></section>}
        {error && <section className="panel"><p className="status-error">{error}</p></section>}
        {!loading && !error && (
          <section className="panel">
            <h3 className="panel-title">Raw Service Response</h3>
            <pre className="json-view">{JSON.stringify(data, null, 2)}</pre>
          </section>
        )}
      </div>
    </main>
  );
}
