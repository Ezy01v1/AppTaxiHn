import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
loadEnvConfig(process.cwd());
const db = new pg.Client({
  connectionString: (
    process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL
  )?.replace("sslmode=require", "sslmode=verify-full"),
});
await db.connect();
try {
  await db.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY,applied_at timestamptz DEFAULT now())",
  );
  for (const name of (await readdir("db/migrations"))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    const { rowCount } = await db.query(
      "SELECT 1 FROM schema_migrations WHERE name=$1",
      [name],
    );
    if (rowCount) continue;
    await db.query("BEGIN");
    try {
      await db.query(await readFile(`db/migrations/${name}`, "utf8"));
      await db.query("INSERT INTO schema_migrations(name) VALUES($1)", [name]);
      await db.query("COMMIT");
      console.log(`Aplicada: ${name}`);
    } catch (e) {
      await db.query("ROLLBACK");
      throw e;
    }
  }
  if (process.argv.includes("--seed")) {
    await db.query(await readFile("db/seed.sql", "utf8"));
    console.log("Datos ficticios insertados.");
  }
} finally {
  await db.end();
}
