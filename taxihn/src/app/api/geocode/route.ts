import { z } from "zod";
import { actor, pool, rateLimit, AppError } from "@/lib/db";
import { failure } from "@/lib/http";
export async function GET(req: Request) {
  try {
    const a = await actor();
    await rateLimit(a);
    const query = z
      .string()
      .trim()
      .min(3)
      .max(150)
      .parse(new URL(req.url).searchParams.get("q"));
    const { rows } = await pool.query(
      "INSERT INTO rate_limits(key) VALUES('nominatim-global') ON CONFLICT(key) DO UPDATE SET window_start=now() WHERE rate_limits.window_start<now()-interval '1 second' RETURNING key",
    );
    if (!rows.length)
      throw new AppError(
        429,
        "Espera un segundo antes de realizar otra búsqueda.",
      );
    if (!process.env.GEOCODING_BASE_URL)
      throw new AppError(
        503,
        "La búsqueda por nombre aún no está configurada. Selecciona el lugar en el mapa y escribe su referencia.",
      );
    const url = new URL(process.env.GEOCODING_BASE_URL);
    url.search = new URLSearchParams({
      q: query,
      format: "jsonv2",
      countrycodes: "hn",
      limit: "5",
      "accept-language": "es",
    }).toString();
    const r = await fetch(url, {
      headers: {
        "User-Agent": "TaxiHN-MVP/0.1 (development address search)",
        Referer: process.env.APP_ORIGIN ?? "http://localhost:3000",
      },
      signal: AbortSignal.timeout(10000),
      next: { revalidate: 86400 },
    });
    if (!r.ok)
      throw new AppError(
        503,
        "La búsqueda de direcciones no está disponible. Marca el lugar en el mapa.",
      );
    const result = await r.json();
    return Response.json(
      result.map((p: { lat: string; lon: string; display_name: string }) => ({
        lat: Number(p.lat),
        lng: Number(p.lon),
        label: p.display_name,
      })),
      { headers: { "Cache-Control": "private, max-age=3600" } },
    );
  } catch (e) {
    return failure(e);
  }
}
