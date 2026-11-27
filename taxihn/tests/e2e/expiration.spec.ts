import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { loadEnvConfig } from "@next/env";
import { Client } from "pg";
loadEnvConfig(process.cwd());
const users = JSON.parse(readFileSync(".test-users.json", "utf8")) as {
  role: string;
  email: string;
  password: string;
}[];
test("oferta vencida no se acepta y mantenimiento devuelve el servicio a despacho", async ({
  playwright,
}) => {
  const client = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    }),
    admin = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    }),
    driver = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    });
  const db = new Client({
    connectionString: (
      process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL
    )?.replace("sslmode=require", "sslmode=verify-full"),
  });
  let id: string | undefined;
  async function command(api: typeof client, action: string, data: unknown) {
    return api.post("/api/command", {
      headers: { Origin: "http://localhost:3000" },
      data: { action, data },
    });
  }
  try {
    for (const [api, role] of [
      [client, "cliente"],
      [admin, "administrador"],
      [driver, "conductor"],
    ] as const) {
      const u = users.find((u) => u.role === role)!;
      expect(
        (
          await api.post("/api/auth/sign-in/email", {
            headers: { Origin: "http://localhost:3000" },
            data: { email: u.email, password: u.password },
          })
        ).ok(),
      ).toBeTruthy();
    }
    const q = await client.post("/api/quote", {
      headers: { Origin: "http://localhost:3000" },
      data: {
        origin: {
          lat: 14.103,
          lng: -87.203,
          label: "Prueba vencimiento: origen",
        },
        destination: {
          lat: 14.099,
          lng: -87.184,
          label: "Prueba vencimiento: destino",
        },
      },
    });
    expect(q.ok()).toBeTruthy();
    const quote = await q.json();
    const created = await command(client, "trip.create", {
      quoteId: quote.id,
      idempotencyKey: crypto.randomUUID(),
      customerName: "Prueba de vencimiento",
      phone: "+50499990000",
      paymentMethod: "efectivo",
    });
    expect(created.ok()).toBeTruthy();
    id = (await created.json()).id;
    const data = await (await driver.get("/api/data")).json(),
      driverId = data.drivers[0].id;
    await command(driver, "driver.availability", { availability: "conectado" });
    expect(
      (await command(admin, "trip.assign", { id, driverId })).ok(),
    ).toBeTruthy();
    await db.connect();
    await db.query(
      "UPDATE trip_assignments SET expires_at=now()-interval '1 minute' WHERE trip_id=$1",
      [id],
    );
    expect(
      (
        await command(driver, "trip.status", { id, status: "aceptado" })
      ).status(),
    ).toBe(409);
    execFileSync(process.execPath, ["scripts/maintenance.mjs"], {
      encoding: "utf8",
      timeout: 20000,
    });
    const after = await (await admin.get("/api/data")).json();
    expect(after.trips.find((t: { id: string }) => t.id === id).status).toBe(
      "pendiente",
    );
    expect(
      after.drivers.find((d: { id: string }) => d.id === driverId).availability,
    ).toBe("conectado");
  } finally {
    if (id)
      await command(admin, "trip.status", {
        id,
        status: "cancelado",
        reason: "Fin de prueba de vencimiento",
      });
    await db.end().catch(() => {});
    await Promise.all([client.dispose(), admin.dispose(), driver.dispose()]);
  }
});
