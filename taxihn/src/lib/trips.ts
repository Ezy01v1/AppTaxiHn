import type { PoolClient } from "pg";
import { AppError, audit, type Actor } from "./db";
import { canTransition, type Status } from "./domain";
export async function transition(
  db: PoolClient,
  a: Actor,
  id: string,
  to: Status,
  reason: string,
  finalAmount?: number,
) {
  const { rows } = await db.query(
    "SELECT * FROM trips WHERE id=$1 FOR UPDATE",
    [id],
  );
  const t = rows[0];
  if (!t) throw new AppError(404, "Viaje no encontrado.");
  if (!canTransition(t.status, to))
    throw new AppError(
      409,
      "El estado cambió o la transición no está permitida.",
    );
  if (a.role === "cliente") {
    if (t.customer_id !== a.id || to !== "cancelado")
      throw new AppError(403, "Operación no permitida.");
    const {
      rows: [settings],
    } = await db.query(
      "SELECT cancellation_minutes FROM company_settings WHERE id=1",
    );
    if (
      !["pendiente", "asignado"].includes(t.status) ||
      Date.now() - new Date(t.created_at).getTime() >
        settings.cancellation_minutes * 60000
    )
      throw new AppError(409, "Contacta a soporte para cancelar este viaje.");
  }
  if (a.role === "conductor") {
    const {
      rows: [d],
    } = await db.query(
      "SELECT id FROM drivers WHERE profile_id=$1 AND active=true",
      [a.id],
    );
    if (
      d?.id !== t.driver_id ||
      ![
        "aceptado",
        "rechazado",
        "en_camino",
        "en_origen",
        "en_curso",
        "completado",
      ].includes(to)
    )
      throw new AppError(403, "Este servicio no está asignado a ti.");
  }
  if (["cancelado", "rechazado"].includes(to) && reason.trim().length < 5)
    throw new AppError(400, "Indica un motivo de al menos 5 caracteres.");
  if (to === "asignado")
    throw new AppError(400, "Usa la operación de asignación.");
  if (t.status === "asignado" && ["aceptado", "rechazado"].includes(to)) {
    const {
      rows: [offer],
    } = await db.query(
      "SELECT id,expires_at FROM trip_assignments WHERE trip_id=$1 ORDER BY created_at DESC LIMIT 1",
      [id],
    );
    if (!offer || new Date(offer.expires_at).getTime() < Date.now())
      throw new AppError(
        409,
        "La oferta venció. El operador debe volver a asignar el viaje.",
      );
    await db.query(
      "UPDATE trip_assignments SET responded_at=now() WHERE id=$1",
      [offer.id],
    );
  }
  if (to === "completado") {
    const amount = finalAmount ?? Number(t.estimated_amount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 100000)
      throw new AppError(400, "Importe inválido.");
    const {
      rows: [s],
    } = await db.query(
      "SELECT commission_percent FROM company_settings WHERE id=1",
    );
    const commission =
      t.pricing_snapshot.commission_percent ?? s.commission_percent;
    const cents = Math.round(amount * 100),
      company = Math.round((cents * Number(commission)) / 100);
    await db.query(
      "INSERT INTO payments(trip_id,amount,method,verified,company_amount,driver_amount) VALUES($1,$2,$3,$4,$5,$6)",
      [
        id,
        cents / 100,
        t.payment_method,
        t.payment_method === "efectivo",
        company / 100,
        (cents - company) / 100,
      ],
    );
    await db.query("UPDATE trips SET final_amount=$2 WHERE id=$1", [
      id,
      cents / 100,
    ]);
  }
  await db.query("UPDATE trips SET status=$2,updated_at=now() WHERE id=$1", [
    id,
    to,
  ]);
  await db.query(
    "INSERT INTO trip_status_history(trip_id,previous_status,status,actor_id,reason) VALUES($1,$2,$3,$4,$5)",
    [id, t.status, to, a.id, reason],
  );
  if (
    ["completado", "cancelado", "rechazado", "expirado"].includes(to) &&
    t.driver_id
  ) {
    await db.query("UPDATE drivers SET availability='conectado' WHERE id=$1", [
      t.driver_id,
    ]);
    if (["rechazado", "expirado"].includes(to)) {
      await db.query(
        "UPDATE trips SET status='pendiente',driver_id=NULL WHERE id=$1",
        [id],
      );
      await db.query(
        "INSERT INTO trip_status_history(trip_id,previous_status,status,actor_id,reason) VALUES($1,$2,'pendiente',$3,'Disponible para nueva asignación')",
        [id, to, a.id],
      );
    }
  }
  if (t.customer_id)
    await db.query(
      "INSERT INTO notifications(user_id,trip_id,message) VALUES($1,$2,$3)",
      [t.customer_id, id, `Tu viaje #${t.number}: ${to.replaceAll("_", " ")}`],
    );
  await audit(db, a, `viaje.${to}`, id);
  return { ok: true };
}
export async function assign(
  db: PoolClient,
  a: Actor,
  id: string,
  driverId: string,
) {
  const {
    rows: [t],
  } = await db.query("SELECT * FROM trips WHERE id=$1 FOR UPDATE", [id]);
  if (!t) throw new AppError(404, "Viaje no encontrado.");
  if (!["pendiente", "asignado"].includes(t.status))
    throw new AppError(409, "Este viaje ya no admite asignación.");
  const {
    rows: [d],
  } = await db.query(
    "SELECT d.*,v.status AS vehicle_status FROM drivers d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.id=$1 AND d.license_expire>=(now() AT TIME ZONE 'America/Tegucigalpa')::date AND (v.documents_expire IS NULL OR v.documents_expire>=(now() AT TIME ZONE 'America/Tegucigalpa')::date) AND (v.insurance_expire IS NULL OR v.insurance_expire>=(now() AT TIME ZONE 'America/Tegucigalpa')::date) FOR UPDATE OF d",
    [driverId],
  );
  if (
    !d ||
    !d.active ||
    d.availability !== "conectado" ||
    d.vehicle_status !== "disponible"
  )
    throw new AppError(
      409,
      "Conductor no elegible: revisa disponibilidad, licencia y vehículo.",
    );
  if (t.driver_id)
    await db.query("UPDATE drivers SET availability='conectado' WHERE id=$1", [
      t.driver_id,
    ]);
  await db.query(
    "UPDATE trips SET driver_id=$2,status='asignado',updated_at=now() WHERE id=$1",
    [id, driverId],
  );
  await db.query("UPDATE drivers SET availability='ocupado' WHERE id=$1", [
    driverId,
  ]);
  await db.query(
    "INSERT INTO trip_assignments(trip_id,driver_id,assigned_by) VALUES($1,$2,$3)",
    [id, driverId, a.id],
  );
  await db.query(
    "INSERT INTO trip_status_history(trip_id,previous_status,status,actor_id) VALUES($1,$2,'asignado',$3)",
    [id, t.status, a.id],
  );
  if (d.profile_id)
    await db.query(
      "INSERT INTO notifications(user_id,trip_id,message) VALUES($1,$2,$3)",
      [d.profile_id, id, `Nuevo servicio #${t.number}`],
    );
  await audit(db, a, "viaje.asignar", id);
  return { ok: true };
}
