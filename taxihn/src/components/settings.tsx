"use client";
import { Coverage } from "./coverage";
import { useState } from "react";
import { Phone, Trash2, Wallet, CheckCircle2, Download } from "lucide-react";
import type { Data, Command } from "@/lib/client-types";
import { money } from "@/lib/domain";
import { Button } from "./ui/button";
export function Settings({
  data,
  command,
  profile = false,
}: {
  data: Data;
  command: Command;
  profile?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    setBusy(true);
    try {
      await command(action, Object.fromEntries(new FormData(e.currentTarget)));
    } finally {
      setBusy(false);
    }
  }
  if (profile)
    return (
      <div className="stack">
        <div className="page-head">
          <h1>Mi perfil</h1>
          <p>Tu información y tus lugares de siempre.</p>
        </div>
        <div className="grid2">
          <form className="card" onSubmit={(e) => save(e, "profile.save")}>
            <h2 className="section-head">Datos personales</h2>
            <div className="field">
              <label htmlFor="profile-name">Nombre</label>
              <input
                id="profile-name"
                name="name"
                defaultValue={data.actor.name}
                required
                minLength={2}
              />
            </div>
            <div className="field">
              <label htmlFor="profile-phone">Teléfono</label>
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                defaultValue={data.actor.phone ?? "+504"}
                required
                pattern="\+504[2389][0-9]{7}"
              />
            </div>
            <p className="muted" style={{ fontSize: 14, marginBottom: 20 }}>
              {data.actor.email} · {data.actor.role}
            </p>
            <Button disabled={busy}>Guardar perfil</Button>
          </form>
          <section className="card">
            <h2 className="section-head">Direcciones frecuentes</h2>
            {!data.addresses.length && (
              <p className="muted" style={{ fontSize: 14 }}>
                Guarda tu origen desde la pantalla de solicitud.
              </p>
            )}
            {data.addresses.map((p) => (
              <div
                className="between"
                key={p.id}
                style={{
                  padding: "12px 0",
                  borderBottom: "1px solid var(--line)",
                }}
              >
                <div>
                  <b style={{ fontSize: 14 }}>{p.label}</b>
                  <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                    {p.address}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  aria-label={`Eliminar ${p.label}`}
                  onClick={() => command("address.delete", { id: p.id })}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            ))}
            <div style={{ marginTop: 28 }}>
              <h3>Estamos para ayudarte</h3>
              <p className="muted mt-3 text-sm">
                {data.settings.operating_hours}
              </p>
              <Button asChild variant="outline" className="mt-4">
                <a href={`tel:${data.settings.phone}`}>
                  <Phone size={16} />
                  {data.settings.phone}
                </a>
              </Button>
            </div>
          </section>
        </div>
      </div>
    );
  return (
    <div className="stack">
      <div className="page-head">
        <h1>Configuración</h1>
        <p>Personaliza la operación y las tarifas de tu empresa.</p>
      </div>
      <div className="grid2">
        <form className="card" onSubmit={(e) => save(e, "settings.save")}>
          <h2 className="section-head">Identidad y operación</h2>
          {[
            ["name", "Nombre comercial", data.settings.name, "text"],
            ["phone", "Teléfono de atención", data.settings.phone, "tel"],
            ["color", "Color corporativo", data.settings.color, "color"],
            [
              "commission_percent",
              "Comisión de la empresa (%)",
              data.settings.commission_percent,
              "number",
            ],
            [
              "cancellation_minutes",
              "Minutos para cancelar desde la app",
              data.settings.cancellation_minutes,
              "number",
            ],
          ].map(([key, label, value, type]) => (
            <div className="field" key={key}>
              <label htmlFor={String(key)}>{label}</label>
              <input
                id={String(key)}
                name={String(key)}
                type={String(type)}
                step={key === "commission_percent" ? "0.01" : undefined}
                required
                defaultValue={value}
              />
            </div>
          ))}
          <Button disabled={busy}>Guardar configuración</Button>
        </form>
        <form className="card" onSubmit={(e) => save(e, "pricing.save")}>
          <h2 className="section-head">Tarifas del servicio</h2>
          <div className="notice" style={{ marginBottom: 22 }}>
            Los precios iniciales son ficticios para pruebas; no representan
            tarifas oficiales.
          </div>
          <div className="grid2">
            {[
              ["base", "Tarifa base (L)"],
              ["per_km", "Precio por km (L)"],
              ["minimum", "Tarifa mínima (L)"],
              ["night_surcharge", "Recargo nocturno (L)"],
              ["night_start", "Inicio nocturno (0–23 h)"],
              ["night_end", "Fin nocturno (0–23 h)"],
            ].map(([key, label]) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{label}</label>
                <input
                  id={key}
                  name={key}
                  type="number"
                  min={0}
                  max={
                    key.startsWith("night_") && key !== "night_surcharge"
                      ? 23
                      : 10000
                  }
                  step={
                    key === "night_start" || key === "night_end" ? 1 : ".01"
                  }
                  required
                  defaultValue={data.pricing[key as keyof Data["pricing"]]}
                />
              </div>
            ))}
          </div>
          <p
            className="muted"
            style={{ fontSize: 13, lineHeight: 1.6, margin: "6px 0 20px" }}
          >
            Máximo entre tarifa mínima y (tarifa base + kilómetros × precio por
            km), más el recargo nocturno aplicable. Se conservan las condiciones
            de cada cotización.
          </p>
          <Button disabled={busy}>Guardar tarifas</Button>
        </form>
      </div>
      <Coverage data={data} command={command} />
    </div>
  );
}
export function Finance({ data, command }: { data: Data; command: Command }) {
  const [day, setDay] = useState("");
  const admin = data.actor.role === "administrador";
  const total = data.payments.reduce((s, p) => s + Number(p.amount), 0),
    company = data.payments.reduce((s, p) => s + Number(p.company_amount), 0),
    driver = data.payments.reduce((s, p) => s + Number(p.driver_amount), 0);
  return (
    <div className="stack">
      <div className="between page-head">
        <div>
          <h1>{admin ? "Finanzas" : "Mis ingresos"}</h1>
          <p>
            Pagos registrados por servicios completados. Hasta 100 registros
            recientes.
          </p>
        </div>
        {admin && (
          <Button asChild variant="outline">
            <a href="/api/export">
              <Download size={16} />
              Exportar viajes
            </a>
          </Button>
        )}
      </div>
      <div className="grid3">
        {[
          ["Ingresos registrados", total],
          ["Para conductores", driver],
          ["Para la empresa", company],
        ].map(([label, value]) => (
          <div className="card" key={label}>
            <Wallet size={20} className="muted" />
            <p className="muted" style={{ fontSize: 14, marginTop: 15 }}>
              {label}
            </p>
            <h2 style={{ fontSize: 28, marginTop: 8 }}>{money(value)}</h2>
          </div>
        ))}
      </div>
      <div className="grid3">
        {[
          ["Ganancia de conductores hoy", data.earnings.day],
          ["Ganancia en los últimos 7 días", data.earnings.week],
          ["Ganancia del mes actual", data.earnings.month],
        ].map(([label, value]) => (
          <div className="card" key={label}>
            <p className="muted text-sm">{label}</p>
            <h2 className="mt-3">{money(value)}</h2>
          </div>
        ))}
      </div>
      <div className="card table-wrap">
        <h2 className="section-head">Control de pagos</h2>
        <table>
          <thead>
            <tr>
              <th>Servicio</th>
              <th>Conductor</th>
              <th>Método</th>
              <th>Importe</th>
              <th>Verificación</th>
              {admin && <th>Acción</th>}
            </tr>
          </thead>
          <tbody>
            {data.payments.map((p) => (
              <tr key={p.id}>
                <td>#{String(p.number).padStart(5, "0")}</td>
                <td>{p.driver_name}</td>
                <td>{p.method}</td>
                <td>
                  <b>{money(p.amount)}</b>
                </td>
                <td>
                  <span
                    className={`badge ${p.verified ? "completado" : "pendiente"}`}
                  >
                    {p.verified ? "Verificado" : "Pendiente"}
                  </span>
                </td>
                {admin && (
                  <td>
                    {!p.verified && (
                      <Button
                        variant="outline"
                        onClick={() => command("payment.verify", { id: p.id })}
                      >
                        <CheckCircle2 size={15} />
                        Verificar
                      </Button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!data.payments.length && (
          <div className="empty">Aún no se han registrado pagos.</div>
        )}
      </div>
      {admin && (
        <form
          className="card"
          onSubmit={async (e) => {
            e.preventDefault();
            await command("closing.create", { day });
          }}
        >
          <h2 className="section-head">Cierre diario</h2>
          <p className="muted" style={{ fontSize: 14, marginBottom: 18 }}>
            Registra el total verificado de un día anterior sin viajes
            pendientes.
          </p>
          <div className="row" style={{ maxWidth: 460 }}>
            <input
              aria-label="Día de cierre"
              type="date"
              required
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
            <Button className="shrink-0">Registrar cierre</Button>
          </div>
        </form>
      )}
      {admin && data.closings.length > 0 && (
        <section className="card">
          <h2 className="section-head">Cierres registrados</h2>
          {data.closings.map((c) => (
            <div
              key={c.day}
              className="between py-3 border-b border-gray-100 text-sm"
            >
              <span>{String(c.day).slice(0, 10)}</span>
              <b>{money(c.amount)}</b>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
