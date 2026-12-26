"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { Compass, Layers, LocateFixed, Navigation } from "lucide-react";
import type { OrderDetail } from "@/lib/types";

interface LiveDeliveryMapProps {
  order: OrderDetail;
}

type MapMode = "satellite" | "street";
type LngLat = [number, number];

function haversineKm(a: LngLat, b: LngLat): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function buildRasterStyle(mode: MapMode): maplibregl.StyleSpecification {
  if (mode === "satellite") {
    return {
      version: 8,
      sources: {
        esri: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
          attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
        },
        labels: {
          type: "raster",
          tiles: [
            "https://basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}@2x.png",
          ],
          tileSize: 256,
          attribution: "© OpenStreetMap © CARTO",
        },
      },
      layers: [
        { id: "esri-layer", type: "raster", source: "esri" },
        {
          id: "labels-layer",
          type: "raster",
          source: "labels",
          paint: { "raster-opacity": 0.9 },
        },
      ],
    };
  }

  return {
    version: 8,
    sources: {
      osm: {
        type: "raster",
        tiles: [
          "https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png",
          "https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png",
        ],
        tileSize: 256,
        attribution: "© OpenStreetMap © CARTO",
      },
    },
    layers: [{ id: "osm-layer", type: "raster", source: "osm" }],
  };
}

function splitRouteByProgress(
  coords: LngLat[],
  progress: number
): { position: LngLat; traveled: LngLat[]; remaining: LngLat[] } {
  if (coords.length === 0) {
    return { position: [77.5946, 12.9716], traveled: [], remaining: [] };
  }
  if (coords.length === 1 || progress <= 0) {
    return { position: coords[0]!, traveled: [], remaining: coords };
  }
  if (progress >= 1) {
    return { position: coords[coords.length - 1]!, traveled: coords, remaining: [] };
  }

  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineKm(coords[i - 1]!, coords[i]!);
    cum.push(total);
  }
  if (total === 0) {
    return { position: coords[0]!, traveled: [], remaining: coords };
  }

  const target = progress * total;
  for (let i = 1; i < cum.length; i++) {
    if (cum[i]! >= target) {
      const prev = cum[i - 1]!;
      const seg = cum[i]! - prev || 1;
      const t = (target - prev) / seg;
      const a = coords[i - 1]!;
      const b = coords[i]!;
      const mid: LngLat = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return {
        position: mid,
        traveled: [...coords.slice(0, i), mid],
        remaining: [mid, ...coords.slice(i)],
      };
    }
  }
  return { position: coords[coords.length - 1]!, traveled: coords, remaining: [] };
}

function makeLabeledPin(
  icon: string,
  label: string,
  bg: string,
  size = 34,
  pulse = false
): HTMLDivElement {
  // Wrapper is exactly dot-sized so MapLibre's anchor:"center" locks the dot dead-center on the road!
  const wrap = document.createElement("div");
  wrap.style.position = "relative";
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  wrap.style.pointerEvents = "none";

  const dot = document.createElement("div");
  dot.textContent = icon;
  dot.style.width = `${size}px`;
  dot.style.height = `${size}px`;
  dot.style.borderRadius = "9999px";
  dot.style.background = bg;
  dot.style.border = "2.5px solid #ffffff";
  dot.style.boxShadow = pulse
    ? "0 0 0 6px rgba(22,163,74,0.32), 0 4px 12px rgba(0,0,0,0.35)"
    : "0 4px 12px rgba(0,0,0,0.3)";
  dot.style.display = "flex";
  dot.style.alignItems = "center";
  dot.style.justifyContent = "center";
  dot.style.fontSize = `${Math.round(size * 0.48)}px`;
  dot.style.color = "#ffffff";
  dot.style.fontWeight = "700";

  const tag = document.createElement("div");
  tag.textContent = label;
  tag.style.position = "absolute";
  tag.style.top = "calc(100% + 4px)";
  tag.style.left = "50%";
  tag.style.transform = "translateX(-50%)";
  tag.style.background = "rgba(15,23,42,0.88)";
  tag.style.color = "#ffffff";
  tag.style.fontSize = "10px";
  tag.style.fontWeight = "600";
  tag.style.padding = "1px 6px";
  tag.style.borderRadius = "9999px";
  tag.style.whiteSpace = "nowrap";
  tag.style.boxShadow = "0 2px 6px rgba(0,0,0,0.25)";

  wrap.appendChild(dot);
  wrap.appendChild(tag);
  return wrap;
}

