import { test, expect, type APIRequestContext } from "@playwright/test";
import { readFileSync } from "node:fs";
const users = JSON.parse(readFileSync(".test-users.json", "utf8")) as {
  role: string;
  email: string;
  password: string;
}[];
const user = (role: string) => users.find((u) => u.role === role)!;
async function signIn(api: APIRequestContext, role: string) {
  const u = user(role);
  const r = await api.post("/api/auth/sign-in/email", {
    headers: { Origin: "http://localhost:3000" },
    data: { email: u.email, password: u.password },
  });
  expect(r.ok(), `Acceso ${role}: ${r.status()}`).toBeTruthy();
}
async function command(api: APIRequestContext, action: string, data: unknown) {
  return api.post("/api/command", {
    headers: { Origin: "http://localhost:3000" },
    data: { action, data },
  });
}
test("acceso, sesión, panel de administración y diseño móvil", async ({
  page,
}) => {
  await page.goto("/auth/sign-in");
  await page.getByLabel("Correo electrónico").fill(user("administrador").email);
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(user("administrador").password);
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/panel$/);
  await expect(
    page.getByRole("heading", { name: "Un buen día para avanzar" }),
  ).toBeVisible({ timeout: 30000 });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Un buen día para avanzar" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/admin-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/panel/conductores");
  await expect(
    page.getByRole("heading", { name: "Conductores", exact: true }),
  ).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  await page.screenshot({
    path: "test-results/mobile-drivers.png",
    fullPage: true,
  });
  await page.goto("/panel/perfil");
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .last()
    .click();
  await expect(page).toHaveURL(/auth\/sign-in/);
  const denied = await page.request.get("/api/data");
  expect(denied.status()).toBe(401);
});
test("cliente, cotización, despacho, conductor, pago y aislamiento de datos", async ({
  playwright,
}) => {
  const client = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    }),
    operator = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    }),
    driver = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    }),
    admin = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    });
  try {
    await signIn(client, "cliente");
    await signIn(operator, "operador");
    await signIn(driver, "conductor");
    await signIn(admin, "administrador");
    const forbidden = await command(client, "pricing.save", {
      base: 1,
      per_km: 1,
      minimum: 1,
      night_surcharge: 0,
      night_start: 22,
      night_end: 5,
    });
    expect(forbidden.status()).toBe(403);
    const origin = "Prueba de flujo: centro de Tegucigalpa",
      destination = "Prueba de flujo: boulevard Morazán";
    const qr = await client.post("/api/quote", {
      headers: { Origin: "http://localhost:3000" },
      data: {
        origin: { lat: 14.103, lng: -87.203, label: origin },
        destination: { lat: 14.099, lng: -87.184, label: destination },
      },
    });
    expect(qr.ok(), await qr.text()).toBeTruthy();
    const quote = await qr.json();
    const key = crypto.randomUUID(),
      payload = {
        quoteId: quote.id,
        idempotencyKey: key,
        customerName: "Cliente prueba",
        phone: "+50499990000",
        paymentMethod: "transferencia",
        channel: "aplicacion",
        notes: "Servicio automatizado de prueba",
      };
    const create = await command(client, "trip.create", payload);
    expect(create.ok(), await create.text()).toBeTruthy();
    const trip = await create.json();
    const duplicate = await command(client, "trip.create", payload);
    expect((await duplicate.json()).id).toBe(trip.id);
    const stateSkip = await command(client, "trip.status", {
      id: trip.id,
      status: "completado",
    });
    expect(stateSkip.status()).toBe(409);
    const driverData = await (await driver.get("/api/data")).json();
    expect(
      driverData.trips.find((t: { id: string }) => t.id === trip.id),
    ).toBeUndefined();
    const driverId = driverData.drivers[0].id;
    await command(driver, "driver.availability", { availability: "conectado" });
    const assignment = await command(operator, "trip.assign", {
      id: trip.id,
      driverId,
    });
    expect(assignment.ok(), await assignment.text()).toBeTruthy();
    for (const status of [
      "aceptado",
      "en_camino",
      "en_origen",
      "en_curso",
      "completado",
    ]) {
      const result = await command(driver, "trip.status", {
        id: trip.id,
        status,
        amount: 100,
      });
      expect(result.ok(), await result.text()).toBeTruthy();
    }
    const data = await (await admin.get("/api/data")).json();
    const payment = data.payments.find(
      (p: { number: number }) =>
        p.number ===
        data.trips.find((t: { id: string }) => t.id === trip.id).number,
    );
    expect(payment.verified).toBe(false);
    expect(Number(payment.amount)).toBe(100);
    expect(Number(payment.company_amount) + Number(payment.driver_amount)).toBe(
      100,
    );
    const verify = await command(admin, "payment.verify", { id: payment.id });
    expect(verify.ok()).toBeTruthy();
    const rating = await command(client, "rating.save", {
      id: trip.id,
      score: 5,
      comment: "Flujo automatizado verificado",
    });
    expect(rating.ok(), await rating.text()).toBeTruthy();
    const exportCsv = await operator.get("/api/export");
    expect(exportCsv.ok()).toBeTruthy();
    expect(await exportCsv.text()).toContain("Prueba de flujo");
    const crossOrigin = await client.post("/api/command", {
      headers: { Origin: "https://untrusted.example" },
      data: {
        action: "profile.save",
        data: { name: "Ataque", phone: "+50499990000" },
      },
    });
    expect(crossOrigin.status()).toBe(403);
  } finally {
    await Promise.all([
      client.dispose(),
      operator.dispose(),
      driver.dispose(),
      admin.dispose(),
    ]);
  }
});
