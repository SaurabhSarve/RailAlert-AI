import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const userClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" }
});

export function updateNotificationSettings(payload, token) {
  return userClient.patch("/users/notifications", payload, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}