function emptyLine(): GeoJSON.Feature<GeoJSON.LineString> {
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "LineString", coordinates: [] },
  };
}

function lineFeature(coords: LngLat[]): GeoJSON.Feature<GeoJSON.LineString> {
  return coords.length >= 2
    ? {
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: coords },
      }
    : emptyLine();
}

function upsertRouteLayers(
  map: maplibregl.Map,
  routeCoords: LngLat[],
  progress: number,
  status: OrderDetail["status"]
): void {
  if (routeCoords.length < 2) return;

  const { traveled, remaining } = splitRouteByProgress(routeCoords, progress);
  const fullData = lineFeature(routeCoords);
  const traveledData = lineFeature(status === "DELIVERED" ? routeCoords : traveled);
  const remainingData = lineFeature(
    status === "DELIVERED" ? [] : status === "OUT_FOR_DELIVERY" ? remaining : routeCoords
  );

  const mainColor =
    status === "DELIVERED"
      ? "#16a34a"
      : status === "CANCELLED"
      ? "#94a3b8"
      : "#ea580c";

  const ensureSource = (
    id: string,
    data: GeoJSON.Feature<GeoJSON.LineString>
  ) => {
    const existing = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
    if (existing) {
      if (id !== "route-full") {
        existing.setData(data);
      }
      return false;
    }
    map.addSource(id, { type: "geojson", data });
    return true;
  };

  if (ensureSource("route-full", fullData)) {
    map.addLayer({
      id: "route-casing",
      type: "line",
      source: "route-full",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#ffffff", "line-width": 8, "line-opacity": 0.92 },
    });
  }

  if (ensureSource("route-remaining", remainingData)) {
    map.addLayer({
      id: "route-remaining-line",
      type: "line",
      source: "route-remaining",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: {
        "line-color": status === "CANCELLED" ? "#94a3b8" : "#64748b",
        "line-width": 4,
        "line-dasharray": [2, 2],
      },
    });
  } else if (map.getLayer("route-remaining-line")) {
    map.setPaintProperty(
      "route-remaining-line",
      "line-color",
      status === "CANCELLED" ? "#94a3b8" : "#64748b"
    );
  }

  if (ensureSource("route-traveled", traveledData)) {
    map.addLayer({
      id: "route-traveled-line",
      type: "line",
      source: "route-traveled",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": mainColor, "line-width": 5 },
    });
  } else if (map.getLayer("route-traveled-line")) {
    map.setPaintProperty("route-traveled-line", "line-color", mainColor);
  }
}

