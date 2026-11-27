import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
import pg from "pg";
loadEnvConfig(process.cwd());
const db = new pg.Client({
  connectionString: (
    process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL
  )?.replace("sslmode=require", "sslmode=verify-full"),
});
await db.connect();
try {
  const r = await db.query(
    "DELETE FROM driver_locations WHERE updated_at<now()-interval '24 hours' OR driver_id IN(SELECT id FROM drivers WHERE availability='desconectado')",
  );
  await db.query(
    "DELETE FROM rate_limits WHERE window_start<now()-interval '1 day'",
  );
  await db.query(
    "DELETE FROM quotes WHERE expires_at<now()-interval '1 day' AND id NOT IN(SELECT quote_id FROM trips WHERE quote_id IS NOT NULL)",
  );
  console.log(`Ubicaciones eliminadas: ${r.rowCount}`);
} finally {
  await db.end();
}
