import { Pool, type PoolClient } from "pg";
import { auth } from "./auth-server";
import type { Role } from "./domain";
const globalDb = globalThis as unknown as { taxiPool?: Pool };
export const pool =
  globalDb.taxiPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL?.replace(
      "sslmode=require",
      "sslmode=verify-full",
    ),
    max: 5,
    connectionTimeoutMillis: 15000,
  });
if (pool.listenerCount("error") === 0)
  pool.on("error", () =>
    console.error(
      "Conexión PostgreSQL interrumpida; se reintentará en la próxima operación.",
    ),
  );
if (process.env.NODE_ENV !== "production") globalDb.taxiPool = pool;
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export type Actor = {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
};
export async function actor(): Promise<Actor> {
  const { data, error } = await auth.getSession();
  if (error || !data?.user)
    throw new AppError(401, "Inicia sesión para continuar.");
  const u = data.user;
  await pool.query(
    "INSERT INTO profiles(id,name,email) VALUES($1,$2,$3) ON CONFLICT(id) DO NOTHING",
    [u.id, u.name, u.email],
  );
  const { rows } = await pool.query(
    "SELECT id,name,email,phone,role,active FROM profiles WHERE id=$1",
    [u.id],
  );
  if (!rows[0]?.active) throw new AppError(403, "La cuenta está desactivada.");
  return rows[0];
}
export function requireRole(a: Actor, ...allowed: Role[]) {
  if (!allowed.includes(a.role))
    throw new AppError(403, "No tienes permiso para esta operación.");
}
export async function transaction<T>(
  a: Actor,
  fn: (db: PoolClient) => Promise<T>,
): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query("SET LOCAL ROLE taxihn_app");
    await db.query(
      "SELECT set_config('app.user_id',$1,true),set_config('app.role',$2,true)",
      [a.id, a.role],
    );
    const result = await fn(db);
    await db.query("COMMIT");
    return result;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
export async function audit(
  db: PoolClient,
  a: Actor,
  action: string,
  id: string,
) {
  await db.query(
    "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,$2,$3)",
    [a.id, action, id],
  );
}
export async function rateLimit(a: Actor) {
  const { rows } = await pool.query(
    "INSERT INTO rate_limits(key) VALUES($1) ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN rate_limits.window_start<now()-interval '1 minute' THEN 1 ELSE rate_limits.hits+1 END,window_start=CASE WHEN rate_limits.window_start<now()-interval '1 minute' THEN now() ELSE rate_limits.window_start END RETURNING hits",
    [a.id],
  );
  if (rows[0].hits > 60)
    throw new AppError(429, "Demasiadas solicitudes. Espera un minuto.");
}
