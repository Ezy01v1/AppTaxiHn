import { actor, transaction, rateLimit, AppError } from "@/lib/db";
import { checkOrigin, failure } from "@/lib/http";
import { quoteSchema, fare, type Pricing } from "@/lib/domain";
export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const a = await actor();
    await rateLimit(a);
    const p = quoteSchema.parse(await req.json());
    const url = `${process.env.ROUTING_BASE_URL ?? "https://router.project-osrm.org"}/route/v1/driving/${p.origin.lng},${p.origin.lat};${p.destination.lng},${p.destination.lat}?overview=full&geometries=geojson`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    if (!response.ok)
      throw new AppError(
        503,
        "El proveedor de rutas no está disponible. Intenta nuevamente.",
      );
    const route = (await response.json()).routes?.[0];
    if (!route || route.distance < 50 || route.distance > 100000)
      throw new AppError(400, "Selecciona un trayecto válido de hasta 100 km.");
    return Response.json(
      await transaction(a, async (db) => {
        const { rows: zones } = await db.query(
          "SELECT id,lat,lng,radius_km FROM service_zones WHERE active=true ORDER BY radius_km",
        );
        const within = (pt: { lat: number; lng: number }) =>
          zones.some(
            (z) =>
              Math.hypot(
                (Number(z.lat) - pt.lat) * 111,
                (Number(z.lng) - pt.lng) * 108,
              ) <= Number(z.radius_km),
          );
        if (!within(p.origin) || !within(p.destination))
          throw new AppError(
            400,
            "El trayecto está fuera de la zona de cobertura.",
          );
        const {
          rows: [pricing],
        } = await db.query("SELECT * FROM pricing_rules WHERE id=1");
        const {
          rows: [company],
        } = await db.query(
          "SELECT commission_percent FROM company_settings WHERE id=1",
        );
        const converted = Object.fromEntries(
          Object.entries(pricing)
            .filter(([key]) => key !== "updated_at")
            .map(([key, value]) => [key, Number(value)]),
        ) as Pricing;
        const hour = Number(
          new Intl.DateTimeFormat("en-US", {
            timeZone: "America/Tegucigalpa",
            hour: "numeric",
            hourCycle: "h23",
          }).format(new Date()),
        );
        const km = Math.round(route.distance / 10) / 100,
          minutes = Math.max(1, Math.ceil(route.duration / 60));
        const findZone = (pt: { lat: number; lng: number }) =>
          zones.find(
            (z) =>
              Math.hypot(
                (Number(z.lat) - pt.lat) * 111,
                (Number(z.lng) - pt.lng) * 108,
              ) <= Number(z.radius_km),
          );
        const from = findZone(p.origin),
          to = findZone(p.destination);
        const {
          rows: [fixed],
        } = await db.query(
          "SELECT amount FROM zone_fares WHERE origin_zone=$1 AND destination_zone=$2",
          [from.id, to.id],
        );
        const { rows: charges } = await db.query(
          "SELECT id,label,amount FROM additional_charges WHERE active AND id=ANY($1::uuid[])",
          [p.additionalCharges],
        );
        if (charges.length !== new Set(p.additionalCharges).size)
          throw new AppError(
            400,
            "Hay un cargo adicional que no está autorizado.",
          );
        const surcharge =
          fare(km, converted, hour) -
          fare(km, { ...converted, night_surcharge: 0 }, hour);
        const amount =
          (Math.round(
            (fixed
              ? Number(fixed.amount) + surcharge
              : fare(km, converted, hour)) * 100,
          ) +
            charges.reduce(
              (s, c) => s + Math.round(Number(c.amount) * 100),
              0,
            )) /
          100;
        const {
          rows: [quote],
        } = await db.query(
          "INSERT INTO quotes(user_id,origin,destination,origin_lat,origin_lng,destination_lat,destination_lng,distance_km,duration_min,amount,pricing_snapshot,geometry) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id,amount,distance_km,duration_min,geometry,expires_at",
          [
            a.id,
            p.origin.label,
            p.destination.label,
            p.origin.lat,
            p.origin.lng,
            p.destination.lat,
            p.destination.lng,
            km,
            minutes,
            amount,
            JSON.stringify({
              ...converted,
              hour,
              commission_percent: Number(company.commission_percent),
              fixed_fare: fixed?.amount ?? null,
              charges,
            }),
            JSON.stringify(route.geometry),
          ],
        );
        return quote;
      }),
    );
  } catch (e) {
    return failure(e);
  }
}
