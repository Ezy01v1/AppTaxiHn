import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import pg from "pg";
loadEnvConfig(process.cwd());
const db = new pg.Client({
  connectionString: (
    process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL
  )?.replace("sslmode=require", "sslmode=verify-full"),
});
await db.connect();
const users = [];
try {
  for (const role of ["administrador", "operador", "conductor", "cliente"]) {
    const email = `${role}@taxihn.example`,
      password = randomBytes(18).toString("base64url");
    const res = await fetch(`${process.env.NEON_AUTH_BASE_URL}/sign-up/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
      },
      body: JSON.stringify({ email, password, name: `Prueba ${role}` }),
    });
    const result = await res.json();
    if (!res.ok) {
      console.log(
        `${role}: no creado (${res.status}); no se cambió su contraseña.`,
      );
      continue;
    }
    if (!result.user?.id) throw new Error(`No se devolvió usuario: ${role}`);
    await db.query(
      "INSERT INTO profiles(id,name,email,phone,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING",
      [result.user.id, result.user.name, email, "+50499990000", role],
    );
    if (role === "conductor")
      await db.query(
        "UPDATE drivers SET profile_id=$1 WHERE license='DEMO-001' AND profile_id IS NULL",
        [result.user.id],
      );
    users.push({ role, email, password });
    console.log(`Creado: ${role}`);
  }
  if (users.length)
    await writeFile(".test-users.json", JSON.stringify(users, null, 2));
} finally {
  await db.end();
}
