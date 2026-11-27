"use client";
import dynamic from "next/dynamic";
import type { Data } from "@/lib/client-types";
import { statusLabels, type Status, money } from "@/lib/domain";
const DistributionChart = dynamic(
  () => import("./charts").then((m) => m.DistributionChart),
  { ssr: false },
);
const TripsChart = dynamic(() => import("./charts").then((m) => m.TripsChart), {
  ssr: false,
});
export function Reports({ data }: { data: Data }) {
  return (
    <div className="stack">
      <div className="page-head">
        <h1>Reportes de la operación</h1>
        <p>
          Indicadores agregados desde PostgreSQL, independientes de la
          paginación.
        </p>
      </div>
      <div className="grid3">
        <div className="card">
          <p className="muted">Ingresos mensuales</p>
          <h2 className="mt-3">{money(data.stats.revenue_month)}</h2>
        </div>
        <div className="card">
          <p className="muted">Calificación promedio</p>
          <h2 className="mt-3">
            {data.rating.average ?? "Sin calificaciones"}
            {data.rating.average ? " / 5" : ""}
          </h2>
          <small className="muted">
            {data.rating.count} servicios calificados
          </small>
        </div>
        <div className="card">
          <p className="muted">Completados / cancelados</p>
          <h2 className="mt-3">
            {data.stats.completed} / {data.stats.cancelled}
          </h2>
        </div>
      </div>
      <section className="card">
        <h2 className="section-head">Viajes por día</h2>
        <TripsChart data={data.chart} />
      </section>
      <div className="grid2">
        {[
          { title: "Solicitudes por canal", data: data.channelCounts },
          { title: "Métodos de pago", data: data.methodCounts },
          {
            title: "Estados de los servicios",
            data: data.statusCounts.map((x) => ({
              ...x,
              name: statusLabels[x.name as Status],
            })),
          },
          {
            title: "Conductores con más servicios completados",
            data: data.topDrivers,
          },
        ].map((c) => (
          <section className="card" key={c.title}>
            <h2 className="section-head">{c.title}</h2>
            <DistributionChart data={c.data} />
          </section>
        ))}
      </div>
      <section className="card table-wrap">
        <h2 className="section-head">Historial de operaciones</h2>
        <table>
          <thead>
            <tr>
              <th>Acción</th>
              <th>Registro</th>
              <th>Responsable</th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            {data.audit.map((r, i) => (
              <tr key={i}>
                <td>{r.action}</td>
                <td>
                  <span
                    className="sub"
                    style={{
                      maxWidth: 180,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {r.entity_id}
                  </span>
                </td>
                <td>
                  {data.customers.find((c) => c.id === r.actor_id)?.name ??
                    r.actor_id}
                </td>
                <td>
                  {new Date(r.created_at).toLocaleString("es-HN", {
                    timeZone: "America/Tegucigalpa",
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.audit.length && (
          <p className="empty">Sin operaciones registradas.</p>
        )}
      </section>
    </div>
  );
}
