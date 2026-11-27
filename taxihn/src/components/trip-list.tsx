"use client";
import { useState, useEffect } from "react";
import {
  CarFront,
  Phone,
  Navigation,
  MapPin,
  Star,
  Search,
  Download,
  Plus,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { money, statusLabels, type Trip, type Status } from "@/lib/domain";
import type { Data, Command } from "@/lib/client-types";
const nextStatus: Partial<Record<Status, Status>> = {
  asignado: "aceptado",
  aceptado: "en_camino",
  en_camino: "en_origen",
  en_origen: "en_curso",
  en_curso: "completado",
};
export function TripList({
  data,
  command,
  activeOnly = false,
  onNew,
}: {
  data: Data;
  command: Command;
  activeOnly?: boolean;
  onNew?: () => void;
}) {
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("todos"),
    [selected, setSelected] = useState<Trip | null>(null),
    [driver, setDriver] = useState(""),
    [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<{
    history: { status: Status; reason: string; created_at: string }[];
    incidents: { description: string; created_at: string }[];
  } | null>(null);
  useEffect(() => {
    if (!selected) return;
    const abort = new AbortController();
    fetch("/api/trip/" + selected.id, { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then(setDetail)
      .catch(() => {});
    return () => abort.abort();
  }, [selected, data]);
  const staff = ["administrador", "operador"].includes(data.actor.role),
    isDriver = data.actor.role === "conductor";
  const trips = data.trips.filter(
    (t) =>
      (!activeOnly ||
        !["completado", "cancelado", "expirado"].includes(t.status)) &&
      (filter === "todos" || t.status === filter) &&
      `${t.number} ${t.customer_name} ${t.origin} ${t.destination} ${t.driver_name ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const current = selected
    ? (data.trips.find((t) => t.id === selected.id) ?? selected)
    : null;
  async function run(action: string, payload: unknown) {
    setBusy(true);
    try {
      return await command(action, payload);
    } finally {
      setBusy(false);
    }
  }
  async function change(t: Trip, status: Status) {
    let reason = "";
    if (["cancelado", "rechazado"].includes(status)) {
      reason = prompt("Motivo (al menos 5 caracteres)") ?? "";
      if (!reason) return;
    }
    let amount: number | undefined;
    if (status === "completado") {
      const text = prompt(
        "Confirma el importe final en lempiras",
        t.estimated_amount,
      );
      if (text === null) return;
      amount = Number(text);
    }
    await run("trip.status", { id: t.id, status, reason, amount });
  }
  return (
    <>
      <div className="card" style={{ padding: 0 }}>
        <div className="between" style={{ padding: 20, flexWrap: "wrap" }}>
          <div className="row" style={{ flex: 1, minWidth: 180 }}>
            <Search size={18} className="muted" />
            <input
              aria-label="Buscar viajes"
              placeholder="Buscar viaje, cliente o dirección…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ border: 0, padding: 8, background: "#f8fafb" }}
            />
          </div>
          <div className="row">
            <select
              aria-label="Filtrar estado"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{ fontSize: 13, maxWidth: 170 }}
            >
              <option value="todos">Todos los estados</option>
              {Object.entries(statusLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            {staff && (
              <Button asChild variant="outline">
                <a href="/api/export">
                  <Download size={16} />
                  <span className="hidden sm:inline">Exportar</span>
                </a>
              </Button>
            )}
            {onNew && (
              <Button onClick={onNew}>
                <Plus size={16} />
                Nuevo
              </Button>
            )}
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Servicio</th>
                <th>Recorrido</th>
                {staff && <th>Conductor</th>}
                <th>Estado</th>
                <th>Importe</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {trips.map((t) => (
                <tr key={t.id}>
                  <td>
                    <b>#{String(t.number).padStart(5, "0")}</b>
                    <span className="sub">{t.customer_name}</span>
                    <span className="sub">
                      {new Date(t.created_at).toLocaleString("es-HN", {
                        timeZone: "America/Tegucigalpa",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </td>
                  <td style={{ maxWidth: 280 }}>
                    <div className="truncate">{t.origin}</div>
                    <span className="sub truncate">{t.destination}</span>
                  </td>
                  {staff && (
                    <td>
                      {t.driver_name ?? "Sin asignar"}
                      <span className="sub">{t.unit ?? "—"}</span>
                    </td>
                  )}
                  <td>
                    <span className={`badge ${t.status}`}>
                      {statusLabels[t.status]}
                    </span>
                    <span className="sub">{t.channel}</span>
                  </td>
                  <td>
                    <b>{money(t.final_amount ?? t.estimated_amount)}</b>
                    <span className="sub">{t.payment_method}</span>
                  </td>
                  <td>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setSelected(t);
                        setDriver("");
                      }}
                    >
                      Ver
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {trips.length === 0 && (
            <div className="empty">
              <CarFront size={32} />
              <h3>Aún no hay viajes aquí</h3>
              <p style={{ fontSize: 14, marginTop: 8 }}>
                Los servicios que registres aparecerán en este espacio.
              </p>
            </div>
          )}
        </div>
      </div>
      {current && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setSelected(null)}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Viaje ${current.number}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="between">
              <div>
                <span className="eyebrow">DETALLE DEL SERVICIO</span>
                <h2 style={{ marginTop: 6 }}>
                  Viaje #{String(current.number).padStart(5, "0")}
                </h2>
              </div>
              <Button
                variant="ghost"
                aria-label="Cerrar detalle"
                onClick={() => setSelected(null)}
              >
                <X size={20} />
              </Button>
            </div>
            <div className="between" style={{ margin: "22px 0" }}>
              <span className={`badge ${current.status}`}>
                {statusLabels[current.status]}
              </span>
              <strong style={{ fontSize: 26 }}>
                {money(current.final_amount ?? current.estimated_amount)}
              </strong>
            </div>
            <div
              className="stack"
              style={{
                gap: 16,
                background: "#f8fafb",
                borderRadius: 12,
                padding: 18,
              }}
            >
              <div className="row">
                <MapPin size={18} />
                <div>
                  <small className="muted">ORIGEN</small>
                  <p style={{ fontSize: 14, marginTop: 4 }}>{current.origin}</p>
                </div>
              </div>
              <div className="row">
                <MapPin size={18} color="#a38a00" />
                <div>
                  <small className="muted">DESTINO</small>
                  <p style={{ fontSize: 14, marginTop: 4 }}>
                    {current.destination}
                  </p>
                </div>
              </div>
            </div>
            <p className="muted" style={{ fontSize: 14, marginTop: 16 }}>
              {current.distance_km} km · {current.duration_min} min estimados ·{" "}
              {current.payment_method}
            </p>
            <p style={{ fontSize: 14, marginTop: 12 }}>
              <b>{isDriver ? "Cliente:" : "Pasajero:"}</b>{" "}
              {current.customer_name}{" "}
              {isDriver && (
                <a href={`tel:${current.phone}`} className="badge">
                  <Phone size={13} />
                  {current.phone}
                </a>
              )}
            </p>
            {current.driver_name && (
              <div className="card" style={{ marginTop: 18, padding: 16 }}>
                <div className="row">
                  <div
                    className="avatar"
                    role="img"
                    aria-label={current.driver_name}
                    style={
                      current.driver_photo
                        ? {
                            backgroundImage: `url("${current.driver_photo}")`,
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }
                        : undefined
                    }
                  >
                    {!current.driver_photo && current.driver_name.slice(0, 1)}
                  </div>
                  <div>
                    <b>{current.driver_name}</b>
                    <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                      {current.unit} · {current.plate}
                    </p>
                  </div>
                  {current.driver_phone && (
                    <Button asChild variant="outline" className="ml-auto">
                      <a href={`tel:${current.driver_phone}`}>
                        <Phone size={16} />
                        Llamar
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            )}
            {current.notes && (
              <p style={{ fontSize: 14, marginTop: 16 }}>
                Observaciones: {current.notes}
              </p>
            )}
            <div className="trip-timeline">
              {(
                [
                  "pendiente",
                  "asignado",
                  "aceptado",
                  "en_camino",
                  "en_origen",
                  "en_curso",
                  "completado",
                ] as Status[]
              ).map((s) => (
                <span
                  key={s}
                  className={`timeline-step ${s === current.status ? "current" : ""}`}
                >
                  {statusLabels[s]}
                </span>
              ))}
            </div>
            <div className="stack" style={{ marginTop: 24, gap: 12 }}>
              {staff && ["pendiente", "asignado"].includes(current.status) && (
                <>
                  <label htmlFor="assign">
                    Asignar un conductor disponible
                  </label>
                  <div className="row">
                    <select
                      id="assign"
                      value={driver}
                      onChange={(e) => setDriver(e.target.value)}
                    >
                      <option value="">Seleccionar conductor</option>
                      {data.drivers
                        .filter(
                          (d) =>
                            d.active &&
                            d.availability === "conectado" &&
                            d.vehicle_id,
                        )
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} · {d.unit}
                          </option>
                        ))}
                    </select>
                    <Button
                      disabled={!driver || busy}
                      onClick={() =>
                        run("trip.assign", { id: current.id, driverId: driver })
                      }
                    >
                      Asignar
                    </Button>
                  </div>
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() => run("trip.autoassign", { id: current.id })}
                  >
                    Buscar conductor cercano
                  </Button>
                </>
              )}
              {(isDriver || staff) && nextStatus[current.status] && (
                <Button
                  disabled={busy}
                  onClick={() => change(current, nextStatus[current.status]!)}
                >
                  {current.status === "en_curso"
                    ? "Finalizar y registrar pago"
                    : `Confirmar: ${statusLabels[nextStatus[current.status]!]}`}
                </Button>
              )}
              {isDriver && current.status === "asignado" && (
                <Button
                  disabled={busy}
                  variant="outline"
                  onClick={() => change(current, "rechazado")}
                >
                  Rechazar servicio
                </Button>
              )}
              {isDriver &&
                !["completado", "cancelado"].includes(current.status) && (
                  <Button asChild variant="outline">
                    <a
                      target="_blank"
                      rel="noopener noreferrer"
                      href={`https://www.google.com/maps/dir/?api=1&destination=${current.status === "en_curso" ? current.destination_lat : current.origin_lat},${current.status === "en_curso" ? current.destination_lng : current.origin_lng}`}
                    >
                      <Navigation size={16} />
                      Abrir navegación
                    </a>
                  </Button>
                )}
              {!isDriver &&
                [
                  "pendiente",
                  "asignado",
                  "aceptado",
                  "en_camino",
                  "en_origen",
                ].includes(current.status) && (
                  <Button
                    disabled={busy}
                    variant="danger"
                    onClick={() => change(current, "cancelado")}
                  >
                    Cancelar viaje con motivo
                  </Button>
                )}
              {data.actor.role === "cliente" &&
                current.status === "completado" &&
                !current.rating && (
                  <div className="row">
                    <Star size={18} color="#a38a00" />
                    <span style={{ fontSize: 14 }}>Califica tu viaje</span>
                    {[1, 2, 3, 4, 5].map((score) => (
                      <Button
                        key={score}
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          run("rating.save", {
                            id: current.id,
                            score,
                            comment: prompt("Comentario opcional") ?? "",
                          })
                        }
                      >
                        {score}
                      </Button>
                    ))}
                  </div>
                )}
              {current.rating && (
                <p className="muted">Calificación: {current.rating}/5</p>
              )}
              {detail && (
                <details>
                  <summary style={{ fontSize: 14, cursor: "pointer" }}>
                    Historial de estados e incidencias
                  </summary>
                  <div className="stack" style={{ gap: 8, marginTop: 12 }}>
                    {detail.history.map((h, i) => (
                      <p key={i} className="muted" style={{ fontSize: 12 }}>
                        {new Date(h.created_at).toLocaleString("es-HN", {
                          timeZone: "America/Tegucigalpa",
                        })}{" "}
                        · {statusLabels[h.status]}
                        {h.reason ? " · " + h.reason : ""}
                      </p>
                    ))}
                    {detail.incidents.map((i, k) => (
                      <p key={k} className="notice">
                        {i.description}
                      </p>
                    ))}
                  </div>
                </details>
              )}
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  const description = prompt(
                    "Describe la incidencia (mínimo 10 caracteres)",
                  );
                  if (description)
                    run("incident.create", { id: current.id, description });
                }}
              >
                Reportar una incidencia
              </Button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
