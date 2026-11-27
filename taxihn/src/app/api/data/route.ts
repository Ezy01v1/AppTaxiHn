import { actor, transaction } from "@/lib/db";
import { failure } from "@/lib/http";
import { z } from "zod";
import { statuses } from "@/lib/domain";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const a = await actor();
    const search = new URL(req.url).searchParams;
    const q = z
      .string()
      .max(100)
      .parse(search.get("q") ?? "");
    const driver = z
      .union([z.literal(""), z.uuid()])
      .parse(search.get("driver") ?? "");
    const status = z
      .union([z.literal(""), z.enum(statuses)])
      .parse(search.get("status") ?? "");
    const from = z.iso
        .date()
        .nullable()
        .parse(search.get("from") || null),
      to = z.iso
        .date()
        .nullable()
        .parse(search.get("to") || null);
    const page = Math.max(
      0,
      Math.min(10000, Number(new URL(req.url).searchParams.get("page")) || 0),
    );
    const result = await transaction(a, async (db) => {
      const staff = ["operador", "administrador"].includes(a.role);
      const { rows: trips } = await db.query(
        `SELECT t.*,d.name AS driver_name,d.phone AS driver_phone,d.photo_url AS driver_photo,v.unit,v.plate,r.score AS rating FROM trips t LEFT JOIN drivers d ON d.id=t.driver_id LEFT JOIN vehicles v ON v.id=d.vehicle_id LEFT JOIN ratings r ON r.trip_id=t.id WHERE ($2='' OR concat(t.customer_name,' ',t.origin,' ',t.destination,' ',t.number) ILIKE '%'||$2||'%') AND ($3::uuid IS NULL OR t.driver_id=$3::uuid) AND ($4='' OR t.status=$4) AND ($5::date IS NULL OR (t.created_at AT TIME ZONE 'America/Tegucigalpa')::date>=$5::date) AND ($6::date IS NULL OR (t.created_at AT TIME ZONE 'America/Tegucigalpa')::date<=$6::date) ORDER BY t.created_at DESC LIMIT 50 OFFSET $1`,
        [page * 50, q, driver || null, status, from, to],
      );
      const { rows: drivers } = await db.query(
        staff
          ? "SELECT d.*,v.unit,v.plate,v.status AS vehicle_status FROM drivers d LEFT JOIN vehicles v ON v.id=d.vehicle_id ORDER BY d.name"
          : "SELECT d.*,v.unit,v.plate FROM drivers d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.profile_id=$1",
        staff ? [] : [a.id],
      );
      const { rows: vehicles } = staff
        ? await db.query("SELECT * FROM vehicles ORDER BY unit")
        : { rows: [] };
      const { rows: customers } = staff
        ? await db.query(
            "SELECT id,name,email,phone,role,active,created_at FROM profiles ORDER BY created_at DESC LIMIT 100",
          )
        : { rows: [] };
      const { rows: payments } = await db.query(
        "SELECT p.*,t.number,d.name AS driver_name FROM payments p JOIN trips t ON t.id=p.trip_id LEFT JOIN drivers d ON d.id=t.driver_id ORDER BY p.created_at DESC LIMIT 100",
      );
      const {
        rows: [settings],
      } = await db.query("SELECT * FROM company_settings WHERE id=1");
      const {
        rows: [pricing],
      } = await db.query("SELECT * FROM pricing_rules WHERE id=1");
      const { rows: notifications } = await db.query(
        "SELECT id,message,created_at,read_at FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20",
        [a.id],
      );
      const { rows: locations } = await db.query(
        "SELECT l.driver_id,l.lat,l.lng,l.updated_at FROM driver_locations l WHERE l.updated_at>now()-interval '2 minutes'",
      );
      const { rows: addresses } = await db.query(
        "SELECT * FROM saved_addresses ORDER BY created_at DESC",
      );
      const {
        rows: [stats],
      } = await db.query(
        `SELECT count(*) FILTER(WHERE (created_at AT TIME ZONE 'America/Tegucigalpa')::date=(now() AT TIME ZONE 'America/Tegucigalpa')::date)::int AS today,count(*) FILTER(WHERE status='completado')::int AS completed,count(*) FILTER(WHERE status='cancelado')::int AS cancelled,count(*) FILTER(WHERE status IN ('pendiente','asignado','aceptado','en_camino','en_origen','en_curso'))::int AS pending,coalesce(sum(final_amount) FILTER(WHERE status='completado' AND (created_at AT TIME ZONE 'America/Tegucigalpa')::date=(now() AT TIME ZONE 'America/Tegucigalpa')::date),0) AS revenue_today,coalesce(sum(final_amount) FILTER(WHERE status='completado' AND date_trunc('month',created_at AT TIME ZONE 'America/Tegucigalpa')=date_trunc('month',now() AT TIME ZONE 'America/Tegucigalpa')),0) AS revenue_month FROM trips`,
      );
      const { rows: chart } = await db.query(
        "SELECT to_char(created_at AT TIME ZONE 'America/Tegucigalpa','YYYY-MM-DD') AS day,count(*)::int AS trips,coalesce(sum(final_amount) FILTER(WHERE status='completado'),0)::float AS revenue FROM trips WHERE created_at>now()-interval '7 days' GROUP BY day ORDER BY day",
      );
      const { rows: zones } = await db.query(
        "SELECT * FROM service_zones ORDER BY name",
      );
      const { rows: zoneFares } = await db.query(
        "SELECT f.*,o.name AS origin_name,d.name AS destination_name FROM zone_fares f JOIN service_zones o ON o.id=f.origin_zone JOIN service_zones d ON d.id=f.destination_zone",
      );
      const { rows: charges } = await db.query(
        "SELECT * FROM additional_charges ORDER BY label",
      );
      const {
        rows: [earnings],
      } = await db.query(
        "SELECT coalesce(sum(driver_amount) FILTER(WHERE (created_at AT TIME ZONE 'America/Tegucigalpa')::date=(now() AT TIME ZONE 'America/Tegucigalpa')::date),0) AS day,coalesce(sum(driver_amount) FILTER(WHERE created_at>=now()-interval '7 days'),0) AS week,coalesce(sum(driver_amount) FILTER(WHERE date_trunc('month',created_at AT TIME ZONE 'America/Tegucigalpa')=date_trunc('month',now() AT TIME ZONE 'America/Tegucigalpa')),0) AS month FROM payments",
      );
      const {
        rows: [rating],
      } = await db.query(
        "SELECT round(avg(score),2) AS average,count(*)::int AS count FROM ratings",
      );
      const { rows: statusCounts } = await db.query(
        "SELECT status AS name,count(*)::int AS value FROM trips GROUP BY status",
      );
      const { rows: channelCounts } = await db.query(
        "SELECT channel AS name,count(*)::int AS value FROM trips GROUP BY channel",
      );
      const { rows: methodCounts } = await db.query(
        "SELECT method AS name,count(*)::int AS value FROM payments GROUP BY method",
      );
      const { rows: topDrivers } = await db.query(
        "SELECT d.name,count(*)::int AS value FROM trips t JOIN drivers d ON d.id=t.driver_id WHERE t.status='completado' GROUP BY d.id,d.name ORDER BY value DESC LIMIT 5",
      );
      const { rows: closings } =
        a.role === "administrador"
          ? await db.query(
              "SELECT day,amount,created_at FROM daily_closings ORDER BY day DESC LIMIT 30",
            )
          : { rows: [] };
      const { rows: audit } = staff
        ? await db.query(
            "SELECT action,entity_id,created_at,actor_id FROM audit_logs ORDER BY created_at DESC LIMIT 50",
          )
        : { rows: [] };
      return {
        actor: a,
        trips,
        drivers,
        vehicles,
        customers,
        payments,
        settings,
        pricing,
        notifications,
        locations,
        addresses,
        stats,
        chart,
        page,
        zones,
        zoneFares,
        charges,
        earnings,
        rating,
        statusCounts,
        channelCounts,
        methodCounts,
        topDrivers,
        closings,
        audit,
      };
    });
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return failure(e);
  }
}
