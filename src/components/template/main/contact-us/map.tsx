"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap } from "leaflet";

const POSITION: [number, number] = [51.505, -0.09];
const LOCATION_URL = "https://www.openstreetmap.org/?mlat=51.505&mlon=-0.09#map=13/51.505/-0.09";

export default function Map() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let map: LeafletMap | undefined;

    void import("leaflet").then(
      ({ default: L }) => {
        if (disposed || !container.isConnected) return;

        map = L.map(container, {
          center: POSITION,
          zoom: 13,
          scrollWheelZoom: false,
          zoomAnimation: false,
          fadeAnimation: false,
          markerZoomAnimation: false,
        });

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 19,
        }).addTo(map);

        L.circleMarker(POSITION, {
          radius: 8,
          color: "#fff",
          fillColor: "#a84d3f",
          fillOpacity: 1,
          weight: 3,
        }).addTo(map).bindTooltip("SET KIDS");
      },
      () => {
        // The directions link remains available when the map cannot load.
      },
    );

    return () => {
      disposed = true;
      map?.remove();
    };
  }, []);

  return (
    <div className="relative h-full min-h-[350px]">
      <div ref={containerRef} className="absolute inset-0 z-0" aria-label="Store location map" />
      <a
        href={LOCATION_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute top-3 right-3 z-1 bg-shop-surface px-3 py-2 text-sm font-medium text-shop-brown shadow-card dark:bg-ink-900 dark:text-white"
      >
        Open in OpenStreetMap
      </a>
    </div>
  );
}
