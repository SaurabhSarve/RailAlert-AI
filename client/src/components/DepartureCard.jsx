import formatTime from "../utils/formatTime";

export default function DepartureCard({ data }) {
  if (!data) return null;

  return (
    <section className="panel">
      <h3 className="panel-title">Departure Snapshot</h3>
      <div className="grid-two">
        <div>
          <p><strong>Train:</strong> {data.trainName || data.trainNumber || "N/A"}</p>
          <p><strong>From:</strong> {data.from || "N/A"}</p>
          <p><strong>To:</strong> {data.to || "N/A"}</p>
          <p><strong>Departure:</strong> {formatTime(data.eta || data.departureTime)}</p>
        </div>
        <div>
          <p><strong>Travel Time:</strong> {data.estimatedTravelMinutes ?? "N/A"} min</p>
          <p><strong>Distance:</strong> {data.distanceKm ?? "N/A"} km</p>
          <p><strong>Traffic:</strong> {data.trafficLevel || "N/A"}</p>
          <p><strong>Leave By:</strong> {formatTime(data.recommendedLeaveAt)}</p>
        </div>
      </div>
    </section>
  );
}
