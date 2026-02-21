import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";

const mapboxToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
if (typeof mapboxgl.setTelemetryEnabled === "function") {
  mapboxgl.setTelemetryEnabled(false);
}

export default function TrainRouteMap({
  userLocation,
  stationLocation,
  destinationStation,
  routeGeometry,
  trainRouteGeometry
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!mapboxToken || !mapContainerRef.current || !userLocation || !stationLocation) {
      return;
    }

    mapboxgl.accessToken = mapboxToken;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: [userLocation.lng, userLocation.lat],
      zoom: 12
    });

    mapRef.current = map;

    map.on("load", () => {
      const hasTrainDestination =
        destinationStation &&
        destinationStation.location &&
        Number.isFinite(destinationStation.location.lat) &&
        Number.isFinite(destinationStation.location.lng);
      const activeRoute =
        hasTrainDestination && trainRouteGeometry?.type === "LineString"
          ? trainRouteGeometry
          : routeGeometry;

      new mapboxgl.Marker({ color: "#ef4444" })
        .setLngLat([stationLocation.lng, stationLocation.lat])
        .setPopup(new mapboxgl.Popup().setText("Boarding station"))
        .addTo(map);

      if (hasTrainDestination) {
        new mapboxgl.Marker({ color: "#16a34a" })
          .setLngLat([destinationStation.location.lng, destinationStation.location.lat])
          .setPopup(new mapboxgl.Popup().setText("Destination station"))
          .addTo(map);
      } else {
        new mapboxgl.Marker({ color: "#2563eb" })
          .setLngLat([userLocation.lng, userLocation.lat])
          .setPopup(new mapboxgl.Popup().setText("Your location"))
          .addTo(map);
      }

      if (activeRoute?.type === "LineString" && Array.isArray(activeRoute.coordinates)) {
        map.addSource("route", {
          type: "geojson",
          data: {
            type: "Feature",
            geometry: activeRoute
          }
        });

        map.addLayer({
          id: "route-line",
          type: "line",
          source: "route",
          layout: {
            "line-join": "round",
            "line-cap": "round"
          },
          paint: {
            "line-color": "#0f766e",
            "line-width": 4
          }
        });
      }

      const bounds = new mapboxgl.LngLatBounds();
      bounds.extend([stationLocation.lng, stationLocation.lat]);
      if (hasTrainDestination) {
        bounds.extend([destinationStation.location.lng, destinationStation.location.lat]);
      } else {
        bounds.extend([userLocation.lng, userLocation.lat]);
      }
      map.fitBounds(bounds, { padding: 60, maxZoom: 13 });
    });

    return () => {
      map.remove();
    };
  }, [userLocation, stationLocation, routeGeometry, destinationStation, trainRouteGeometry]);

  if (!mapboxToken) {
    return (
      <section className="panel">
        <p className="status-error" style={{ margin: 0 }}>
          VITE_MAPBOX_ACCESS_TOKEN missing. Map preview disabled.
        </p>
      </section>
    );
  }

  return (
    <section className="panel">
      <h3 className="panel-title">Train Route Map</h3>
      <div ref={mapContainerRef} style={{ height: 360, borderRadius: 8 }} />
    </section>
  );
}
