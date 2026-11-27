"use client";
import { useState } from "react";
import { Button } from "./ui/button";
import type { Data, Command } from "@/lib/client-types";
import type { Zone } from "@/lib/operations-types";
import { money } from "@/lib/domain";
export function Coverage({ data, command }: { data: Data; command: Command }) {
  const [zone, setZone] = useState<Zone | null>(null),
    [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    setBusy(true);
    const form = e.currentTarget;
    try {
      const body = Object.fromEntries(new FormData(form));
      if (
        await command(
          action,
          action === "zone.save" && zone
            ? { ...body, id: zone.id, active: zone.active }
            : body,
        )
      ) {
        form.reset();
        setZone(null);
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <div className="grid2">
        <section className="card">
          <h2 className="section-head">Zonas de cobertura</h2>
          <p className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
            Se representan como un centro y un radio en kilómetros. Origen y
            destino deben estar dentro de zonas activas.
          </p>
          {data.zones.map((z) => (
            <div
              className="between"
              key={z.id}
              style={{
                padding: "12px 0",
                borderBottom: "1px solid var(--line)",
              }}
            >
              <div>
                <b style={{ fontSize: 14 }}>{z.name}</b>
                <p className="muted" style={{ fontSize: 12, marginTop: 5 }}>
                  {z.lat}, {z.lng} · Radio {z.radius_km} km
                </p>
              </div>
              <div className="row">
                <Button variant="ghost" onClick={() => setZone(z)}>
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    command("zone.save", { ...z, active: !z.active })
                  }
                >
                  {z.active ? "Desactivar" : "Activar"}
                </Button>
              </div>
            </div>
          ))}
          <form
            key={zone?.id ?? "new"}
            onSubmit={(e) => save(e, "zone.save")}
            style={{ marginTop: 24 }}
          >
            <h3 className="section-head">
              {zone ? "Editar zona" : "Agregar zona"}
            </h3>
            <div className="field">
              <label htmlFor="zone-name">Nombre</label>
              <input
                id="zone-name"
                name="name"
                defaultValue={zone?.name}
                required
                minLength={3}
              />
            </div>
            <div className="grid3">
              {[
                ["lat", "Latitud", zone?.lat ?? 14.0723],
                ["lng", "Longitud", zone?.lng ?? -87.1921],
                ["radius_km", "Radio (km)", zone?.radius_km ?? 5],
              ].map(([key, label, value]) => (
                <div className="field" key={key}>
                  <label htmlFor={String(key)}>{label}</label>
                  <input
                    id={String(key)}
                    name={String(key)}
                    type="number"
                    step="any"
                    defaultValue={value}
                    required
                  />
                </div>
              ))}
            </div>
            <div className="row">
              <Button disabled={busy}>Guardar zona</Button>
              {zone && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setZone(null)}
                >
                  Cancelar edición
                </Button>
              )}
            </div>
          </form>
        </section>
        <section className="card">
          <h2 className="section-head">Tarifas fijas por zonas</h2>
          <p className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
            Se elige la zona activa más pequeña que contenga cada punto. Una
            tarifa fija sustituye la fórmula por distancia; admite recargo
            nocturno y cargos autorizados.
          </p>
          {data.zoneFares.map((f) => (
            <div
              className="between"
              key={f.id}
              style={{
                padding: "12px 0",
                borderBottom: "1px solid var(--line)",
                fontSize: 14,
              }}
            >
              <div>
                {f.origin_name} / {f.destination_name}
                <p style={{ marginTop: 6 }}>
                  <b>{money(f.amount)}</b>
                </p>
              </div>
              <Button
                variant="ghost"
                onClick={() => command("zonefare.delete", { id: f.id })}
              >
                Quitar
              </Button>
            </div>
          ))}
          <form
            onSubmit={(e) => save(e, "zonefare.save")}
            style={{ marginTop: 24 }}
          >
            {[
              ["origin_zone", "Zona de origen"],
              ["destination_zone", "Zona de destino"],
            ].map(([key, label]) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{label}</label>
                <select id={key} name={key} required>
                  <option value="">Seleccionar zona</option>
                  {data.zones
                    .filter((z) => z.active)
                    .map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                </select>
              </div>
            ))}
            <div className="field">
              <label htmlFor="fixed-amount">Tarifa fija (L)</label>
              <input
                id="fixed-amount"
                name="amount"
                type="number"
                min={0}
                step=".01"
                required
              />
            </div>
            <Button disabled={busy}>Guardar tarifa por zona</Button>
          </form>
        </section>
      </div>
      <div className="grid2">
        <section className="card">
          <h2 className="section-head">Cargos adicionales autorizados</h2>
          {data.charges.map((c) => (
            <div
              key={c.id}
              className="between"
              style={{
                padding: "12px 0",
                fontSize: 14,
                borderBottom: "1px solid var(--line)",
              }}
            >
              <div>
                <b>{c.label}</b>
                <p className="muted mt-1">
                  {money(c.amount)} · {c.active ? "Activo" : "Inactivo"}
                </p>
              </div>
              <Button
                variant="ghost"
                onClick={() =>
                  command("charge.toggle", { id: c.id, active: !c.active })
                }
              >
                {c.active ? "Desactivar" : "Activar"}
              </Button>
            </div>
          ))}
          <form className="mt-5" onSubmit={(e) => save(e, "charge.save")}>
            <div className="field">
              <label htmlFor="charge-label">Descripción del cargo</label>
              <input id="charge-label" name="label" required minLength={3} />
            </div>
            <div className="field">
              <label htmlFor="charge-amount">Importe (L)</label>
              <input
                id="charge-amount"
                name="amount"
                type="number"
                step=".01"
                min={0}
                required
              />
            </div>
            <Button disabled={busy}>Guardar cargo</Button>
          </form>
        </section>
        <form className="card" onSubmit={(e) => save(e, "settings.brand")}>
          <h2 className="section-head">Marca y atención</h2>
          <div className="field">
            <label htmlFor="logo-url">URL HTTPS del logotipo</label>
            <input
              id="logo-url"
              name="logo_url"
              type="url"
              defaultValue={data.settings.logo_url ?? ""}
              placeholder="https://tu-dominio/logo.png"
            />
          </div>
          <div className="field">
            <label htmlFor="hours">Horarios de atención</label>
            <input
              id="hours"
              name="operating_hours"
              defaultValue={data.settings.operating_hours}
              required
            />
          </div>
          <p className="muted" style={{ fontSize: 13, marginBottom: 20 }}>
            Utiliza una imagen de tu empresa alojada en una URL pública. Los
            horarios informan al cliente; la disponibilidad la controla el
            operador.
          </p>
          <Button disabled={busy}>Guardar marca y horarios</Button>
        </form>
      </div>
    </div>
  );
}
