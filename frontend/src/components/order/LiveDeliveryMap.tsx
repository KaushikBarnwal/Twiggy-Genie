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
        { id: "labels-layer", type: "raster", source: "labels", paint: { "raster-opacity": 0.9 } },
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

function interpolateRoute(coords: LngLat[], progress: number): LngLat {
  if (coords.length === 0) return [77.5946, 12.9716];
  if (coords.length === 1 || progress <= 0) return coords[0]!;
  if (progress >= 1) return coords[coords.length - 1]!;

  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineKm(coords[i - 1]!, coords[i]!);
    cum.push(total);
  }
  if (total === 0) return coords[0]!;

  const target = progress * total;
  for (let i = 1; i < cum.length; i++) {
    if (cum[i]! >= target) {
      const prev = cum[i - 1]!;
      const seg = cum[i]! - prev || 1;
      const t = (target - prev) / seg;
      const a = coords[i - 1]!;
      const b = coords[i]!;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
  }
  return coords[coords.length - 1]!;
}

function computeProgress(status: OrderDetail["status"], placedAtIso: string): number {
  if (status === "DELIVERED") return 1;
  if (status === "OUT_FOR_DELIVERY") {
    // Matches backend simulator.service.ts window: 90s -> 150s
    const elapsedSec = (Date.now() - new Date(placedAtIso).getTime()) / 1000;
    return Math.min(0.98, Math.max(0.05, (elapsedSec - 90) / 60));
  }
  return 0;
}

function makePinEl(emoji: string, bg: string, size = 34): HTMLDivElement {
  const el = document.createElement("div");
  el.textContent = emoji;
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = "9999px";
  el.style.background = bg;
  el.style.border = "2.5px solid #ffffff";
  el.style.boxShadow = "0 4px 12px rgba(0,0,0,0.28)";
  el.style.display = "flex";
  el.style.alignItems = "center";
  el.style.justifyContent = "center";
  el.style.fontSize = `${Math.round(size * 0.48)}px`;
  el.style.transition = "transform 250ms ease";
  return el;
}

