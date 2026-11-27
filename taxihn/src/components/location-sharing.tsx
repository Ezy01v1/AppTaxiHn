"use client";
import { useState, useEffect } from "react";
import { LocateFixed } from "lucide-react";
import { Button } from "./ui/button";
export function LocationSharing({ enabled }: { enabled: boolean }) {
  const [sharing, setSharing] = useState(false),
    [status, setStatus] = useState("");
  useEffect(() => {
    if (!sharing || !enabled) return;
    let watch: number | undefined,
      lastSent = 0;
    function stop() {
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      watch = undefined;
    }
    function start() {
      stop();
      if (document.visibilityState !== "visible" || !navigator.geolocation)
        return;
      watch = navigator.geolocation.watchPosition(
        async (p) => {
          if (Date.now() - lastSent < 15000) return;
          lastSent = Date.now();
          try {
            const r = await fetch("/api/command", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "driver.location",
                data: { lat: p.coords.latitude, lng: p.coords.longitude },
              }),
            });
            const d = await r.json();
            setStatus(
              r.ok
                ? "Posición actualizada a las " +
                    new Date().toLocaleTimeString("es-HN", {
                      timeZone: "America/Tegucigalpa",
                    })
                : d.error,
            );
          } catch {
            setStatus("No se pudo compartir la ubicación. Revisa tu conexión.");
          }
        },
        () =>
          setStatus(
            "No pudimos obtener ubicación. Revisa los permisos del navegador.",
          ),
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
      );
    }
    const timer = setTimeout(start, 0);
    document.addEventListener("visibilitychange", start);
    return () => {
      clearTimeout(timer);
      stop();
      document.removeEventListener("visibilitychange", start);
    };
  }, [sharing, enabled]);
  return (
    <section className="card mb-6">
      <div className="between">
        <div>
          <h3>Ubicación durante tu jornada</h3>
          <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
            Comparte tu posición con despacho y con el cliente de tu servicio
            activo.
          </p>
        </div>
        <Button
          variant={sharing && enabled ? "default" : "outline"}
          disabled={!enabled}
          onClick={async () => {
            if (!navigator.geolocation) {
              setStatus("Tu navegador no admite ubicación.");
              return;
            }
            if (sharing) {
              setSharing(false);
              try {
                const r = await fetch("/api/command", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "driver.location.clear",
                    data: {},
                  }),
                });
                if (!r.ok) {
                  setStatus(
                    "Se detuvo el envío. La última posición dejará de mostrarse en menos de 2 minutos.",
                  );
                  return;
                }
              } catch {
                setStatus(
                  "Se detuvo el envío. La última posición dejará de mostrarse en menos de 2 minutos.",
                );
                return;
              }
            } else setSharing(true);
            setStatus("");
          }}
        >
          <LocateFixed size={17} />
          {sharing && enabled ? "Dejar de compartir" : "Compartir ubicación"}
        </Button>
      </div>
      <p
        role="status"
        className="muted"
        style={{ fontSize: 12, marginTop: 12 }}
      >
        {status ||
          (sharing && enabled
            ? "Solicitando ubicación con tu permiso…"
            : "Solo se activa con tu permiso mientras esta pantalla está visible. Se pausa al ocultar la aplicación.")}
      </p>
      <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
        La posición visible vence en 2 minutos. No se ofrece rastreo continuo en
        segundo plano.
      </p>
    </section>
  );
}
