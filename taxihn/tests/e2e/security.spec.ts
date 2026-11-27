import { test, expect, type APIRequestContext } from "@playwright/test";
import { readFileSync } from "node:fs";
const users = JSON.parse(readFileSync(".test-users.json", "utf8")) as {
  role: string;
  email: string;
  password: string;
}[];
async function login(api: APIRequestContext, role: string) {
  const u = users.find((x) => x.role === role)!;
  expect(
    (
      await api.post("/api/auth/sign-in/email", {
        headers: { Origin: "http://localhost:3000" },
        data: { email: u.email, password: u.password },
      })
    ).ok(),
  ).toBeTruthy();
}
async function command(api: APIRequestContext, action: string, data: unknown) {
  return api.post("/api/command", {
    headers: { Origin: "http://localhost:3000" },
    data: { action, data },
  });
}
test("RLS entre clientes, concurrencia de asignación y eventos privados en vivo", async ({
  playwright,
}) => {
  const api = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    }),
    admin = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    }),
    other = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    }),
    op = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    });
  const abort = new AbortController();
  let tripId: string | undefined;
  try {
    await login(api, "cliente");
    await login(admin, "administrador");
    await login(op, "operador");
    const otherUser = {
      email: `aislamiento-${crypto.randomUUID()}@taxihn.example`,
      password: crypto.randomUUID(),
      name: "Prueba de aislamiento",
    };
    expect(
      (
        await other.post("/api/auth/sign-up/email", {
          headers: { Origin: "http://localhost:3000" },
          data: otherUser,
        })
      ).ok(),
    ).toBeTruthy();
    const cookies = (await api.storageState()).cookies
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");
    const stream = await fetch("http://localhost:3000/api/live", {
      headers: { cookie: cookies },
      signal: abort.signal,
    });
    expect(stream.status).toBe(200);
    const reader = stream.body!.getReader();
    const decoder = new TextDecoder();
    const initial = await reader.read();
    expect(decoder.decode(initial.value)).toContain("ready");
    const quoteResponse = await api.post("/api/quote", {
      headers: { Origin: "http://localhost:3000" },
      data: {
        origin: {
          lat: 14.103,
          lng: -87.203,
          label: "Prueba concurrencia origen",
        },
        destination: {
          lat: 14.099,
          lng: -87.184,
          label: "Prueba concurrencia destino",
        },
      },
    });
    expect(quoteResponse.ok()).toBeTruthy();
    const q = await quoteResponse.json();
    const create = await command(api, "trip.create", {
      quoteId: q.id,
      idempotencyKey: crypto.randomUUID(),
      customerName: "Prueba concurrencia",
      phone: "+50499990000",
      paymentMethod: "efectivo",
      channel: "aplicacion",
      notes: "",
    });
    expect(create.ok(), await create.text()).toBeTruthy();
    tripId = (await create.json()).id;
    const update = await Promise.race([
      reader.read(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("No llegó evento SSE")), 12000),
      ),
    ]);
    expect(decoder.decode(update.value)).toContain("refresh");
    const invisible = await other.get(`/api/trip/${tripId}`);
    expect(invisible.status()).toBe(404);
    const others = await (await other.get("/api/data")).json();
    expect(others.trips).toHaveLength(0);
    expect(others.payments).toHaveLength(0);
    expect(others.locations).toHaveLength(0);
    const editOther = await command(other, "trip.status", {
      id: tripId,
      status: "cancelado",
      reason: "Intento no autorizado",
    });
    expect(editOther.status()).toBe(404);
    const ad = await (await admin.get("/api/data")).json(),
      d = ad.drivers.find(
        (d: { availability: string; active: boolean }) =>
          d.availability === "conectado" && d.active,
      );
    const simultaneous = await Promise.all([
      command(op, "trip.assign", { id: tripId, driverId: d.id }),
      command(admin, "trip.assign", { id: tripId, driverId: d.id }),
    ]);
    expect(simultaneous.filter((r) => r.ok())).toHaveLength(1);
    expect(simultaneous.filter((r) => r.status() === 409)).toHaveLength(1);
    const cancel = await command(admin, "trip.status", {
      id: tripId,
      status: "cancelado",
      reason: "Fin de prueba automatizada de concurrencia",
    });
    expect(cancel.ok()).toBeTruthy();
    tripId = undefined;
  } finally {
    abort.abort();
    if (tripId)
      await command(admin, "trip.status", {
        id: tripId,
        status: "cancelado",
        reason: "Limpieza de prueba automatizada",
      }).catch(() => {});
    await Promise.all([
      api.dispose(),
      admin.dispose(),
      other.dispose(),
      op.dispose(),
    ]);
  }
});
