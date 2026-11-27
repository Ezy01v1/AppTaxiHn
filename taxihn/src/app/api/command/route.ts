import { z } from "zod";
import {
  actor,
  transaction,
  requireRole,
  rateLimit,
  AppError,
  audit,
} from "@/lib/db";
import { checkOrigin, failure } from "@/lib/http";
import {
  tripSchema,
  driverSchema,
  vehicleSchema,
  pricingSchema,
  roles,
  statuses,
} from "@/lib/domain";
import { assign, transition } from "@/lib/trips";
const uuid = z.uuid();
export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const a = await actor();
    await rateLimit(a);
    const body = z
      .object({ action: z.string(), data: z.unknown() })
      .parse(await req.json());
    const result = await transaction(a, async (db) => {
      switch (body.action) {
        case "trip.create": {
          const d = tripSchema.parse(body.data);
          if (a.role === "conductor")
            throw new AppError(403, "Usa el módulo de conductor.");
          const {
            rows: [existing],
          } = await db.query("SELECT id FROM trips WHERE idempotency_key=$1", [
            d.idempotencyKey,
          ]);
          if (existing) return existing;
          const {
            rows: [q],
          } = await db.query(
            "SELECT * FROM quotes WHERE id=$1 AND user_id=$2 AND expires_at>now() FOR UPDATE",
            [d.quoteId, a.id],
          );
          if (!q)
            throw new AppError(
              409,
              "La cotización venció. Calcula la ruta nuevamente.",
            );
          const staff = ["operador", "administrador"].includes(a.role);
          const {
            rows: [trip],
          } = await db.query(
            "INSERT INTO trips(customer_id,customer_name,phone,quote_id,origin,destination,origin_lat,origin_lng,destination_lat,destination_lng,distance_km,duration_min,estimated_amount,pricing_snapshot,payment_method,channel,notes,idempotency_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING id",
            [
              staff ? null : a.id,
              d.customerName,
              d.phone,
              q.id,
              q.origin,
              q.destination,
              q.origin_lat,
              q.origin_lng,
              q.destination_lat,
              q.destination_lng,
              q.distance_km,
              q.duration_min,
              q.amount,
              q.pricing_snapshot,
              d.paymentMethod,
              staff ? d.channel : "aplicacion",
              d.notes,
              d.idempotencyKey,
            ],
          );
          await db.query(
            "INSERT INTO trip_status_history(trip_id,status,actor_id) VALUES($1,'pendiente',$2)",
            [trip.id, a.id],
          );
          await audit(db, a, "viaje.crear", trip.id);
          return trip;
        }
        case "trip.assign": {
          requireRole(a, "administrador", "operador");
          const d = z.object({ id: uuid, driverId: uuid }).parse(body.data);
          return assign(db, a, d.id, d.driverId);
        }
        case "trip.autoassign": {
          requireRole(a, "administrador", "operador");
          const { id } = z.object({ id: uuid }).parse(body.data);
          const {
            rows: [t],
          } = await db.query(
            "SELECT origin_lat,origin_lng FROM trips WHERE id=$1",
            [id],
          );
          if (!t) throw new AppError(404, "Viaje no encontrado.");
          const {
            rows: [d],
          } = await db.query(
            "SELECT d.id FROM drivers d JOIN vehicles v ON v.id=d.vehicle_id JOIN driver_locations l ON l.driver_id=d.id WHERE d.active AND d.availability='conectado' AND v.status='disponible' AND d.license_expire>=(now() AT TIME ZONE 'America/Tegucigalpa')::date AND (v.documents_expire IS NULL OR v.documents_expire>=(now() AT TIME ZONE 'America/Tegucigalpa')::date) AND (v.insurance_expire IS NULL OR v.insurance_expire>=(now() AT TIME ZONE 'America/Tegucigalpa')::date) AND EXISTS(SELECT 1 FROM service_zones z WHERE z.active AND power((l.lat-z.lat)*111,2)+power((l.lng-z.lng)*108,2)<=power(z.radius_km,2)) AND l.updated_at>now()-interval '2 minutes' AND NOT EXISTS(SELECT 1 FROM trips t WHERE t.driver_id=d.id AND t.status IN ('asignado','aceptado','en_camino','en_origen','en_curso')) ORDER BY power(l.lat-$1,2)+power(l.lng-$2,2) LIMIT 1",
            [t.origin_lat, t.origin_lng],
          );
          if (!d)
            throw new AppError(
              409,
              "No hay conductores elegibles con ubicación reciente. Usa la asignación manual.",
            );
          return assign(db, a, id, d.id);
        }
        case "trip.status": {
          const d = z
            .object({
              id: uuid,
              status: z.enum(statuses),
              reason: z.string().max(500).default(""),
              amount: z.number().min(0).max(100000).optional(),
            })
            .parse(body.data);
          return transition(db, a, d.id, d.status, d.reason, d.amount);
        }
        case "driver.save": {
          requireRole(a, "administrador");
          const d = driverSchema
            .extend({ id: uuid.optional() })
            .parse(body.data);
          if (d.id) {
            const {
              rows: [current],
            } = await db.query(
              "SELECT availability FROM drivers WHERE id=$1 FOR UPDATE",
              [d.id],
            );
            if (current?.availability === "ocupado")
              throw new AppError(
                409,
                "Espera a que finalice el servicio antes de editar el conductor.",
              );
          }
          if (d.license_expire < new Date().toISOString().slice(0, 10))
            throw new AppError(400, "La licencia está vencida.");
          if (d.profile_id) {
            const {
              rows: [p],
            } = await db.query(
              "SELECT id FROM profiles WHERE id=$1 AND role='conductor' AND active",
              [d.profile_id],
            );
            if (!p)
              throw new AppError(
                400,
                "Selecciona una cuenta activa con rol conductor.",
              );
          }
          const {
            rows: [r],
          } = d.id
            ? await db.query(
                "UPDATE drivers SET name=$2,phone=$3,license=$4,license_expire=$5,vehicle_id=$6,profile_id=$7 WHERE id=$1 RETURNING id",
                [
                  d.id,
                  d.name,
                  d.phone,
                  d.license,
                  d.license_expire,
                  d.vehicle_id,
                  d.profile_id ?? null,
                ],
              )
            : await db.query(
                "INSERT INTO drivers(name,phone,license,license_expire,vehicle_id,profile_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
                [
                  d.name,
                  d.phone,
                  d.license,
                  d.license_expire,
                  d.vehicle_id,
                  d.profile_id ?? null,
                ],
              );
          if (!r) throw new AppError(404, "Conductor no encontrado.");
          if (d.photo_url !== undefined)
            await db.query("UPDATE drivers SET photo_url=$2 WHERE id=$1", [
              r.id,
              d.photo_url || null,
            ]);
          await audit(db, a, "conductor.guardar", r.id);
          return r;
        }
        case "driver.toggle": {
          requireRole(a, "administrador");
          const d = z
            .object({ id: uuid, active: z.boolean() })
            .parse(body.data);
          const {
            rows: [r],
          } = await db.query(
            "UPDATE drivers SET active=$2,availability=CASE WHEN $2 THEN availability ELSE 'desconectado' END WHERE id=$1 AND NOT EXISTS(SELECT 1 FROM trips WHERE driver_id=$1 AND status IN ('asignado','aceptado','en_camino','en_origen','en_curso')) RETURNING id",
            [d.id, d.active],
          );
          if (!r)
            throw new AppError(
              409,
              "No se puede cambiar un conductor con servicio activo.",
            );
          await audit(db, a, "conductor.activar", d.id);
          return r;
        }
        case "driver.availability": {
          requireRole(a, "conductor");
          const d = z
            .object({ availability: z.enum(["conectado", "desconectado"]) })
            .parse(body.data);
          const {
            rows: [r],
          } = await db.query(
            "UPDATE drivers SET availability=$2 WHERE profile_id=$1 AND active AND availability<>'ocupado' RETURNING id",
            [a.id, d.availability],
          );
          if (!r)
            throw new AppError(
              409,
              "Tienes un servicio activo o no tienes perfil de conductor.",
            );
          if (d.availability === "desconectado")
            await db.query("DELETE FROM driver_locations WHERE driver_id=$1", [
              r.id,
            ]);
          return r;
        }
        case "driver.location.clear": {
          requireRole(a, "conductor");
          await db.query(
            "DELETE FROM driver_locations WHERE driver_id IN(SELECT id FROM drivers WHERE profile_id=$1)",
            [a.id],
          );
          return { ok: true };
        }
        case "driver.location": {
          requireRole(a, "conductor");
          const d = z
            .object({
              lat: z.number().min(-90).max(90),
              lng: z.number().min(-180).max(180),
            })
            .parse(body.data);
          const {
            rows: [r],
          } = await db.query(
            "SELECT id FROM drivers WHERE profile_id=$1 AND active AND availability IN ('conectado','ocupado')",
            [a.id],
          );
          if (!r)
            throw new AppError(403, "Conéctate antes de compartir ubicación.");
          await db.query(
            "INSERT INTO driver_locations(driver_id,lat,lng) VALUES($1,$2,$3) ON CONFLICT(driver_id) DO UPDATE SET lat=$2,lng=$3,updated_at=now()",
            [r.id, d.lat, d.lng],
          );
          return { ok: true };
        }
        case "vehicle.save": {
          requireRole(a, "administrador");
          const d = vehicleSchema
            .extend({ id: uuid.optional() })
            .parse(body.data);
          const {
            rows: [r],
          } = d.id
            ? await db.query(
                "UPDATE vehicles SET unit=$2,plate=$3,brand=$4,model=$5,year=$6,color=$7,capacity=$8 WHERE id=$1 RETURNING id",
                [
                  d.id,
                  d.unit,
                  d.plate,
                  d.brand,
                  d.model,
                  d.year,
                  d.color,
                  d.capacity,
                ],
              )
            : await db.query(
                "INSERT INTO vehicles(unit,plate,brand,model,year,color,capacity) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
                [
                  d.unit,
                  d.plate,
                  d.brand,
                  d.model,
                  d.year,
                  d.color,
                  d.capacity,
                ],
              );
          if (!r) throw new AppError(404, "Vehículo no encontrado.");
          if (
            d.documents_expire !== undefined ||
            d.insurance_expire !== undefined
          )
            await db.query(
              "UPDATE vehicles SET documents_expire=$2,insurance_expire=$3 WHERE id=$1",
              [r.id, d.documents_expire || null, d.insurance_expire || null],
            );
          await audit(db, a, "vehiculo.guardar", r.id);
          return r;
        }
        case "vehicle.status": {
          requireRole(a, "administrador");
          const d = z
            .object({
              id: uuid,
              status: z.enum(["disponible", "mantenimiento", "inactivo"]),
            })
            .parse(body.data);
          const { rowCount } = await db.query(
            "UPDATE vehicles SET status=$2 WHERE id=$1 AND NOT EXISTS(SELECT 1 FROM trips t JOIN drivers d ON d.id=t.driver_id WHERE d.vehicle_id=$1 AND t.status IN ('asignado','aceptado','en_camino','en_origen','en_curso'))",
            [d.id, d.status],
          );
          if (!rowCount)
            throw new AppError(
              409,
              "Vehículo con viaje activo o no encontrado.",
            );
          await audit(db, a, "vehiculo.estado", d.id);
          return { ok: true };
        }
        case "pricing.save": {
          requireRole(a, "administrador");
          const d = pricingSchema.parse(body.data);
          await db.query(
            "UPDATE pricing_rules SET base=$1,per_km=$2,minimum=$3,night_surcharge=$4,night_start=$5,night_end=$6,updated_at=now() WHERE id=1",
            [
              d.base,
              d.per_km,
              d.minimum,
              d.night_surcharge,
              d.night_start,
              d.night_end,
            ],
          );
          await audit(db, a, "tarifa.guardar", "1");
          return { ok: true };
        }
        case "profile.save": {
          const d = z
            .object({
              name: z.string().min(2).max(100),
              phone: z.string().regex(/^\+504[2389]\d{7}$/),
            })
            .parse(body.data);
          await db.query("UPDATE profiles SET name=$2,phone=$3 WHERE id=$1", [
            a.id,
            d.name,
            d.phone,
          ]);
          return { ok: true };
        }
        case "customer.update": {
          requireRole(a, "administrador");
          const d = z
            .object({
              id: z.string(),
              active: z.boolean(),
              role: z.enum(roles),
            })
            .parse(body.data);
          if (d.id === a.id)
            throw new AppError(400, "No puedes modificar tu propio acceso.");
          await db.query("SELECT manage_account($1,$2,$3)", [
            d.id,
            d.active,
            d.role,
          ]);
          await audit(db, a, "cuenta.actualizar", d.id);
          return { ok: true };
        }
        case "payment.verify": {
          requireRole(a, "administrador");
          const d = z.object({ id: uuid }).parse(body.data);
          await db.query(
            "UPDATE payments SET verified=true,verified_by=$2 WHERE id=$1",
            [d.id, a.id],
          );
          await audit(db, a, "pago.verificar", d.id);
          return { ok: true };
        }
        case "rating.save": {
          requireRole(a, "cliente");
          const d = z
            .object({
              id: uuid,
              score: z.number().int().min(1).max(5),
              comment: z.string().max(500).default(""),
            })
            .parse(body.data);
          const {
            rows: [t],
          } = await db.query(
            "SELECT id FROM trips WHERE id=$1 AND customer_id=$2 AND status='completado'",
            [d.id, a.id],
          );
          if (!t)
            throw new AppError(
              403,
              "Solo puedes calificar tus viajes completados.",
            );
          await db.query(
            "INSERT INTO ratings(trip_id,customer_id,score,comment) VALUES($1,$2,$3,$4)",
            [d.id, a.id, d.score, d.comment],
          );
          return { ok: true };
        }
        case "incident.create": {
          const d = z
            .object({
              id: uuid,
              description: z.string().trim().min(10).max(1000),
            })
            .parse(body.data);
          const {
            rows: [t],
          } = await db.query("SELECT id FROM trips WHERE id=$1", [d.id]);
          if (!t) throw new AppError(404, "Viaje no encontrado.");
          await db.query(
            "INSERT INTO incidents(trip_id,actor_id,description) VALUES($1,$2,$3)",
            [d.id, a.id, d.description],
          );
          return { ok: true };
        }
        case "address.save": {
          const d = z
            .object({
              label: z.string().min(2).max(50),
              address: z.string().min(3).max(250),
              lat: z.number().min(13).max(17),
              lng: z.number().min(-90).max(-83),
            })
            .parse(body.data);
          await db.query(
            "INSERT INTO saved_addresses(profile_id,label,address,lat,lng) VALUES($1,$2,$3,$4,$5)",
            [a.id, d.label, d.address, d.lat, d.lng],
          );
          return { ok: true };
        }
        case "address.delete": {
          const d = z.object({ id: uuid }).parse(body.data);
          await db.query(
            "DELETE FROM saved_addresses WHERE id=$1 AND profile_id=$2",
            [d.id, a.id],
          );
          return { ok: true };
        }
        case "notifications.read": {
          await db.query(
            "UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL",
            [a.id],
          );
          return { ok: true };
        }
        case "settings.save": {
          requireRole(a, "administrador");
          const d = z
            .object({
              name: z.string().min(2).max(60),
              phone: z.string().regex(/^\+504[2389]\d{7}$/),
              color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
              commission_percent: z.coerce.number().min(0).max(100),
              cancellation_minutes: z.coerce.number().int().min(0).max(120),
            })
            .parse(body.data);
          await db.query(
            "UPDATE company_settings SET name=$1,phone=$2,color=$3,commission_percent=$4,cancellation_minutes=$5,updated_at=now() WHERE id=1",
            [
              d.name,
              d.phone,
              d.color,
              d.commission_percent,
              d.cancellation_minutes,
            ],
          );
          await audit(db, a, "configuracion.guardar", "1");
          return { ok: true };
        }
        case "closing.create": {
          requireRole(a, "administrador");
          const d = z.object({ day: z.iso.date() }).parse(body.data);
          const today = new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/Tegucigalpa",
          }).format(new Date());
          if (d.day >= today)
            throw new AppError(
              400,
              "Solo puedes cerrar días anteriores al actual.",
            );
          const {
            rows: [open],
          } = await db.query(
            "SELECT count(*)::int AS count FROM trips WHERE (created_at AT TIME ZONE 'America/Tegucigalpa')::date=$1 AND status NOT IN ('completado','cancelado','expirado')",
            [d.day],
          );
          if (open.count)
            throw new AppError(
              409,
              "Hay viajes pendientes de finalizar en ese día.",
            );
          const {
            rows: [unverified],
          } = await db.query(
            "SELECT count(*)::int AS count FROM payments WHERE NOT verified AND (created_at AT TIME ZONE 'America/Tegucigalpa')::date=$1",
            [d.day],
          );
          if (unverified.count)
            throw new AppError(
              409,
              "Verifica las transferencias pendientes antes de cerrar el día.",
            );
          await db.query(
            "INSERT INTO daily_closings(day,amount,actor_id) SELECT $1,coalesce(sum(amount),0),$2 FROM payments WHERE verified AND (created_at AT TIME ZONE 'America/Tegucigalpa')::date=$1",
            [d.day, a.id],
          );
          await audit(db, a, "cierre.crear", d.day);
          return { ok: true };
        }
        case "zone.save": {
          requireRole(a, "administrador");
          const d = z
            .object({
              id: uuid.optional(),
              name: z.string().min(3).max(100),
              lat: z.coerce.number().min(13).max(17),
              lng: z.coerce.number().min(-90).max(-83),
              radius_km: z.coerce.number().min(0.1).max(100),
              active: z.boolean().default(true),
            })
            .parse(body.data);
          const {
            rows: [r],
          } = d.id
            ? await db.query(
                "UPDATE service_zones SET name=$2,lat=$3,lng=$4,radius_km=$5,active=$6 WHERE id=$1 RETURNING id",
                [d.id, d.name, d.lat, d.lng, d.radius_km, d.active],
              )
            : await db.query(
                "INSERT INTO service_zones(name,lat,lng,radius_km,active) VALUES($1,$2,$3,$4,$5) RETURNING id",
                [d.name, d.lat, d.lng, d.radius_km, d.active],
              );
          await audit(db, a, "zona.guardar", r.id);
          return r;
        }
        case "zonefare.save": {
          requireRole(a, "administrador");
          const d = z
            .object({
              origin_zone: uuid,
              destination_zone: uuid,
              amount: z.coerce.number().min(0).max(100000),
            })
            .parse(body.data);
          await db.query(
            "INSERT INTO zone_fares(origin_zone,destination_zone,amount) VALUES($1,$2,$3) ON CONFLICT(origin_zone,destination_zone) DO UPDATE SET amount=$3",
            [d.origin_zone, d.destination_zone, d.amount],
          );
          await audit(db, a, "tarifa.zona", d.origin_zone);
          return { ok: true };
        }
        case "zonefare.delete": {
          requireRole(a, "administrador");
          const d = z.object({ id: uuid }).parse(body.data);
          await db.query("DELETE FROM zone_fares WHERE id=$1", [d.id]);
          await audit(db, a, "tarifa.zona.eliminar", d.id);
          return { ok: true };
        }
        case "charge.save": {
          requireRole(a, "administrador");
          const d = z
            .object({
              label: z.string().min(3).max(100),
              amount: z.coerce.number().min(0).max(10000),
            })
            .parse(body.data);
          await db.query(
            "INSERT INTO additional_charges(label,amount) VALUES($1,$2) ON CONFLICT(label) DO UPDATE SET amount=$2,active=true",
            [d.label, d.amount],
          );
          await audit(db, a, "cargo.guardar", d.label);
          return { ok: true };
        }
        case "charge.toggle": {
          requireRole(a, "administrador");
          const d = z
            .object({ id: uuid, active: z.boolean() })
            .parse(body.data);
          await db.query(
            "UPDATE additional_charges SET active=$2 WHERE id=$1",
            [d.id, d.active],
          );
          await audit(db, a, "cargo.activar", d.id);
          return { ok: true };
        }
        case "settings.brand": {
          requireRole(a, "administrador");
          const d = z
            .object({
              logo_url: z.union([
                z.literal(""),
                z.url().startsWith("https://"),
              ]),
              operating_hours: z.string().min(3).max(250),
            })
            .parse(body.data);
          await db.query(
            "UPDATE company_settings SET logo_url=$1,operating_hours=$2 WHERE id=1",
            [d.logo_url || null, d.operating_hours],
          );
          await audit(db, a, "marca.guardar", "1");
          return { ok: true };
        }
        case "vehicle.documents": {
          requireRole(a, "administrador");
          const d = z
            .object({
              id: uuid,
              documents_expire: z.iso.date().nullable(),
              insurance_expire: z.iso.date().nullable(),
            })
            .parse(body.data);
          await db.query(
            "UPDATE vehicles SET documents_expire=$2,insurance_expire=$3 WHERE id=$1",
            [d.id, d.documents_expire, d.insurance_expire],
          );
          await audit(db, a, "vehiculo.documentos", d.id);
          return { ok: true };
        }
        default:
          throw new AppError(400, "Operación desconocida.");
      }
    });
    return Response.json(result);
  } catch (e) {
    return failure(e);
  }
}
