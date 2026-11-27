import { pool } from "@/lib/db";
export async function GET() {
  try {
    const {
      rows: [company],
    } = await pool.query(
      "SELECT name,phone,color,logo_url,operating_hours FROM company_settings WHERE id=1",
    );
    return Response.json(company, {
      headers: { "Cache-Control": "public, max-age=60" },
    });
  } catch {
    return Response.json(
      { error: "Configuración no disponible" },
      { status: 503 },
    );
  }
}
