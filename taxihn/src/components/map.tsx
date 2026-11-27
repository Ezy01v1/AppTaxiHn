"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
export type Point = { lat: number; lng: number; label: string };
export type Location = {
  driver_id: string;
  lat: string;
  lng: string;
  updated_at: string;
};
export default function TaxiMap({
  origin,
  destination,
  geometry,
  locations = [],
  onSelect,
}: {
  origin?: Point;
  destination?: Point;
  geometry?: { coordinates: number[][] };
  locations?: Location[];
  onSelect?: (p: Point) => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    layer = useRef<L.LayerGroup | null>(null),
    callback = useRef(onSelect);
  useEffect(() => {
    callback.current = onSelect;
  }, [onSelect]);
  useEffect(() => {
    if (!ref.current) return;
    const m = L.map(ref.current, { zoomControl: false }).setView(
      [14.083, -87.201],
      13,
    );
    map.current = m;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(m);
    L.control.zoom({ position: "bottomright" }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) =>
      callback.current?.({
        lat: e.latlng.lat,
        lng: e.latlng.lng,
        label: `Punto en mapa (${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)})`,
      }),
    );
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(ref.current);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current,
      g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const marker = (p: Point, color: string, label: string) =>
      L.circleMarker([p.lat, p.lng], {
        radius: 9,
        color: "#fff",
        weight: 3,
        fillColor: color,
        fillOpacity: 1,
      })
        .bindTooltip(label)
        .addTo(g);
    if (origin) marker(origin, "#111827", "Origen");
    if (destination) marker(destination, "#e2b900", "Destino");
    for (const l of locations)
      L.circleMarker([Number(l.lat), Number(l.lng)], {
        radius: 7,
        color: "#fff",
        weight: 2,
        fillColor: "#16a34a",
        fillOpacity: 1,
      })
        .bindTooltip("Conductor · ubicación reciente")
        .addTo(g);
    if (geometry) {
      const line = L.polyline(
        geometry.coordinates.map(
          ([lng, lat]) => [lat, lng] as [number, number],
        ),
        { color: "#d5a900", weight: 5, opacity: 0.9 },
      ).addTo(g);
      m.fitBounds(line.getBounds(), { padding: [35, 35] });
    } else if (origin && destination)
      m.fitBounds(
        [
          [origin.lat, origin.lng],
          [destination.lat, destination.lng],
        ],
        { padding: [50, 50], maxZoom: 15 },
      );
    else if (origin) m.setView([origin.lat, origin.lng], 14);
  }, [origin, destination, geometry, locations]);
  return (
    <div
      ref={ref}
      className="map"
      aria-label="Mapa interactivo de Tegucigalpa. Selecciona origen y destino con un clic."
    />
  );
}
