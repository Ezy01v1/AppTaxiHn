import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const users = JSON.parse(readFileSync(".test-users.json", "utf8")) as {
  role: string;
  email: string;
  password: string;
}[];
test("solicitud móvil desde el mapa, tarifa visible y confirmación persistida", async ({
  page,
}) => {
  const u = users.find((x) => x.role === "cliente")!;
  let tripId: string | undefined;
  try {
    const bad = await page.request.post("/api/auth/sign-in/email", {
      headers: { Origin: "http://localhost:3000" },
      data: { email: u.email, password: "incorrecta-para-prueba" },
    });
    expect(bad.status()).toBe(401);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/auth/sign-in");
    await page.getByLabel("Correo electrónico").fill(u.email);
    await page.getByLabel("Contraseña", { exact: true }).fill(u.password);
    await page
      .getByRole("button", { name: "Iniciar sesión", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "¿A dónde vamos?" }),
    ).toBeVisible();
    const map = page.locator(".leaflet-container");
    await expect(map).toBeVisible();
    await expect(page.locator(".leaflet-tile-loaded").first()).toBeVisible();
    await map.click({ position: { x: 130, y: 160 } });
    await map.click({ position: { x: 240, y: 220 } });
    await page
      .getByLabel("Punto de partida")
      .fill("Prueba móvil: barrio La Ronda");
    await page
      .getByLabel("Destino", { exact: true })
      .fill("Prueba móvil: cerca del centro");
    await page.getByLabel("Teléfono", { exact: true }).fill("+50499990000");
    await page.getByRole("button", { name: "Consultar ruta y tarifa" }).click();
    await expect(
      page.getByText("Tarifa estimada", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Confirmar solicitud" }),
    ).toBeEnabled();
    await page.screenshot({
      path: "test-results/client-mobile-request.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "Confirmar solicitud" }).click();
    await expect(page).toHaveURL(/panel\/viajes/);
    const data = await (await page.request.get("/api/data")).json();
    const trip = data.trips.find(
      (t: { origin: string; status: string }) =>
        t.origin === "Prueba móvil: barrio La Ronda" &&
        t.status === "pendiente",
    );
    expect(trip).toBeTruthy();
    tripId = trip.id;
  } finally {
    if (tripId) {
      const r = await page.request.post("/api/command", {
        headers: { Origin: "http://localhost:3000" },
        data: {
          action: "trip.status",
          data: {
            id: tripId,
            status: "cancelado",
            reason: "Fin de prueba de solicitud móvil",
          },
        },
      });
      expect(r.ok()).toBeTruthy();
    }
  }
});
