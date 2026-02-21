import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const trainClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" }
});

export function getTrainByPnr(pnr, token, userLocation) {
  return trainClient.get(`/trains/pnr/${pnr}`, {
    params: userLocation
      ? {
          lat: userLocation.latitude,
          lng: userLocation.longitude
        }
      : {},
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}

export function getTrainDetails(trainNumber, token) {
  return trainClient.get(`/trains/${trainNumber}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}
