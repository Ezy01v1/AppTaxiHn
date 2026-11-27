"use client";
import type { Data } from "@/lib/client-types";
import { statusLabels } from "@/lib/domain";
import { Button } from "./ui/button";
export function HistoryFilters({
  data,
  onApply,
}: {
  data: Data;
  onApply: (query: string) => void;
}) {
  return (
    <form
      className="card mb-5"
      onSubmit={(e) => {
        e.preventDefault();
        const values = new FormData(e.currentTarget);
        const params = new URLSearchParams();
        values.forEach((v, k) => {
          if (String(v)) params.set(k, String(v));
        });
        onApply(params.toString());
      }}
    >
      <h3 className="section-head">Buscar en todo el historial</h3>
      <div className="grid3">
        <div className="field">
          <label htmlFor="history-q">Cliente, dirección o número</label>
          <input
            id="history-q"
            name="q"
            maxLength={100}
            placeholder="Buscar servicios…"
          />
        </div>
        <div className="field">
          <label htmlFor="history-status">Estado</label>
          <select id="history-status" name="status">
            <option value="">Todos</option>
            {Object.entries(statusLabels).map(([s, l]) => (
              <option key={s} value={s}>
                {l}
              </option>
            ))}
          </select>
        </div>
        {["administrador", "operador"].includes(data.actor.role) && (
          <div className="field">
            <label htmlFor="history-driver">Conductor</label>
            <select id="history-driver" name="driver">
              <option value="">Todos</option>
              {data.drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="history-from">Desde</label>
          <input id="history-from" name="from" type="date" />
        </div>
        <div className="field">
          <label htmlFor="history-to">Hasta</label>
          <input id="history-to" name="to" type="date" />
        </div>
        <div className="row">
          <Button>Aplicar filtros</Button>
          <Button type="reset" variant="ghost" onClick={() => onApply("")}>
            Limpiar
          </Button>
        </div>
      </div>
    </form>
  );
}
