import { z } from "zod";
import { actor, transaction, AppError } from "@/lib/db";
import { failure } from "@/lib/http";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const a = await actor();
    const id = z.uuid().parse((await params).id);
    return Response.json(
      await transaction(a, async (db) => {
        const {
          rows: [trip],
        } = await db.query("SELECT id FROM trips WHERE id=$1", [id]);
        if (!trip) throw new AppError(404, "Viaje no encontrado.");
        const { rows: history } = await db.query(
          "SELECT previous_status,status,reason,created_at FROM trip_status_history WHERE trip_id=$1 ORDER BY created_at",
          [id],
        );
        const { rows: incidents } = await db.query(
          "SELECT description,created_at FROM incidents WHERE trip_id=$1 ORDER BY created_at DESC",
          [id],
        );
        return { history, incidents };
      }),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return failure(e);
  }
}
