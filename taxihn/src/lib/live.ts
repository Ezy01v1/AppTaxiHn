import { Client } from "pg";
import { EventEmitter } from "node:events";
type LiveEvent = { kind: "trip" | "location"; id: string };
type Hub = {
  events: EventEmitter;
  client: Client | null;
  connecting: Promise<void> | null;
  retry: ReturnType<typeof setTimeout> | null;
};
const globalLive = globalThis as unknown as { taxiLive?: Hub };
const hub = (globalLive.taxiLive ??= {
  events: new EventEmitter(),
  client: null,
  connecting: null,
  retry: null,
});
hub.events.setMaxListeners(0);
async function connect() {
  if (hub.client) return;
  if (hub.connecting) return hub.connecting;
  hub.connecting = (async () => {
    const connection = new URL(
      (process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL)!,
    );
    connection.hostname = connection.hostname.replace("-pooler", "");
    connection.searchParams.set("sslmode", "verify-full");
    const c = new Client({
      connectionString: connection.toString(),
      connectionTimeoutMillis: 15000,
    });
    c.on("notification", (n) => {
      try {
        const e = JSON.parse(n.payload ?? "");
        if (["trip", "location"].includes(e.kind) && typeof e.id === "string")
          hub.events.emit("change", e);
      } catch {
        /* Discard malformed messages. */
      }
    });
    c.on("error", () => {
      hub.client = null;
      void c.end().catch(() => {});
      if (!hub.retry)
        hub.retry = setTimeout(() => {
          hub.retry = null;
          void connect().catch(() => {});
        }, 3000);
    });
    await c.connect();
    await c.query("LISTEN taxihn_events");
    hub.client = c;
  })().finally(() => {
    hub.connecting = null;
  });
  return hub.connecting;
}
export async function subscribe(fn: (e: LiveEvent) => void) {
  await connect();
  hub.events.on("change", fn);
  return () => {
    hub.events.off("change", fn);
  };
}