export function LiveDeliveryMap({ order }: LiveDeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const homeMarkerRef = useRef<maplibregl.Marker | null>(null);
  const riderMarkerRef = useRef<maplibregl.Marker | null>(null);
  const styleReadyRef = useRef(false);
  const routeRef = useRef<LngLat[]>([]);
  const progressRef = useRef(0);
  const statusRef = useRef<OrderDetail["status"]>(order.status);

  const [mode, setMode] = useState<MapMode>("satellite");
  const [tilted, setTilted] = useState(true);
  const [routeCoords, setRouteCoords] = useState<LngLat[]>([]);
  const [roadDistanceKm, setRoadDistanceKm] = useState<number | null>(null);
  const [isRoadRoute, setIsRoadRoute] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  const progress =
    order.status === "DELIVERED"
      ? 1
      : order.status === "OUT_FOR_DELIVERY"
      ? nowMs === null
        ? 0.05
        : Math.min(
            0.98,
            Math.max(
              0.05,
              ((nowMs - new Date(order.placed_at).getTime()) / 1000 - 90) / 60
            )
          )
      : 0;

  const restLat = order.restaurant.lat;
  const restLng = order.restaurant.lng;
  const userLat = order.delivery_location?.lat;
  const userLng = order.delivery_location?.lng;

  const restPoint = useMemo<LngLat | null>(
    () =>
      typeof restLng === "number" && typeof restLat === "number"
        ? [restLng, restLat]
        : null,
    [restLng, restLat]
  );

  const userPoint = useMemo<LngLat | null>(
    () =>
      typeof userLng === "number" && typeof userLat === "number"
        ? [userLng, userLat]
        : null,
    [userLng, userLat]
  );

  useEffect(() => {
    routeRef.current = routeCoords;
  }, [routeCoords]);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  useEffect(() => {
    statusRef.current = order.status;
  }, [order.status]);

  // Fetch real road polyline from free OSRM API (with straight-line fallback)
  useEffect(() => {
    if (!restPoint || !userPoint) return;
    const fallbackLine: LngLat[] = [restPoint, userPoint];
    const fallbackDist = Math.round(haversineKm(restPoint, userPoint) * 10) / 10;

    let cancelled = false;
    const controller = new AbortController();
    const url = `https://router.project-osrm.org/route/v1/driving/${restPoint[0]},${restPoint[1]};${userPoint[0]},${userPoint[1]}?overview=full&geometries=geojson`;

    fetch(url, { signal: controller.signal })
      .then((res) =>
        res.ok ? res.json() : Promise.reject(new Error("OSRM unavailable"))
      )
      .then(
        (json: {
          routes?: Array<{
            distance: number;
            geometry: { coordinates: LngLat[] };
          }>;
        }) => {
          if (cancelled) return;
          const route = json.routes?.[0];
          if (route?.geometry?.coordinates?.length) {
            setRouteCoords(route.geometry.coordinates);
            setRoadDistanceKm(Math.round((route.distance / 1000) * 10) / 10);
            setIsRoadRoute(true);
          } else {
            setRouteCoords(fallbackLine);
            setRoadDistanceKm(fallbackDist);
            setIsRoadRoute(false);
          }
        }
      )
      .catch(() => {
        if (cancelled) return;
        setRouteCoords(fallbackLine);
        setRoadDistanceKm(fallbackDist);
        setIsRoadRoute(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [restPoint, userPoint]);

  // Advance simulated rider progress smoothly while OUT_FOR_DELIVERY
  useEffect(() => {
    if (order.status !== "OUT_FOR_DELIVERY") return;

    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => clearInterval(timer);
  }, [order.status]);

  // Initialize MapLibre GL map once per coordinate pair
  useEffect(() => {
    if (!containerRef.current || !restPoint || !userPoint) return;

    styleReadyRef.current = false;
    // Point MapLibre's Web Worker to public/ so Next.js Turbopack never breaks GeoJSON line rendering
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildRasterStyle(mode),
      center: restPoint,
      zoom: 12.2,
      pitch: tilted ? 45 : 0,
      bearing: tilted ? -12 : 0,
      attributionControl: { compact: true },
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true }),
      "bottom-right"
    );
    mapRef.current = map;

    const restMarker = new maplibregl.Marker({
      element: makeLabeledPin("🍽️", "Restaurant", "#ea580c", 34),
      anchor: "center",
    })
      .setLngLat(restPoint)
      .addTo(map);

    const homeMarker = new maplibregl.Marker({
      element: makeLabeledPin("🏠", "You", "#0f172a", 34),
      anchor: "center",
    })
      .setLngLat(userPoint)
      .addTo(map);
    homeMarkerRef.current = homeMarker;

    const riderMarker = new maplibregl.Marker({
      element: makeLabeledPin("🛵", "Rider", "#16a34a", 36, true),
      anchor: "center",
    })
      .setLngLat(restPoint)
      .addTo(map);
    riderMarkerRef.current = riderMarker;

    const drawCurrentRoute = () => {
      if (mapRef.current !== map) return;
      styleReadyRef.current = true;
      if (routeRef.current.length >= 2) {
        upsertRouteLayers(
          map,
          routeRef.current,
          progressRef.current,
          statusRef.current
        );
      }
    };

    // Always draw once style JSON finishes loading (never waits for slow satellite tiles!)
    map.on("style.load", drawCurrentRoute);
    map.on("load", drawCurrentRoute);

    const bounds = new maplibregl.LngLatBounds();
    bounds.extend(restPoint);
    bounds.extend(userPoint);
    map.fitBounds(bounds, { padding: 72, maxZoom: 14.5, duration: 0 });

    return () => {
      styleReadyRef.current = false;
      restMarker.remove();
      homeMarker.remove();
      riderMarker.remove();
      homeMarkerRef.current = null;
      riderMarkerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
    // Re-init only when coordinates change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restPoint, userPoint]);

  // Update route layers whenever OSRM arrives, rider moves, or status changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current || routeCoords.length < 2) return;
    upsertRouteLayers(map, routeCoords, progress, order.status);
  }, [routeCoords, progress, order.status]);

  // Fit bounds neatly once real road polyline arrives so the full curve is visible
  useEffect(() => {
    const map = mapRef.current;
    if (!map || routeCoords.length < 2) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const pt of routeCoords) bounds.extend(pt);
    map.fitBounds(bounds, {
      padding: 72,
      maxZoom: 14.5,
      pitch: tilted ? 45 : 0,
      duration: 500,
    });
    // Fit only when a new route polyline loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeCoords]);

  // Clear, non-overlapping marker states per order stage
  useEffect(() => {
    const rider = riderMarkerRef.current;
    const home = homeMarkerRef.current;
    if (!rider || !home) return;

    const coords =
      routeCoords.length >= 2
        ? routeCoords
        : restPoint && userPoint
        ? [restPoint, userPoint]
        : [];
    if (coords.length === 0) return;

    const { position } = splitRouteByProgress(coords, progress);

    // Swap Home pin cleanly to green Delivered badge once completed
    const homeEl = home.getElement();
    const homeDot = homeEl.firstElementChild as HTMLDivElement | null;
    const homeLabel = homeEl.lastElementChild as HTMLDivElement | null;
    if (order.status === "DELIVERED") {
      if (homeDot) {
        homeDot.textContent = "✓";
        homeDot.style.background = "#16a34a";
      }
      if (homeLabel) homeLabel.textContent = "Delivered";
    } else {
      if (homeDot) {
        homeDot.textContent = "🏠";
        homeDot.style.background = "#0f172a";
      }
      if (homeLabel) homeLabel.textContent = "You";
    }

    // Show Rider ONLY while actively delivering (prevents overlap at restaurant or home!)
    if (order.status === "OUT_FOR_DELIVERY") {
      rider.getElement().style.display = "flex";
      rider.setLngLat(position);
    } else {
      rider.getElement().style.display = "none";
    }
  }, [progress, routeCoords, restPoint, userPoint, order.status]);

  const handleToggleMode = () => {
    const next: MapMode = mode === "satellite" ? "street" : "satellite";
    setMode(next);
    const map = mapRef.current;
    if (!map) return;
    styleReadyRef.current = false;
    map.setStyle(buildRasterStyle(next));
    // map.on("style.load", drawCurrentRoute) registered at init automatically re-draws the route!
  };

  const handleToggleTilt = () => {
    const next = !tilted;
    setTilted(next);
    mapRef.current?.easeTo({
      pitch: next ? 45 : 0,
      bearing: next ? -12 : 0,
      duration: 500,
    });
  };

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map || !restPoint || !userPoint) return;
    const bounds = new maplibregl.LngLatBounds();
    const pts = routeRef.current.length >= 2 ? routeRef.current : [restPoint, userPoint];
    for (const pt of pts) bounds.extend(pt);
    map.fitBounds(bounds, {
      padding: 72,
      maxZoom: 14.5,
      pitch: tilted ? 45 : 0,
      duration: 600,
    });
  };

  if (!restPoint || !userPoint) return null;

  const distanceLeftKm =
    roadDistanceKm !== null
      ? Math.max(0, Math.round(roadDistanceKm * (1 - progress) * 10) / 10)
      : null;

  const statusHeadline =
    order.status === "DELIVERED"
      ? "Delivered to your door"
      : order.status === "OUT_FOR_DELIVERY"
      ? "Rider is on the way"
      : order.status === "CANCELLED"
      ? "Order cancelled"
      : "Waiting for pickup at restaurant";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="relative h-[340px] sm:h-[400px] w-full bg-slate-200">
        <div ref={containerRef} className="h-full w-full" />

        {/* Map controls overlay */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10">
          <button
            type="button"
            onClick={handleToggleMode}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 backdrop-blur border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 shadow-sm hover:bg-white cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-orange-600" />
            {mode === "satellite" ? "Satellite" : "Street"}
          </button>
          <button
            type="button"
            onClick={handleToggleTilt}
            className={`inline-flex items-center gap-1 rounded-lg backdrop-blur border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm cursor-pointer ${
              tilted
                ? "bg-slate-900 text-white border-slate-800"
                : "bg-white/95 text-slate-800 border-slate-200 hover:bg-white"
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            {tilted ? "Tilt view" : "Flat view"}
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            className="inline-flex items-center gap-1 rounded-lg bg-white/95 backdrop-blur border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 shadow-sm hover:bg-white cursor-pointer"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            Recenter
          </button>
        </div>

        {/* Demo route note */}
        <div className="absolute top-3 right-3 z-10 rounded-full bg-slate-900/85 text-white px-2.5 py-1 text-[10px] font-medium backdrop-blur">
          Demo route (not live GPS)
        </div>

        {/* Simple legend (positioned above attribution bar to prevent overlap) */}
        <div className="absolute bottom-10 left-3 z-10 flex items-center gap-2 rounded-lg bg-white/95 backdrop-blur border border-slate-200 px-2.5 py-1 text-[10px] font-medium text-slate-700 shadow-sm">
          <span>🍽️ Restaurant</span>
          {order.status === "OUT_FOR_DELIVERY" && (
            <>
              <span className="text-slate-300">·</span>
              <span>🛵 Rider</span>
            </>
          )}
          <span className="text-slate-300">·</span>
          <span>{order.status === "DELIVERED" ? "✓ Delivered" : "🏠 You"}</span>
        </div>
      </div>

      {/* Telemetry bar */}
      <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <Navigation className="h-4 w-4 text-orange-600 shrink-0" />
          <span>{statusHeadline}</span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          {distanceLeftKm !== null && order.status !== "CANCELLED" && (
            <div>
              <span className="text-slate-500">Distance left: </span>
              <span className="font-mono font-semibold text-slate-900">
                {distanceLeftKm} km
              </span>
              {roadDistanceKm !== null && (
                <span className="text-[11px] text-slate-400 ml-1">
                  ({roadDistanceKm} km {isRoadRoute ? "by road" : "direct"})
                </span>
              )}
            </div>
          )}
          <div>
            <span className="text-slate-500">ETA: </span>
            <span className="font-mono font-semibold text-slate-900">
              {order.status === "DELIVERED"
                ? "Arrived"
                : order.status === "CANCELLED"
                ? "Cancelled"
                : `~${order.eta_minutes} min`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
