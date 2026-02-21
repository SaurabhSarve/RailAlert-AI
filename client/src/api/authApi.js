import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const authClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" }
});

export function registerUser(payload) {
  return authClient.post("/auth/register", payload);
}

export function loginUser(payload) {
  return authClient.post("/auth/login", payload);
}

export function getProfile(token) {
  return authClient.get("/auth/me", {
    headers: { Authorization: `Bearer ${token}` }
  });
}
