"use client";
import { useState } from "react";
import { Plus, Search, CarFront, Users, X, Pencil } from "lucide-react";
import { Button } from "./ui/button";
import type { Data, Command, Driver, Vehicle } from "@/lib/client-types";
export function Management({
  section,
  data,
  command,
}: {
  section: string;
  data: Data;
  command: Command;
}) {
  const [search, setSearch] = useState(""),
    [editing, setEditing] = useState<Driver | Vehicle | "new" | null>(null),
    [busy, setBusy] = useState(false);
  const admin = data.actor.role === "administrador";
  const drivers = section === "conductores",
    vehicles = section === "vehiculos",
    title = drivers ? "conductores" : vehicles ? "vehículos" : "clientes";
  const matches = (s: string) => s.toLowerCase().includes(search.toLowerCase());
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    const obj = Object.fromEntries(fd);
    if (editing && editing !== "new") obj.id = editing.id;
    const payload = drivers
      ? {
          ...obj,
          vehicle_id: obj.vehicle_id || null,
          profile_id: obj.profile_id || null,
        }
      : obj;
    try {
      if (await command(drivers ? "driver.save" : "vehicle.save", payload))
        setEditing(null);
    } finally {
      setBusy(false);
    }
  }
  const d = editing && editing !== "new" ? (editing as Driver) : null,
    v = editing && editing !== "new" ? (editing as Vehicle) : null;
  return (
    <>
      <div className="between page-head">
        <div>
          <h1>
            {drivers
              ? "Conductores"
              : vehicles
                ? "Vehículos"
                : "Clientes y cuentas"}
          </h1>
          <p>Administra {title} y consulta su información operativa.</p>
        </div>
        {admin && (drivers || vehicles) && (
          <Button onClick={() => setEditing("new")}>
            <Plus size={17} />
            Registrar
          </Button>
        )}
      </div>
      <div className="card" style={{ padding: 0 }}>
        <div className="row" style={{ padding: 20 }}>
          <Search size={18} className="muted" />
          <input
            aria-label={`Buscar ${title}`}
            placeholder={`Buscar ${title}…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ border: 0, background: "#f8fafb" }}
          />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {drivers ? (
                  <>
                    <th>Conductor</th>
                    <th>Unidad</th>
                    <th>Licencia</th>
                    <th>Disponibilidad</th>
                  </>
                ) : vehicles ? (
                  <>
                    <th>Unidad</th>
                    <th>Vehículo</th>
                    <th>Placa</th>
                    <th>Estado</th>
                  </>
                ) : (
                  <>
                    <th>Persona</th>
                    <th>Teléfono</th>
                    <th>Rol</th>
                    <th>Cuenta</th>
                  </>
                )}
                {admin && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {drivers
                ? data.drivers
                    .filter((d) =>
                      matches(d.name + " " + d.license + " " + d.unit),
                    )
                    .map((d) => (
                      <tr key={d.id}>
                        <td>
                          <b>{d.name}</b>
                          <span className="sub">{d.phone}</span>
                        </td>
                        <td>
                          {d.unit ?? "Sin vehículo"}
                          <span className="sub">{d.plate}</span>
                        </td>
                        <td>
                          {d.license}
                          <span className="sub">
                            Vence: {String(d.license_expire).slice(0, 10)}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${d.availability}`}>
                            {d.availability}
                          </span>
                          {!d.active && (
                            <span className="sub">Desactivado</span>
                          )}
                        </td>
                        {admin && (
                          <td>
                            <div className="row">
                              <Button
                                variant="ghost"
                                onClick={() => setEditing(d)}
                                aria-label={`Editar ${d.name}`}
                              >
                                <Pencil size={16} />
                              </Button>
                              <Button
                                variant="ghost"
                                onClick={() =>
                                  command("driver.toggle", {
                                    id: d.id,
                                    active: !d.active,
                                  })
                                }
                              >
                                {d.active ? "Desactivar" : "Activar"}
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                : vehicles
                  ? data.vehicles
                      .filter((v) =>
                        matches(v.unit + " " + v.plate + " " + v.brand),
                      )
                      .map((v) => (
                        <tr key={v.id}>
                          <td>
                            <b>{v.unit}</b>
                          </td>
                          <td>
                            {v.brand} {v.model}
                            <span className="sub">
                              {v.year} · {v.color} · {v.capacity} pasajeros
                            </span>
                          </td>
                          <td>{v.plate}</td>
                          <td>
                            <span className={`badge ${v.status}`}>
                              {v.status}
                            </span>
                          </td>
                          {admin && (
                            <td>
                              <div className="row">
                                <Button
                                  variant="ghost"
                                  onClick={() => setEditing(v)}
                                  aria-label={`Editar ${v.unit}`}
                                >
                                  <Pencil size={16} />
                                </Button>
                                <select
                                  aria-label={`Estado de ${v.unit}`}
                                  value={v.status}
                                  onChange={(e) =>
                                    command("vehicle.status", {
                                      id: v.id,
                                      status: e.target.value,
                                    })
                                  }
                                  style={{ width: 150, fontSize: 13 }}
                                >
                                  {[
                                    "disponible",
                                    "mantenimiento",
                                    "inactivo",
                                  ].map((s) => (
                                    <option key={s}>{s}</option>
                                  ))}
                                </select>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                  : data.customers
                      .filter((c) => matches(c.name + " " + c.email))
                      .map((c) => (
                        <tr key={c.id}>
                          <td>
                            <b>{c.name}</b>
                            <span className="sub">{c.email}</span>
                          </td>
                          <td>{c.phone ?? "Sin registrar"}</td>
                          <td>
                            {admin ? (
                              <select
                                aria-label={`Rol de ${c.name}`}
                                value={c.role}
                                disabled={c.id === data.actor.id}
                                onChange={(e) =>
                                  command("customer.update", {
                                    id: c.id,
                                    active: c.active,
                                    role: e.target.value,
                                  })
                                }
                                style={{ fontSize: 13 }}
                              >
                                {[
                                  "cliente",
                                  "conductor",
                                  "operador",
                                  "administrador",
                                ].map((r) => (
                                  <option key={r}>{r}</option>
                                ))}
                              </select>
                            ) : (
                              c.role
                            )}
                          </td>
                          <td>
                            <span
                              className={`badge ${c.active ? "conectado" : "inactivo"}`}
                            >
                              {c.active ? "Activa" : "Desactivada"}
                            </span>
                          </td>
                          {admin && (
                            <td>
                              <Button
                                variant="ghost"
                                disabled={c.id === data.actor.id}
                                onClick={() =>
                                  command("customer.update", {
                                    id: c.id,
                                    active: !c.active,
                                    role: c.role,
                                  })
                                }
                              >
                                {c.active ? "Desactivar" : "Activar"}
                              </Button>
                            </td>
                          )}
                        </tr>
                      ))}
            </tbody>
          </table>
          {(drivers ? data.drivers : vehicles ? data.vehicles : data.customers)
            .length === 0 && (
            <div className="empty">
              {vehicles ? <CarFront /> : <Users />}No hay {title} registrados.
            </div>
          )}
        </div>
      </div>
      {editing && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Registro"
          >
            <div className="between" style={{ marginBottom: 24 }}>
              <h2>
                {editing === "new" ? "Registrar" : "Editar"}{" "}
                {drivers ? "conductor" : "vehículo"}
              </h2>
              <Button
                variant="ghost"
                aria-label="Cerrar"
                onClick={() => setEditing(null)}
              >
                <X size={20} />
              </Button>
            </div>
            <form onSubmit={submit}>
              {drivers ? (
                <>
                  <div className="field">
                    <label htmlFor="driver-name">Nombre completo</label>
                    <input
                      id="driver-name"
                      name="name"
                      required
                      defaultValue={d?.name}
                    />
                  </div>
                  <div className="grid2">
                    <div className="field">
                      <label htmlFor="driver-phone">Teléfono +504</label>
                      <input
                        id="driver-phone"
                        name="phone"
                        type="tel"
                        required
                        pattern="\+504[2389][0-9]{7}"
                        defaultValue={d?.phone ?? "+504"}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="license">Licencia</label>
                      <input
                        id="license"
                        name="license"
                        required
                        defaultValue={d?.license}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="expires">Vencimiento de licencia</label>
                    <input
                      id="expires"
                      name="license_expire"
                      type="date"
                      required
                      defaultValue={
                        d ? String(d.license_expire).slice(0, 10) : ""
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="vehicle-id">Vehículo</label>
                    <select
                      id="vehicle-id"
                      name="vehicle_id"
                      defaultValue={d?.vehicle_id ?? ""}
                    >
                      <option value="">Sin asignar</option>
                      {data.vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.unit} · {v.plate}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="photo-url">
                      Foto del conductor (URL HTTPS)
                    </label>
                    <input
                      id="photo-url"
                      name="photo_url"
                      type="url"
                      defaultValue={d?.photo_url ?? ""}
                      placeholder="https://tu-dominio/conductor.jpg"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="profile-id">
                      Cuenta de acceso del conductor
                    </label>
                    <select
                      id="profile-id"
                      name="profile_id"
                      defaultValue={d?.profile_id ?? ""}
                    >
                      <option value="">Sin vincular</option>
                      {data.customers
                        .filter((c) => c.role === "conductor")
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} · {c.email}
                          </option>
                        ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid2">
                    {[
                      ["unit", "Unidad interna", v?.unit],
                      ["plate", "Placa", v?.plate],
                      ["brand", "Marca", v?.brand],
                      ["model", "Modelo", v?.model],
                      ["year", "Año", v?.year ?? 2024],
                      ["color", "Color", v?.color],
                      ["capacity", "Pasajeros", v?.capacity ?? 4],
                    ].map(([name, label, value]) => (
                      <div className="field" key={name}>
                        <label htmlFor={String(name)}>{label}</label>
                        <input
                          id={String(name)}
                          name={String(name)}
                          required
                          type={
                            name === "year" || name === "capacity"
                              ? "number"
                              : "text"
                          }
                          defaultValue={value}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="grid2">
                    {[
                      [
                        "documents_expire",
                        "Vencimiento de documentos",
                        v?.documents_expire,
                      ],
                      [
                        "insurance_expire",
                        "Vencimiento del seguro",
                        v?.insurance_expire,
                      ],
                    ].map(([key, label, value]) => (
                      <div className="field" key={key}>
                        <label htmlFor={String(key)}>{label}</label>
                        <input
                          id={String(key)}
                          name={String(key)}
                          type="date"
                          defaultValue={value ? String(value).slice(0, 10) : ""}
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}
              <Button className="w-full" disabled={busy}>
                {busy ? "Guardando…" : "Guardar registro"}
              </Button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
