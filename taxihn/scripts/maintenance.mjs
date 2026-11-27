import nextEnv from "@next/env";
import pg from "pg";
nextEnv.loadEnvConfig(process.cwd());
const pool = new pg.Pool({
  connectionString: (
    process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL
  )?.replace("sslmode=require", "sslmode=verify-full"),
  max: 1,
});
export async function sweep() {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const { rows } = await db.query(
      "SELECT t.id,t.number,t.driver_id,t.customer_id,a.id AS assignment_id,a.assigned_by FROM trips t JOIN LATERAL(SELECT id,assigned_by,expires_at,responded_at FROM trip_assignments WHERE trip_id=t.id ORDER BY created_at DESC LIMIT 1) a ON true WHERE t.status='asignado' AND a.responded_at IS NULL AND a.expires_at<now() FOR UPDATE OF t SKIP LOCKED",
    );
    for (const t of rows) {
      await db.query(
        "UPDATE trips SET status='pendiente',driver_id=NULL,updated_at=now() WHERE id=$1",
        [t.id],
      );
      await db.query(
        "UPDATE drivers SET availability='conectado' WHERE id=$1",
        [t.driver_id],
      );
      await db.query(
        "UPDATE trip_assignments SET responded_at=now() WHERE id=$1",
        [t.assignment_id],
      );
      await db.query(
        "INSERT INTO trip_status_history(trip_id,previous_status,status,actor_id,reason) VALUES($1,'asignado','expirado',$2,'Sin respuesta del conductor en 2 minutos'),($1,'expirado','pendiente',$2,'Disponible para nueva asignación')",
        [t.id, t.assigned_by],
      );
      await db.query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'sistema.asignacion_expirada',$2)",
        [t.assigned_by, t.id],
      );
      if (t.customer_id)
        await db.query(
          "INSERT INTO notifications(user_id,trip_id,message) VALUES($1,$2,'Seguimos buscando un conductor para tu viaje')",
          [t.customer_id, t.id],
        );
    }
    await db.query(
      "DELETE FROM driver_locations WHERE updated_at<now()-interval '24 hours' OR driver_id IN(SELECT id FROM drivers WHERE availability='desconectado')",
    );
    await db.query(
      "DELETE FROM rate_limits WHERE window_start<now()-interval '1 day'",
    );
    await db.query(
      "DELETE FROM quotes WHERE expires_at<now()-interval '1 day' AND id NOT IN(SELECT quote_id FROM trips WHERE quote_id IS NOT NULL)",
    );
    await db.query("COMMIT");
    if (rows.length) console.log(`Asignaciones expiradas: ${rows.length}`);
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
let running = false;
async function run() {
  if (running) return;
  running = true;
  try {
    await sweep();
  } catch (e) {
    console.error("Mantenimiento fallido:", e.code ?? "DATABASE_ERROR");
    process.exitCode = 1;
  } finally {
    running = false;
  }
}
await run();
if (process.argv.includes("--watch")) {
  console.log("Mantenimiento activo cada 30 segundos. Ctrl+C para detener.");
  const timer = setInterval(run, 30000);
  async function stop() {
    clearInterval(timer);
    await pool.end();
    process.exit(0);
  }
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
} else await pool.end();