export function LiveDeliveryMap({ order }: LiveDeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const riderMarkerRef = useRef<maplibregl.Marker | null>(null);

  const [mode, setMode] = useState<MapMode>("satellite");
  const [tilted, setTilted] = useState(true);
  const [routeCoords, setRouteCoords] = useState<LngLat[]>([]);
  const [roadDistanceKm, setRoadDistanceKm] = useState<number | null>(null);
  const [isRoadRoute, setIsRoadRoute] = useState(false);
  const [progress, setProgress] = useState(() =>
    computeProgress(order.status, order.placed_at)
  );

  const restPoint = useMemo<LngLat | null>(() => {
    if (
      typeof order.restaurant.lng === "number" &&
      typeof order.restaurant.lat === "number"
    ) {
      return [order.restaurant.lng, order.restaurant.lat];
    }
    return null;
  }, [order.restaurant.lat, order.restaurant.lng]);

  const userPoint = useMemo<LngLat | null>(() => {
    if (
      order.delivery_location &&
      typeof order.delivery_location.lng === "number" &&
      typeof order.delivery_location.lat === "number"
    ) {
      return [order.delivery_location.lng, order.delivery_location.lat];
    }
    return null;
  }, [order.delivery_location]);

  // Fetch real road polyline from free OSRM API (with straight-line fallback)
  useEffect(() => {
    if (!restPoint || !userPoint) return;
    const fallbackLine: LngLat[] = [restPoint, userPoint];
    const fallbackDist = Math.round(haversineKm(restPoint, userPoint) * 10) / 10;

    let cancelled = false;
    const url = `https://router.project-osrm.org/route/v1/driving/${restPoint[0]},${restPoint[1]};${userPoint[0]},${userPoint[1]}?overview=full&geometries=geojson`;

    fetch(url)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("OSRM unavailable"))))
      .then((json: { routes?: Array<{ distance: number; geometry: { coordinates: LngLat[] } }> }) => {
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
      })
      .catch(() => {
        if (cancelled) return;
        setRouteCoords(fallbackLine);
        setRoadDistanceKm(fallbackDist);
        setIsRoadRoute(false);
      });

    return () => {
      cancelled = true;
    };
  }, [restPoint, userPoint]);

  // Advance simulated rider progress smoothly while OUT_FOR_DELIVERY
  useEffect(() => {
    setProgress(computeProgress(order.status, order.placed_at));
    if (order.status !== "OUT_FOR_DELIVERY") return;

    const timer = setInterval(() => {
      setProgress(computeProgress(order.status, order.placed_at));
    }, 500);
    return () => clearInterval(timer);
  }, [order.status, order.placed_at]);

  // Initialize MapLibre GL map
  useEffect(() => {
    if (!containerRef.current || !restPoint || !userPoint) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildRasterStyle(mode),
      center: restPoint,
      zoom: 12.2,
      pitch: tilted ? 45 : 0,
      bearing: tilted ? -12 : 0,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "bottom-right");
    mapRef.current = map;

    const restMarker = new maplibregl.Marker({
      element: makePinEl("🍽️", "#ea580c", 34),
    })
      .setLngLat(restPoint)
      .addTo(map);

    const homeMarker = new maplibregl.Marker({
      element: makePinEl("🏠", "#0f172a", 34),
    })
      .setLngLat(userPoint)
      .addTo(map);

    const riderMarker = new maplibregl.Marker({
      element: makePinEl("🛵", "#16a34a", 36),
    })
      .setLngLat(restPoint)
      .addTo(map);
    riderMarkerRef.current = riderMarker;

    const fit = () => {
      const bounds = new maplibregl.LngLatBounds();
      bounds.extend(restPoint);
      bounds.extend(userPoint);
      map.fitBounds(bounds, { padding: 64, maxZoom: 14.5, duration: 0 });
    };
    fit();

    return () => {
      restMarker.remove();
      homeMarker.remove();
      riderMarker.remove();
      riderMarkerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
    // Re-init only if coordinates change; style & tilt update imperatively below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restPoint, userPoint]);

  // Swap raster basemap style cleanly & re-draw route
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const addRouteLayer = () => {
      if (routeCoords.length < 2) return;
      const geojson: GeoJSON.Feature<GeoJSON.LineString> = {
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: routeCoords,
        },
      };

      const existing = map.getSource("delivery-route") as maplibregl.GeoJSONSource | undefined;
      if (existing) {
        existing.setData(geojson);
      } else {
        map.addSource("delivery-route", { type: "geojson", data: geojson });
        map.addLayer({
          id: "delivery-route-casing",
          type: "line",
          source: "delivery-route",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.9 },
        });
        map.addLayer({
          id: "delivery-route-line",
          type: "line",
          source: "delivery-route",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: {
            "line-color": order.status === "CANCELLED" ? "#94a3b8" : "#ea580c",
            "line-width": 4,
          },
        });
      }
    };

    if (map.isStyleLoaded()) {
      addRouteLayer();
    } else {
      map.once("load", addRouteLayer);
    }
  }, [routeCoords, order.status]);

  // Move rider marker along road polyline
  useEffect(() => {
    const marker = riderMarkerRef.current;
    if (!marker) return;
    if (order.status === "CANCELLED") {
      marker.getElement().style.opacity = "0";
      return;
    }
    marker.getElement().style.opacity = "1";
    const coords =
      routeCoords.length >= 2
        ? routeCoords
        : restPoint && userPoint
        ? [restPoint, userPoint]
        : [];
    if (coords.length > 0) {
      marker.setLngLat(interpolateRoute(coords, progress));
    }
  }, [progress, routeCoords, restPoint, userPoint, order.status]);

  const handleToggleMode = () => {
    const next: MapMode = mode === "satellite" ? "street" : "satellite";
    setMode(next);
    const map = mapRef.current;
    if (!map) return;
    map.setStyle(buildRasterStyle(next));
    map.once("style.load", () => {
      if (routeCoords.length < 2) return;
      map.addSource("delivery-route", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: routeCoords },
        },
      });
      map.addLayer({
        id: "delivery-route-casing",
        type: "line",
        source: "delivery-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.9 },
      });
      map.addLayer({
        id: "delivery-route-line",
        type: "line",
        source: "delivery-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": order.status === "CANCELLED" ? "#94a3b8" : "#ea580c",
          "line-width": 4,
        },
      });
    });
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
    bounds.extend(restPoint);
    bounds.extend(userPoint);
    map.fitBounds(bounds, {
      padding: 64,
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
      <div className="relative h-[320px] sm:h-[380px] w-full bg-slate-200">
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
            {tilted ? "3D Tilt" : "2D"}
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

        {/* Simulated badge */}
        <div className="absolute top-3 right-3 z-10 rounded-full bg-slate-900/85 text-white px-2.5 py-1 text-[10px] font-medium backdrop-blur">
          Simulated (not GPS)
        </div>
      </div>

      {/* Telemetry bar */}
      <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <Navigation className="h-4 w-4 text-orange-600 shrink-0" />
          <span>{statusHeadline}</span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          {distanceLeftKm !== null && (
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
              {order.status === "DELIVERED" ? "Arrived" : `~${order.eta_minutes} min`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
