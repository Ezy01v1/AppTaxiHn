"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import {
  LocateFixed,
  MapPin,
  Route,
  Clock,
  CarFront,
  Bookmark,
  Search,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "./ui/button";
import { money } from "@/lib/domain";
import type { Point, Location } from "./map";
const TaxiMap = dynamic(() => import("./map"), {
  ssr: false,
  loading: () => <div className="skeleton" style={{ height: "100%" }} />,
});
export type Quote = {
  id: string;
  amount: string;
  distance_km: string;
  duration_min: number;
  geometry: { coordinates: number[][] };
  expires_at: string;
};
const requestFormSchema = z.object({
  customerName: z.string().min(2, "Escribe tu nombre").max(100),
  phone: z
    .string()
    .regex(/^\+504[2389]\d{7}$/, "Usa +504 y un número válido de 8 dígitos"),
  paymentMethod: z.string(),
  channel: z.string(),
  notes: z.string().max(1000),
});
type Address = {
  id: string;
  label: string;
  address: string;
  lat: string;
  lng: string;
};
export function TripRequest({
  actor,
  staff,
  locations,
  addresses,
  charges,
  onCreated,
  command,
}: {
  actor: { name: string; phone: string | null };
  staff: boolean;
  charges: { id: string; label: string; amount: string; active: boolean }[];
  locations: Location[];
  addresses: Address[];
  onCreated: () => void;
  command: (action: string, data: unknown) => Promise<boolean>;
}) {
  const [origin, setOrigin] = useState<Point>(),
    [destination, setDestination] = useState<Point>(),
    [selecting, setSelecting] = useState<"origin" | "destination">("origin"),
    [quote, setQuote] = useState<Quote>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [selectedCharges, setSelectedCharges] = useState<string[]>([]);
  const [query, setQuery] = useState(""),
    [results, setResults] = useState<Point[]>([]);
  async function search() {
    if (query.trim().length < 3) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/geocode?q=" + encodeURIComponent(query));
      const list = await r.json();
      if (!r.ok) throw new Error(list.error);
      setResults(list);
      if (!list.length)
        setError("No encontramos ese lugar. Puedes marcarlo en el mapa.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo buscar.");
    } finally {
      setBusy(false);
    }
  }
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof requestFormSchema>>({
    resolver: zodResolver(requestFormSchema),
    defaultValues: {
      customerName: staff ? "" : actor.name,
      phone: actor.phone ?? "+504",
      paymentMethod: "efectivo",
      channel: staff ? "llamada" : "aplicacion",
      notes: "",
    },
  });
  function selectPoint(p: Point) {
    setQuote(undefined);
    if (selecting === "origin") {
      setOrigin(p);
      setSelecting("destination");
    } else setDestination(p);
  }
  function locate() {
    if (!navigator.geolocation) {
      setError("Tu navegador no admite ubicación. Selecciona el mapa.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setOrigin({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          label: "Mi ubicación actual",
        });
        setQuote(undefined);
        setBusy(false);
        setSelecting("destination");
      },
      () => {
        setBusy(false);
        setError(
          "No pudimos obtener tu ubicación. Puedes seleccionar el origen en el mapa.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }
  async function calculate() {
    setError("");
    if (!origin || !destination) {
      setError("Selecciona origen y destino en el mapa.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin,
          destination,
          additionalCharges: selectedCharges,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      setQuote(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo calcular la ruta.");
    } finally {
      setBusy(false);
    }
  }
  async function submit(values: {
    customerName: string;
    phone: string;
    paymentMethod: string;
    channel: string;
    notes: string;
  }) {
    if (!quote) return;
    setBusy(true);
    try {
      if (
        await command("trip.create", {
          ...values,
          quoteId: quote.id,
          idempotencyKey: crypto.randomUUID(),
        })
      ) {
        setQuote(undefined);
        onCreated();
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="map-layout">
      <div className="map-side">
        <form className="card" onSubmit={handleSubmit(submit)}>
          <div className="row" style={{ marginBottom: 22 }}>
            <div className="logo-icon">
              <CarFront size={22} />
            </div>
            <div>
              <h2>{staff ? "Registrar servicio" : "¿A dónde vamos?"}</h2>
              <small className="muted">Un buen viaje empieza aquí.</small>
            </div>
          </div>
          <div className="tabs" style={{ marginBottom: 18 }}>
            <button
              type="button"
              className={selecting === "origin" ? "active" : ""}
              onClick={() => setSelecting("origin")}
            >
              Marcar origen
            </button>
            <button
              type="button"
              className={selecting === "destination" ? "active" : ""}
              onClick={() => setSelecting("destination")}
            >
              Marcar destino
            </button>
          </div>
          <div className="field">
            <label htmlFor="place-search">Buscar barrio o lugar</label>
            <div className="row">
              <input
                id="place-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Colonia, parque o centro comercial"
              />
              <Button
                type="button"
                variant="outline"
                aria-label="Buscar lugar"
                disabled={busy || query.length < 3}
                onClick={search}
              >
                <Search size={17} />
              </Button>
            </div>
            {results.map((p, i) => (
              <button
                type="button"
                key={i}
                className="text-left text-sm p-3 border-b border-gray-100 w-full"
                onClick={() => {
                  selectPoint(p);
                  setResults([]);
                  setQuery("");
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="origin">
              <MapPin size={14} className="inline" /> Punto de partida
            </label>
            <input
              id="origin"
              placeholder="Selecciona en el mapa y agrega referencia"
              value={origin?.label ?? ""}
              onChange={(e) => {
                if (origin) setOrigin({ ...origin, label: e.target.value });
                setQuote(undefined);
              }}
            />
            <Button
              type="button"
              variant="ghost"
              onClick={locate}
              disabled={busy}
              className="mt-1 text-xs"
            >
              <LocateFixed size={14} />
              Usar mi ubicación
            </Button>
          </div>
          <div className="field">
            <label htmlFor="destination">Destino</label>
            <input
              id="destination"
              placeholder="Selecciona en el mapa y agrega referencia"
              value={destination?.label ?? ""}
              onChange={(e) => {
                if (destination)
                  setDestination({ ...destination, label: e.target.value });
                setQuote(undefined);
              }}
            />
          </div>
          {addresses.length > 0 && (
            <div className="field">
              <label htmlFor="saved">Direcciones frecuentes</label>
              <select
                id="saved"
                value=""
                onChange={(e) => {
                  const p = addresses.find((x) => x.id === e.target.value);
                  if (p)
                    selectPoint({
                      lat: Number(p.lat),
                      lng: Number(p.lng),
                      label: p.address,
                    });
                }}
              >
                <option value="">Seleccionar dirección guardada</option>
                {addresses.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label} · {x.address}
                  </option>
                ))}
              </select>
            </div>
          )}
          {origin && (
            <Button
              type="button"
              variant="ghost"
              className="mb-4 text-xs"
              onClick={async () => {
                const label = prompt(
                  "Nombre para guardar el origen (Casa, Colegio…)",
                );
                if (label)
                  await command("address.save", {
                    label,
                    address: origin.label,
                    lat: origin.lat,
                    lng: origin.lng,
                  });
              }}
            >
              <Bookmark size={14} />
              Guardar origen
            </Button>
          )}
          <div className="grid2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="customerName">Nombre</label>
              <input
                id="customerName"
                required
                minLength={2}
                maxLength={100}
                {...register("customerName")}
              />
            </div>
            <div className="field">
              <label htmlFor="phone">Teléfono</label>
              <input
                id="phone"
                type="tel"
                required
                pattern="\+504[2389][0-9]{7}"
                {...register("phone")}
              />
            </div>
          </div>
          {charges.some((c) => c.active) && (
            <div className="field">
              <label>Servicios adicionales</label>
              {charges
                .filter((c) => c.active)
                .map((c) => (
                  <label key={c.id} className="row" style={{ fontWeight: 400 }}>
                    <input
                      style={{ width: 18, height: 18 }}
                      type="checkbox"
                      checked={selectedCharges.includes(c.id)}
                      onChange={(e) => {
                        setSelectedCharges(
                          e.target.checked
                            ? [...selectedCharges, c.id]
                            : selectedCharges.filter((id) => id !== c.id),
                        );
                        setQuote(undefined);
                      }}
                    />
                    {c.label} · {money(c.amount)}
                  </label>
                ))}
            </div>
          )}
          <div className="field">
            <label htmlFor="payment">Método de pago</label>
            <select id="payment" {...register("paymentMethod")}>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia bancaria</option>
            </select>
          </div>
          {staff && (
            <div className="field">
              <label htmlFor="channel">Canal de solicitud</label>
              <select id="channel" {...register("channel")}>
                <option value="llamada">Llamada telefónica</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="presencial">Presencial</option>
                <option value="aplicacion">Aplicación</option>
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="notes">Referencia u observaciones</label>
            <textarea
              id="notes"
              rows={2}
              maxLength={1000}
              placeholder="Frente a la pulpería, portón azul…"
              {...register("notes")}
            />
          </div>
          {Object.values(errors).length > 0 && (
            <p className="error mb-4" role="alert">
              {Object.values(errors)
                .map((e) => e.message)
                .join(". ")}
            </p>
          )}
          {error && (
            <p role="alert" className="error" style={{ marginBottom: 16 }}>
              {error}
            </p>
          )}
          {quote ? (
            <>
              <div
                style={{
                  padding: "18px 0",
                  borderTop: "1px solid var(--line)",
                }}
              >
                <div className="between">
                  <span className="muted">Tarifa estimada</span>
                  <strong style={{ fontSize: 27 }}>
                    {money(quote.amount)}
                  </strong>
                </div>
                <div
                  className="row muted"
                  style={{ fontSize: 13, marginTop: 10 }}
                >
                  <Route size={14} />
                  {quote.distance_km} km <Clock size={14} />
                  {quote.duration_min} min
                </div>
                <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
                  Tarifa ficticia para pruebas. Cotización válida durante 10
                  minutos.
                </p>
              </div>
              <Button className="w-full" disabled={busy}>
                Confirmar solicitud
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full mt-2"
                disabled={busy}
                onClick={calculate}
              >
                Recalcular ruta
              </Button>
            </>
          ) : (
            <Button
              type="button"
              className="w-full"
              disabled={busy || !origin || !destination}
              onClick={calculate}
            >
              {busy ? "Calculando…" : "Consultar ruta y tarifa"}
            </Button>
          )}
        </form>
        <div className="notice">
          Cobertura de pruebas: Tegucigalpa y Comayagüela. Selecciona los puntos
          en el mapa y escribe las referencias para tu conductor.
        </div>
      </div>
      <div className="map-panel">
        <TaxiMap
          origin={origin}
          destination={destination}
          geometry={quote?.geometry}
          locations={locations}
          onSelect={selectPoint}
        />
        <div className="map-overlay">
          <MapPin size={14} className="inline" /> Toca el mapa para marcar{" "}
          {selecting === "origin" ? "el origen" : "el destino"}
        </div>
      </div>
    </div>
  );
}
