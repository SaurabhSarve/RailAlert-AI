import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const alertClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" }
});

export function getAlerts(token) {
  return alertClient.get("/alerts", {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}

export function createAlert(payload, token) {
  return alertClient.post("/alerts", payload, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}

export function sendTestAlert(alertId, token) {
  return alertClient.post(`/alerts/${alertId}/test-send`, {}, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}

export function sendRealAlert(alertId, token, payload = {}) {
  return alertClient.post(`/alerts/${alertId}/send-now`, payload, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}

export function updateJourneyLocation(alertId, payload, token) {
  return alertClient.patch(`/alerts/${alertId}/location`, payload, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}
