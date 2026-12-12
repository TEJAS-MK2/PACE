"use client";

import { useEffect, useRef, useState } from "react";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { LocateFixed, MapPin, Navigation, RefreshCw } from "lucide-react";

type TrackPoint = { lat: number; lon: number; at: number; accuracy?: number; altitude?: number | null };
let configured = false;
let mapsPromise: Promise<google.maps.MapsLibrary> | null = null;
async function loadMaps() {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) throw new Error("Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to enable Google Maps.");
  if (!configured) {
    setOptions({ key, v: "weekly", language: "en", region: "IN" });
    configured = true;
  }
  mapsPromise ??= importLibrary("maps") as Promise<google.maps.MapsLibrary>;
  return mapsPromise;
}

const darkStyle: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#171e19" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#a2afa5" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#171e19" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#39443b" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#202a22" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#849287" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#303b32" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#222b24" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#8d9b90" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#273229" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0b141b" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#6c8791" }] }
];

export default function GoogleMapPanel({ points = [], live = false, compact = false }: { points?: TrackPoint[]; live?: boolean; compact?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const line = useRef<google.maps.Polyline | null>(null);
  const startMarker = useRef<google.maps.Marker | null>(null);
  const endMarker = useRef<google.maps.Marker | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing-key" | "error">("loading");
  const [message, setMessage] = useState("");
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadMaps().then(({ Map, Polyline, Marker }) => {
      if (cancelled || !host.current) return;
      const instance = new Map(host.current, {
        center: { lat: 22.5, lng: 79 },
        zoom: 5,
        minZoom: 3,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        styles: darkStyle,
        gestureHandling: "greedy"
      });
      map.current = instance;
      line.current = new Polyline({ map: instance, path: [], geodesic: true, strokeColor: "#c5f36a", strokeOpacity: 0.96, strokeWeight: 5 });
      setState("ready");
    }).catch(error => {
      if (cancelled) return;
      const text = error instanceof Error ? error.message : "Google Maps could not be loaded.";
      setMessage(text);
      setState(text.includes("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY") ? "missing-key" : "error");
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!map.current || !line.current) return;
    const path = points.map(p => ({ lat: p.lat, lng: p.lon }));
    line.current.setPath(path);
    if (path.length) {
      const bounds = new google.maps.LatLngBounds();
      path.forEach(point => bounds.extend(point));
      if (path.length === 1) {
        map.current.panTo(path[0]);
        map.current.setZoom(17);
      } else if (live) {
        map.current.panTo(path[path.length - 1]);
      } else {
        map.current.fitBounds(bounds, 48);
      }
      if (!startMarker.current) {
        startMarker.current = new google.maps.Marker({ map: map.current, position: path[0], title: "Start", label: { text: "S", color: "#10150d", fontWeight: "700" } });
      } else startMarker.current.setPosition(path[0]);
      if (path.length > 1) {
        if (!endMarker.current) endMarker.current = new google.maps.Marker({ map: map.current, position: path[path.length - 1], title: "Latest GPS point" });
        else endMarker.current.setPosition(path[path.length - 1]);
      }
    }
  }, [points, live]);

  function locate() {
    if (!navigator.geolocation) { setMessage("Location is not supported by this browser."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(position => {
      map.current?.panTo({ lat: position.coords.latitude, lng: position.coords.longitude });
      map.current?.setZoom(16);
      setLocating(false);
    }, error => {
      setMessage(error.message || "Unable to access your location.");
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  }

  return <div className={`relative overflow-hidden bg-[#101712] ${compact ? "h-[180px]" : "h-[250px] sm:h-[300px]"}`}>
    <div ref={host} className="absolute inset-0" aria-label="Google map showing your activity route" />
    {state !== "ready" && <div className="absolute inset-0 grid-bg flex items-center justify-center p-6 text-center">
      <div className="max-w-sm">
        <div className="w-10 h-10 rounded-xl bg-[#c5f36a]/10 text-[#c5f36a] grid place-items-center mx-auto mb-3"><MapPin size={19}/></div>
        <div className="text-sm font-semibold">{state === "loading" ? "Loading Google Maps…" : state === "missing-key" ? "Google Maps needs an API key" : "Map unavailable"}</div>
        <p className="text-[11px] text-[#8f9b91] leading-relaxed mt-2">{state === "missing-key" ? "Add your restricted Google Maps API key as NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in the deployment environment. GPS recording can still collect a route." : state === "error" ? message : "Preparing your map."}</p>
      </div>
    </div>}
    <div className="absolute bottom-3 left-3 flex items-center gap-2">
      <span className="bg-[#090d0a]/85 backdrop-blur text-[10px] text-[#c5f36a] border border-[#c5f36a]/20 rounded-full px-2.5 py-1 flex items-center gap-1.5"><span className={`w-1.5 h-1.5 rounded-full ${live ? "bg-[#c5f36a] animate-pulse" : "bg-[#89948c]"}`}/>{live ? "LIVE GPS TRACK" : "GOOGLE MAPS"}</span>
    </div>
    <button onClick={locate} disabled={locating || state !== "ready"} className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-[#0a100c]/90 border border-[#425044] text-[#c5f36a] grid place-items-center disabled:opacity-50" title="Locate me" aria-label="Locate me">{locating ? <RefreshCw size={15} className="animate-spin"/> : <LocateFixed size={16}/>}</button>
  </div>;
}
