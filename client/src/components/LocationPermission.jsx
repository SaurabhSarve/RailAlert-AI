import { useEffect } from "react";
import useLocation from "../hooks/useLocation";

export default function LocationPermission({ onLocationChange }) {
  const { location, error, loading, requestLocation } = useLocation();

  useEffect(() => {
    if (location && onLocationChange) {
      onLocationChange(location);
    }
  }, [location, onLocationChange]);

  return (
    <section className="panel">
      <h3 className="panel-title">Location Access</h3>
      <p className="muted" style={{ marginTop: -6 }}>
        Enable location to calculate current travel time and route.
      </p>
      <button onClick={requestLocation} disabled={loading}>
        {loading ? "Locating..." : "Enable Location"}
      </button>
      {location && (
        <p className="muted">
          Current position: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
        </p>
      )}
      {error && <p className="status-error">{error}</p>}
    </section>
  );
}
