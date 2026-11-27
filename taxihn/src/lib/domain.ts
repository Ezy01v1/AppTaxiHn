import { z } from "zod";
export const roles = [
  "cliente",
  "conductor",
  "operador",
  "administrador",
] as const;
export type Role = (typeof roles)[number];
export const statuses = [
  "pendiente",
  "asignado",
  "aceptado",
  "en_camino",
  "en_origen",
  "en_curso",
  "completado",
  "rechazado",
  "cancelado",
  "expirado",
] as const;
export type Status = (typeof statuses)[number];
export const statusLabels: Record<Status, string> = {
  pendiente: "Pendiente",
  asignado: "Asignado",
  aceptado: "Aceptado",
  en_camino: "En camino",
  en_origen: "En el origen",
  en_curso: "En curso",
  completado: "Completado",
  rechazado: "Rechazado",
  cancelado: "Cancelado",
  expirado: "Expirado",
};
export const transitions: Record<Status, Status[]> = {
  pendiente: ["asignado", "cancelado", "expirado"],
  asignado: ["aceptado", "rechazado", "cancelado", "expirado"],
  aceptado: ["en_camino", "cancelado"],
  en_camino: ["en_origen", "cancelado"],
  en_origen: ["en_curso", "cancelado"],
  en_curso: ["completado"],
  completado: [],
  rechazado: ["pendiente"],
  cancelado: [],
  expirado: ["pendiente"],
};
export function canTransition(from: Status, to: Status) {
  return transitions[from]?.includes(to) ?? false;
}
export type Pricing = {
  base: number;
  per_km: number;
  minimum: number;
  night_surcharge: number;
  night_start: number;
  night_end: number;
};
export function fare(distance: number, p: Pricing, hour: number) {
  if (!Number.isFinite(distance) || distance <= 0)
    throw new Error("Distancia inválida");
  const night =
    p.night_start === p.night_end
      ? false
      : p.night_start > p.night_end
        ? hour >= p.night_start || hour < p.night_end
        : hour >= p.night_start && hour < p.night_end;
  return (
    (Math.max(
      Math.round(p.minimum * 100),
      Math.round(p.base * 100) + Math.round(distance * p.per_km * 100),
    ) +
      (night ? Math.round(p.night_surcharge * 100) : 0)) /
    100
  );
}
export const pointSchema = z.object({
  lat: z.number().min(13).max(16.6),
  lng: z.number().min(-90).max(-83),
  label: z.string().trim().min(3).max(250),
});
export const quoteSchema = z.object({
  origin: pointSchema,
  destination: pointSchema,
  additionalCharges: z.array(z.uuid()).max(10).default([]),
});
export const tripSchema = z.object({
  quoteId: z.uuid(),
  idempotencyKey: z.uuid(),
  customerName: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .regex(/^\+504[2389]\d{7}$/, "Usa +504 y un teléfono válido de 8 dígitos"),
  paymentMethod: z.enum(["efectivo", "transferencia"]),
  channel: z
    .enum(["aplicacion", "llamada", "whatsapp", "presencial"])
    .default("aplicacion"),
  notes: z.string().max(1000).default(""),
});
export const driverSchema = z.object({
  name: z.string().trim().min(3).max(100),
  phone: z.string().regex(/^\+504[2389]\d{7}$/),
  license: z.string().min(3).max(40),
  license_expire: z.iso.date(),
  vehicle_id: z.uuid().nullable(),
  profile_id: z.string().min(1).nullable().optional(),
  photo_url: z
    .union([z.literal(""), z.url().startsWith("https://")])
    .optional(),
});
export const vehicleSchema = z.object({
  unit: z.string().min(2).max(20),
  plate: z.string().min(4).max(15),
  brand: z.string().min(2).max(40),
  model: z.string().min(1).max(40),
  year: z.coerce.number().int().min(1980).max(2100),
  color: z.string().min(2).max(30),
  capacity: z.coerce.number().int().min(1).max(12),
  documents_expire: z.union([z.literal(""), z.iso.date()]).optional(),
  insurance_expire: z.union([z.literal(""), z.iso.date()]).optional(),
});
export const pricingSchema = z.object({
  base: z.coerce.number().min(0).max(10000),
  per_km: z.coerce.number().min(0).max(1000),
  minimum: z.coerce.number().min(0).max(10000),
  night_surcharge: z.coerce.number().min(0).max(1000),
  night_start: z.coerce.number().int().min(0).max(23),
  night_end: z.coerce.number().int().min(0).max(23),
});
export function money(amount: number | string) {
  return new Intl.NumberFormat("es-HN", {
    style: "currency",
    currency: "HNL",
  }).format(Number(amount));
}
export type Trip = {
  driver_photo: string | null;
  id: string;
  number: number;
  customer_name: string;
  phone: string;
  origin: string;
  destination: string;
  status: Status;
  estimated_amount: string;
  final_amount: string | null;
  payment_method: string;
  channel: string;
  driver_id: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  unit: string | null;
  plate: string | null;
  created_at: string;
  origin_lat: string;
  origin_lng: string;
  destination_lat: string;
  destination_lng: string;
  distance_km: string;
  duration_min: number;
  notes: string;
  rating: number | null;
};
