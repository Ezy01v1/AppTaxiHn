import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const users = JSON.parse(readFileSync(".test-users.json", "utf8")) as {
  role: string;
  email: string;
  password: string;
}[];
test("administración, validaciones, perfil e instalación PWA", async ({
  page,
}) => {
  const u = users.find((x) => x.role === "administrador")!;
  const login = await page.request.post("/api/auth/sign-in/email", {
    headers: { Origin: "http://localhost:3000" },
    data: { email: u.email, password: u.password },
  });
  expect(login.ok()).toBeTruthy();
  const suffix = Date.now().toString().slice(-7);
  await page.goto("/panel/vehiculos");
  await page.getByRole("button", { name: "Registrar", exact: true }).click();
  await page.getByLabel("Unidad interna").fill("QA-" + suffix);
  await page.getByLabel("Placa", { exact: true }).fill("QA-" + suffix);
  await page.getByLabel("Marca", { exact: true }).fill("Toyota");
  await page.getByLabel("Modelo", { exact: true }).fill("Corolla");
  await page.getByLabel("Color", { exact: true }).fill("Blanco");
  await page.getByLabel("Vencimiento de documentos").fill("2028-12-31");
  await page.getByLabel("Vencimiento del seguro").fill("2028-12-31");
  await page.getByRole("button", { name: "Guardar registro" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("cell", { name: "QA-" + suffix, exact: true }).first(),
  ).toBeVisible();
  await page.goto("/panel/configuracion");
  await expect(
    page.getByRole("heading", { name: "Zonas de cobertura" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Cargos adicionales autorizados" }),
  ).toBeVisible();
  const data = await (await page.request.get("/api/data")).json();
  const pricing = data.pricing;
  const save = await page.request.post("/api/command", {
    headers: { Origin: "http://localhost:3000" },
    data: { action: "pricing.save", data: pricing },
  });
  expect(save.ok()).toBeTruthy();
  const badPhone = await page.request.post("/api/command", {
    headers: { Origin: "http://localhost:3000" },
    data: { action: "profile.save", data: { name: u.role, phone: "123" } },
  });
  expect(badPhone.status()).toBe(400);
  await page.goto("/panel/reportes");
  await expect(
    page.getByRole("heading", { name: "Reportes de la operación" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Solicitudes por canal" }),
  ).toBeVisible();
  await page.goto("/panel/finanzas");
  await expect(
    page.getByRole("heading", { name: "Finanzas", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Cierre diario", exact: true }),
  ).toBeVisible();
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBeTruthy();
  expect((await manifest.json()).display).toBe("standalone");
  const disable = await page.request.post("/api/command", {
    headers: { Origin: "http://localhost:3000" },
    data: {
      action: "vehicle.status",
      data: {
        id: (await (await page.request.get("/api/data")).json()).vehicles.find(
          (v: { unit: string }) => v.unit === "QA-" + suffix,
        ).id,
        status: "inactivo",
      },
    },
  });
  expect(disable.ok()).toBeTruthy();
});
