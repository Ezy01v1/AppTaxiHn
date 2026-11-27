import { describe, it, expect } from "vitest";
import {
  fare,
  canTransition,
  tripSchema,
  pointSchema,
  type Pricing,
} from "../../src/lib/domain";
const p: Pricing = {
  base: 35,
  per_km: 12,
  minimum: 60,
  night_surcharge: 20,
  night_start: 22,
  night_end: 5,
};
describe("Tarifas en centavos y horario de Honduras", () => {
  it("respeta la tarifa mínima", () => expect(fare(1, p, 12)).toBe(60));
  it("calcula kilómetros y recargo nocturno", () => {
    expect(fare(5, p, 12)).toBe(95);
    expect(fare(5, p, 22)).toBe(115);
    expect(fare(5, p, 4)).toBe(115);
    expect(fare(5, p, 5)).toBe(95);
  });
  it("redondea a centavos sin arrastrar decimales binarios", () =>
    expect(fare(3.333, p, 12)).toBe(75));
  it("rechaza distancias inválidas", () => {
    for (const d of [0, -1, NaN, Infinity])
      expect(() => fare(d, p, 12)).toThrow();
  });
  it("admite ventanas nocturnas que no cruzan medianoche", () => {
    expect(fare(1, { ...p, night_start: 18, night_end: 22 }, 19)).toBe(80);
    expect(fare(1, { ...p, night_start: 18, night_end: 22 }, 23)).toBe(60);
  });
});
describe("Máquina de estados", () => {
  it("impide completar un viaje no iniciado", () => {
    for (const s of [
      "pendiente",
      "asignado",
      "aceptado",
      "en_camino",
      "en_origen",
    ] as const)
      expect(canTransition(s, "completado")).toBe(false);
  });
  it("permite el flujo normal", () => {
    expect(canTransition("pendiente", "asignado")).toBe(true);
    expect(canTransition("asignado", "aceptado")).toBe(true);
    expect(canTransition("en_curso", "completado")).toBe(true);
  });
  it("hace inmutables los estados finales", () => {
    expect(canTransition("completado", "pendiente")).toBe(false);
    expect(canTransition("cancelado", "aceptado")).toBe(false);
  });
});
describe("Validaciones", () => {
  it("rechaza coordenadas fuera de Honduras", () =>
    expect(
      pointSchema.safeParse({ lat: 40, lng: -87, label: "Origen" }).success,
    ).toBe(false));
  it("rechaza solicitudes sin cotización o identificador idempotente", () =>
    expect(tripSchema.safeParse({ phone: "+50499990000" }).success).toBe(
      false,
    ));
});
