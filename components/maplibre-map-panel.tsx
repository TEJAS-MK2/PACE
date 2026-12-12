"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl, { type GeoJSONSource, type Map as MapLibreMap } from "maplibre-gl";
import { LocateFixed, MapPin, RefreshCw } from "lucide-react";

type TrackPoint = { lat: number; lon: number; at: number; accuracy?: number; altitude?: number | null };
const DEFAULT_CARTO_STYLE_URL = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const configuredStyleUrl = process.env.NEXT_PUBLIC_CARTO_STYLE_URL?.trim() || DEFAULT_CARTO_STYLE_URL;
const cartoApiKey = process.env.NEXT_PUBLIC_CARTO_API_KEY?.trim();
const STYLE_URL = cartoApiKey
  ? `${configuredStyleUrl}${configuredStyleUrl.includes("?") ? "&" : "?"}key=${encodeURIComponent(cartoApiKey)}`
  : configuredStyleUrl;

export default function MapLibreMapPanel({ points = [], live = false, compact = false }: { points?: TrackPoint[]; live?: boolean; compact?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const startMarker = useRef<maplibregl.Marker | null>(null);
  const endMarker = useRef<maplibregl.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!host.current) return;
    const instance = new maplibregl.Map({
      container: host.current,
      style: STYLE_URL,
      center: [79, 22.5],
      zoom: 4.5,
      attributionControl: { compact: true },
      cooperativeGestures: true
    });
    map.current = instance;
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    instance.on("load", () => {
      instance.addSource("pace-route", {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [] } }
      });
      instance.addLayer({
        id: "pace-route-line",
        type: "line",
        source: "pace-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#fc5200", "line-width": 5, "line-opacity": 0.96 }
      });
      setReady(true);
    });
    instance.on("error", event => {
      if (event.error) setError("The map tiles could not be loaded. Check your internet connection and try again.");
    });
    return () => {
      startMarker.current?.remove();
      endMarker.current?.remove();
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    const coordinates = points.map(point => [point.lon, point.lat] as [number, number]);
    const source = instance.getSource("pace-route") as GeoJSONSource | undefined;
    source?.setData({
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates }
    });
    if (!coordinates.length) {
      startMarker.current?.remove();
      endMarker.current?.remove();
      startMarker.current = null;
      endMarker.current = null;
      return;
    }
    if (!startMarker.current) {
      startMarker.current = new maplibregl.Marker({ color: "#fc5200" }).setLngLat(coordinates[0]).setPopup(new maplibregl.Popup().setText("Start")).addTo(instance);
    } else startMarker.current.setLngLat(coordinates[0]);
    if (coordinates.length > 1) {
      if (!endMarker.current) endMarker.current = new maplibregl.Marker({ color: "#242428" }).setLngLat(coordinates[coordinates.length - 1]).setPopup(new maplibregl.Popup().setText("Latest GPS point")).addTo(instance);
      else endMarker.current.setLngLat(coordinates[coordinates.length - 1]);
    } else {
      endMarker.current?.remove();
      endMarker.current = null;
    }
    if (coordinates.length === 1) {
      instance.flyTo({ center: coordinates[0], zoom: 16, duration: 700 });
    } else if (live) {
      instance.easeTo({ center: coordinates[coordinates.length - 1], duration: 350 });
    } else {
      const bounds = coordinates.reduce((b, point) => b.extend(point), new maplibregl.LngLatBounds(coordinates[0], coordinates[0]));
      instance.fitBounds(bounds, { padding: 52, maxZoom: 16, duration: 500 });
    }
  }, [points, live, ready]);

  function locate() {
    if (!navigator.geolocation) {
      setError("Location is not supported by this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(position => {
      map.current?.flyTo({ center: [position.coords.longitude, position.coords.latitude], zoom: 16 });
      setLocating(false);
    }, locationError => {
      setError(locationError.message || "Unable to access your location.");
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  }

  return <div className={`relative overflow-hidden bg-[#f2f2f2] ${compact ? "h-[180px]" : "h-[250px] sm:h-[300px]"}`}>
    <div ref={host} className="absolute inset-0" aria-label="Map showing your activity route" />
    {!ready && <div className="absolute inset-0 grid-bg flex items-center justify-center p-6 text-center pointer-events-none">
      <div className="max-w-sm">
        <div className="w-10 h-10 rounded-xl bg-[#fc5200]/10 text-[#fc5200] grid place-items-center mx-auto mb-3"><MapPin size={19}/></div>
        <div className="text-sm font-semibold">{error ? "Map unavailable" : "Loading map…"}</div>
        <p className="text-[11px] text-[#737373] leading-relaxed mt-2">{error || "Preparing your MapLibre map."}</p>
      </div>
    </div>}
    {error && ready && <div className="absolute top-3 left-3 max-w-[75%] rounded-lg bg-white/95 px-3 py-2 text-[10px] text-red-600">{error}</div>}
    <div className="absolute bottom-3 left-3 flex items-center gap-2 pointer-events-none">
      <span className="bg-white/90 backdrop-blur text-[10px] text-[#fc5200] border border-[#fc5200]/20 rounded-full px-2.5 py-1 flex items-center gap-1.5"><span className={`w-1.5 h-1.5 rounded-full ${live ? "bg-[#fc5200] animate-pulse" : "bg-[#aaa]"}`}/>{live ? "LIVE GPS TRACK" : "MAPLIBRE · CARTO"}</span>
    </div>
    <button onClick={locate} disabled={locating || !ready} className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white/95 border border-[#ddd] text-[#fc5200] grid place-items-center disabled:opacity-50" title="Locate me" aria-label="Locate me">{locating ? <RefreshCw size={15} className="animate-spin"/> : <LocateFixed size={16}/>}</button>
  </div>;
}
