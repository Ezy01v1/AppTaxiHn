import { actor, transaction, requireRole } from "@/lib/db";
import { failure } from "@/lib/http";
export function csvCell(v: unknown) {
  let s = String(v ?? "");
  if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export async function GET() {
  try {
    const a = await actor();
    requireRole(a, "administrador", "operador");
    const rows = await transaction(
      a,
      async (db) =>
        (
          await db.query(
            "SELECT number,customer_name,origin,destination,status,payment_method,estimated_amount,final_amount,created_at FROM trips ORDER BY created_at DESC LIMIT 10000",
          )
        ).rows,
    );
    const keys = [
      "number",
      "customer_name",
      "origin",
      "destination",
      "status",
      "payment_method",
      "estimated_amount",
      "final_amount",
      "created_at",
    ];
    const csv =
      "\uFEFF" +
      [
        keys.join(","),
        ...rows.map((r) => keys.map((k) => csvCell(r[k])).join(",")),
      ].join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="taxihn-viajes.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
