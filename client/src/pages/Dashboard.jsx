import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  createAlert,
  getAlerts,
  sendRealAlert,
  sendTestAlert,
  updateJourneyLocation
} from "../api/alertApi";
import { updateNotificationSettings } from "../api/userApi";
import { getTrainByPnr } from "../api/trainApi";
import DepartureCard from "../components/DepartureCard";
import LocationPermission from "../components/LocationPermission";
import Navbar from "../components/Navbar";
import NotificationCard from "../components/NotificationCard";
import PnrForm from "../components/PnrForm";
import TrainRouteMap from "../components/TrainRouteMap";
import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { token, user } = useAuth();
  const [trainData, setTrainData] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [loadingTrain, setLoadingTrain] = useState(false);
  const [creatingAlert, setCreatingAlert] = useState(false);
  const [testingAlertId, setTestingAlertId] = useState(null);
  const [sendingAlertId, setSendingAlertId] = useState(null);
  const [savingPreference, setSavingPreference] = useState(false);
  const [notificationPreference, setNotificationPreference] = useState(
    user?.notificationPreference || "push"
  );
  const [trackingAlertId, setTrackingAlertId] = useState(null);
  const trackingIntervalRef = useRef(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    setNotificationPreference(user?.notificationPreference || "push");
  }, [user?.notificationPreference]);

  async function handlePnrSearch(pnr) {
    setLoadingTrain(true);
    setError("");
    setSuccess("");

    if (!userLocation) {
      setError("Enable location before checking PNR for real-time estimation.");
      setLoadingTrain(false);
      return;
    }

    try {
      const [trainResponse, alertsResponse] = await Promise.all([
        getTrainByPnr(pnr, token, userLocation),
        getAlerts(token).catch(() => ({ data: [] }))
      ]);

      setTrainData(trainResponse?.data || null);
      setAlerts(alertsResponse?.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to fetch train details for this PNR.");
    } finally {
      setLoadingTrain(false);
    }
  }

  async function handleCreateAlert() {
    if (!trainData?.pnr || !userLocation) {
      setError("Search with PNR and enable location first.");
      return;
    }

    setCreatingAlert(true);
    setError("");
    setSuccess("");

    try {
      await createAlert(
        {
          pnr: trainData.pnr,
          userLocation: {
            lat: userLocation.latitude,
            lng: userLocation.longitude
          }
        },
        token
      );

      const alertsResponse = await getAlerts(token);
      setAlerts(alertsResponse?.data || []);
      setSuccess("Alert created. You can send test alert now.");
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to create alert.");
    } finally {
      setCreatingAlert(false);
    }
  }

  async function handleTestSend(alert) {
    const alertId = alert?._id || alert?.id;
    if (!alertId) return;

    setTestingAlertId(alertId);
    setError("");
    setSuccess("");

    try {
      const response = await sendTestAlert(alertId, token);
      setSuccess(response?.data?.message || "Test alert sent.");
      const alertsResponse = await getAlerts(token);
      setAlerts(alertsResponse?.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to send test alert.");
    } finally {
      setTestingAlertId(null);
    }
  }

  async function handleSendNow(alert) {
    const alertId = alert?._id || alert?.id;
    if (!alertId) return;

    setSendingAlertId(alertId);
    setError("");
    setSuccess("");

    try {
      let payload = {};
      if (navigator.geolocation) {
        payload = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            (position) =>
              resolve({
                lat: position.coords.latitude,
                lng: position.coords.longitude
              }),
            () => reject(new Error("Location permission denied. Please enable location for accurate travel time."))
          );
        });
      } else {
        throw new Error("Geolocation is not supported in this browser.");
      }

      const response = await sendRealAlert(alertId, token, payload);
      setSuccess(response?.data?.message || "Real alert sent.");
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to send real alert.");
    } finally {
      setSendingAlertId(null);
    }
  }

  async function handleSaveNotificationPreference() {
    setSavingPreference(true);
    setError("");
    setSuccess("");

    try {
      await updateNotificationSettings({ notificationPreference }, token);
      setSuccess(`Notification preference updated to ${notificationPreference}.`);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to update notification preference.");
    } finally {
      setSavingPreference(false);
    }
  }

  useEffect(() => {
    return () => {
      if (trackingIntervalRef.current) {
        clearInterval(trackingIntervalRef.current);
      }
    };
  }, []);

  async function sendCurrentLocationForAlert(alertId) {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported in this browser."));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            await updateJourneyLocation(
              alertId,
              {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
                started: true
              },
              token
            );
            resolve();
          } catch (err) {
            reject(err);
          }
        },
        () => reject(new Error("Location permission denied or unavailable."))
      );
    });
  }

  async function handleStartTracking(alert) {
    const alertId = alert?._id || alert?.id;
    if (!alertId) return;

    setError("");
    setSuccess("");

    try {
      await sendCurrentLocationForAlert(alertId);
      setTrackingAlertId(alertId);
      setSuccess("Live tracking started. Location will be updated every minute.");

      if (trackingIntervalRef.current) {
        clearInterval(trackingIntervalRef.current);
      }

      trackingIntervalRef.current = setInterval(async () => {
        try {
          await sendCurrentLocationForAlert(alertId);
        } catch (err) {
          setError(err?.response?.data?.message || err.message || "Failed to update live location.");
        }
      }, 60 * 1000);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to start live tracking.");
    }
  }

  return (
    <main>
      <Navbar />
      <div className="app-shell">
        <h1 className="page-title">Smart Train Command Center</h1>
        <section className="panel">
          <h3 className="panel-title">Notification Channel</h3>
          <label className="muted">
            Channel:
            <select
              style={{ marginLeft: 8, maxWidth: 280 }}
              value={notificationPreference}
              onChange={(e) => setNotificationPreference(e.target.value)}
            >
              <option value="push">Push</option>
              <option value="sms">SMS</option>
              <option value="email">Email</option>
              <option value="both">Both (SMS + Push)</option>
              <option value="all">All (SMS + Email + Push)</option>
            </select>
          </label>
          <div className="row">
          <button type="button" onClick={handleSaveNotificationPreference} disabled={savingPreference}>
            {savingPreference ? "Saving..." : "Save Notification Preference"}
          </button>
          </div>
        </section>
        <LocationPermission onLocationChange={setUserLocation} />
        <PnrForm onSubmit={handlePnrSearch} loading={loadingTrain} />
        {trainData?.pnr && (
          <button className="btn-warning" type="button" onClick={handleCreateAlert} disabled={creatingAlert}>
            {creatingAlert ? "Creating Alert..." : "Create Alert"}
          </button>
        )}
        {error && <p className="status-error">{error}</p>}
        {success && <p className="status-success">{success}</p>}
        <DepartureCard data={trainData} />
        {trainData?.userLocation && trainData?.stationLocation && (
          <TrainRouteMap
            userLocation={trainData.userLocation}
            stationLocation={trainData.stationLocation}
            destinationStation={trainData.destinationStation}
            routeGeometry={trainData.userToStationRouteGeometry || trainData.routeGeometry}
            trainRouteGeometry={trainData.trainRouteGeometry}
          />
        )}
        {trainData?.trainNumber && (
          <div className="panel">
            <Link to={`/trains/${trainData.trainNumber}`}>View full details</Link>
          </div>
        )}
        <NotificationCard
          alerts={alerts}
          onTestSend={handleTestSend}
          onSendNow={handleSendNow}
          onStartTracking={handleStartTracking}
          testingAlertId={testingAlertId}
          sendingAlertId={sendingAlertId}
          trackingAlertId={trackingAlertId}
        />
      </div>
    </main>
  );
}
