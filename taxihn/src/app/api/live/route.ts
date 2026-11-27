import { actor, transaction, pool } from "@/lib/db";
import { failure } from "@/lib/http";
import { subscribe } from "@/lib/live";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(req: Request) {
  try {
    const a = await actor();
    let stop = () => {};
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        let closed = false,
          unsubscribe = () => {};
        const send = (text: string) => {
          if (!closed) controller.enqueue(encoder.encode(text));
        };
        const heartbeat = setInterval(async () => {
          try {
            const {
              rows: [p],
            } = await pool.query(
              "SELECT active,role FROM profiles WHERE id=$1",
              [a.id],
            );
            if (!p?.active || p.role !== a.role) {
              stop();
              return;
            }
            send(": heartbeat\n\n");
          } catch {
            stop();
          }
        }, 20000);
        const lifetime = setTimeout(() => stop(), 55000);
        stop = () => {
          if (closed) return;
          closed = true;
          clearInterval(heartbeat);
          clearTimeout(lifetime);
          unsubscribe();
          try {
            controller.close();
          } catch {
            /* Client disconnected. */
          }
        };
        req.signal.addEventListener("abort", stop, { once: true });
        try {
          unsubscribe = await subscribe(async (e) => {
            if (closed) return;
            try {
              const visible = await transaction(a, async (db) => {
                const { rowCount } = await db.query(
                  e.kind === "trip"
                    ? "SELECT id FROM trips WHERE id=$1"
                    : "SELECT driver_id FROM driver_locations WHERE driver_id=$1",
                  [e.id],
                );
                return !!rowCount;
              });
              if (visible) send('data: {"refresh":true}\n\n');
            } catch {
              /* The recovery poll will refresh after reconnect. */
            }
          });
          if (closed) unsubscribe();
          else send("retry: 3000\nevent: ready\ndata: {}\n\n");
        } catch {
          stop();
        }
      },
      cancel() {
        stop();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
