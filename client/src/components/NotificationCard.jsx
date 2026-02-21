export default function NotificationCard({
  alerts,
  onTestSend,
  onSendNow,
  onStartTracking,
  testingAlertId,
  sendingAlertId,
  trackingAlertId
}) {
  return (
    <section className="panel">
      <h3 className="panel-title">Alerts</h3>
      {!alerts?.length && <p className="muted">No alerts yet.</p>}
      {alerts?.map((alert) => (
        <div
          key={alert._id || alert.id}
          className="alert-item"
        >
          <p style={{ margin: 0 }}>{alert.message || JSON.stringify(alert)}</p>
          <div className="row">
            <button
              type="button"
              onClick={() => onTestSend?.(alert)}
              disabled={testingAlertId === (alert._id || alert.id)}
            >
              {testingAlertId === (alert._id || alert.id) ? "Sending..." : "Send Test Alert"}
            </button>
            <button
              className="btn-warning"
              type="button"
              onClick={() => onSendNow?.(alert)}
              disabled={sendingAlertId === (alert._id || alert.id)}
            >
              {sendingAlertId === (alert._id || alert.id) ? "Sending..." : "Send Real Alert"}
            </button>
            <button
              type="button"
              onClick={() => onStartTracking?.(alert)}
              disabled={trackingAlertId === (alert._id || alert.id)}
            >
              {trackingAlertId === (alert._id || alert.id) ? "Tracking..." : "Start Live Tracking"}
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
