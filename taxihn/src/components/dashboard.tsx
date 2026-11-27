"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  CarFront,
  LayoutDashboard,
  Route,
  Users,
  Wallet,
  Settings as SettingsIcon,
  LogOut,
  Bell,
  Plus,
  MapPin,
  Clock,
  RefreshCw,
  CalendarDays,
  CheckCheck,
  UserRound,
  Radio,
} from "lucide-react";
import { Button } from "./ui/button";
import { authClient } from "@/lib/auth-client";
import { money, statusLabels } from "@/lib/domain";
import type { Data, Command } from "@/lib/client-types";
import { LocationSharing } from "./location-sharing";
import { HistoryFilters } from "./history-filters";
import { TripList } from "./trip-list";
import { TripRequest } from "./trip-request";
import { Management } from "./management";
import { Reports } from "./reports";
import { Settings, Finance } from "./settings";
const RevenueChart = dynamic(
  () => import("./charts").then((m) => m.RevenueChart),
  { ssr: false },
);
const DistributionChart = dynamic(
  () => import("./charts").then((m) => m.DistributionChart),
  { ssr: false },
);
const TaxiMap = dynamic(() => import("./map"), { ssr: false });
export function Dashboard({ section }: { section: string }) {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [notificationOpen, setNotificationOpen] = useState(false),
    [page, setPage] = useState(0),
    [filters, setFilters] = useState("");
  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/data?page=${page}&${filters}`, {
        cache: "no-store",
      });
      if (r.status === 401) {
        router.replace("/auth/sign-in");
        return;
      }
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setData(d);
      setError("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Sin conexión. Los cambios no se han guardado.",
      );
    }
  }, [page, router, filters]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 15000);
    window.addEventListener("online", load);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("online", load);
    };
  }, [load]);
  useEffect(() => {
    const source = new EventSource("/api/live");
    let debounce: ReturnType<typeof setTimeout>;
    source.onmessage = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => void load(), 250);
    };
    return () => {
      source.close();
      clearTimeout(debounce);
    };
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  const command: Command = async (action, payload) => {
    try {
      const r = await fetch("/api/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, data: payload }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setToast("Cambios guardados correctamente.");
      await load();
      return true;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se pudo guardar. Revisa tu conexión.",
      );
      return false;
    }
  };
  if (!data)
    return (
      <div className="workspace" style={{ maxWidth: 1000, paddingTop: 80 }}>
        <div className="logo">
          <span className="logo-icon">
            <CarFront />
          </span>
          TaxiHN
        </div>
        {error ? (
          <div className="error mt-8" role="alert">
            {error}
            <Button variant="outline" className="ml-4" onClick={load}>
              Reintentar
            </Button>
          </div>
        ) : (
          <>
            <div className="skeleton mt-10" />
            <div className="skeleton mt-5" style={{ height: 400 }} />
          </>
        )}
      </div>
    );
  const role = data.actor.role,
    staff = role === "administrador" || role === "operador",
    admin = role === "administrador",
    driver = role === "conductor";
  const navigation = staff
    ? [
        { id: "inicio", label: "Resumen", icon: LayoutDashboard },
        { id: "despacho", label: "Despacho en vivo", icon: Radio },
        { id: "viajes", label: "Viajes", icon: Route },
        { id: "reportes", label: "Reportes", icon: LayoutDashboard },
        { id: "conductores", label: "Conductores", icon: Users },
        { id: "vehiculos", label: "Vehículos", icon: CarFront },
        { id: "clientes", label: "Clientes", icon: UserRound },
        ...(admin
          ? [
              { id: "finanzas", label: "Finanzas", icon: Wallet },
              {
                id: "configuracion",
                label: "Configuración",
                icon: SettingsIcon,
              },
            ]
          : []),
        { id: "perfil", label: "Mi perfil", icon: UserRound },
      ]
    : [
        {
          id: "inicio",
          label: driver ? "Mi jornada" : "Pedir taxi",
          icon: driver ? CarFront : MapPin,
        },
        { id: "viajes", label: "Mis viajes", icon: Route },
        ...(driver
          ? [{ id: "finanzas", label: "Ingresos", icon: Wallet }]
          : []),
        { id: "perfil", label: "Mi perfil", icon: UserRound },
      ];
  const activeNav = navigation.find((n) => n.id === section);
  const newRequest = section === "solicitar" && !driver;
  const navItems = navigation.map((n) => (
    <Link
      key={n.id}
      className={`navitem ${section === n.id ? "active" : ""}`}
      href={n.id === "inicio" ? "/panel" : `/panel/${n.id}`}
    >
      <n.icon />
      {n.label}
    </Link>
  ));
  const activeTrips = data.trips.filter(
    (t) => !["completado", "cancelado", "expirado"].includes(t.status),
  );
  const distribution = data.statusCounts.map((x) => ({
    ...x,
    name: statusLabels[x.name as keyof typeof statusLabels],
  }));
  return (
    <div
      className="shell"
      style={{ "--brand": data.settings.color } as React.CSSProperties}
    >
      <aside className="sidebar">
        <Link href="/panel" className="logo">
          <span
            className="logo-icon"
            style={
              data.settings.logo_url
                ? {
                    backgroundImage: `url("${data.settings.logo_url}")`,
                    backgroundSize: "contain",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "center",
                  }
                : undefined
            }
          >
            {!data.settings.logo_url && <CarFront size={25} />}
          </span>
          {data.settings.name}
        </Link>
        <span
          className="eyebrow"
          style={{ margin: "14px 0 0 50px", fontSize: 10 }}
        >
          {staff ? "CENTRO DE OPERACIONES" : "MOVILIDAD EN HONDURAS"}
        </span>
        <nav>{navItems}</nav>
        <div className="sidebar-foot">
          <div className="notice" style={{ fontSize: 12, padding: 12 }}>
            Entorno de pruebas
            <br />
            <b>Flota y tarifas ficticias</b>
          </div>
          <Button
            className="w-full mt-4 justify-start"
            variant="ghost"
            onClick={async () => {
              await authClient.signOut();
              router.push("/auth/sign-in");
            }}
          >
            <LogOut size={17} />
            Cerrar sesión
          </Button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="row">
            <span className="muted desktop-label" style={{ fontSize: 14 }}>
              Espacio de trabajo
            </span>
            <span className="desktop-label muted">/</span>
            <b style={{ fontSize: 14 }}>
              {activeNav?.label ?? (newRequest ? "Nuevo servicio" : "TaxiHN")}
            </b>
          </div>
          <div className="row">
            <span className="badge desktop-label">
              <MapPin size={12} style={{ marginRight: 5 }} />
              Tegucigalpa
            </span>
            <Button
              variant="ghost"
              aria-label="Notificaciones"
              onClick={() => {
                setNotificationOpen(!notificationOpen);
                if (!notificationOpen) void command("notifications.read", {});
              }}
            >
              <Bell size={19} />
              {data.notifications.some((n) => !n.read_at) && (
                <span className="h-2 w-2 rounded-full bg-yellow-500" />
              )}
            </Button>
            <div
              className="row"
              style={{ borderLeft: "1px solid var(--line)", paddingLeft: 16 }}
            >
              <div className="avatar">
                {data.actor.name
                  .split(" ")
                  .map((s) => s[0])
                  .slice(0, 2)
                  .join("")}
              </div>
              <div className="desktop-label">
                <b style={{ fontSize: 13 }}>{data.actor.name}</b>
                <p
                  className="muted"
                  style={{
                    fontSize: 12,
                    marginTop: 4,
                    textTransform: "capitalize",
                  }}
                >
                  {role}
                </p>
              </div>
            </div>
          </div>
        </header>
        <main className="workspace">
          {error && (
            <div
              className="error between"
              role="alert"
              style={{ marginBottom: 20 }}
            >
              <span>{error}</span>
              <Button variant="ghost" onClick={() => setError("")}>
                Cerrar
              </Button>
            </div>
          )}
          {notificationOpen && (
            <section className="card" style={{ marginBottom: 24 }}>
              <div className="between section-head">
                <h2>Notificaciones</h2>
                <Button
                  variant="ghost"
                  onClick={() => setNotificationOpen(false)}
                >
                  Cerrar
                </Button>
              </div>
              {data.notifications.length ? (
                data.notifications.map((n) => (
                  <p
                    key={n.id}
                    style={{
                      fontSize: 14,
                      padding: "12px 0",
                      borderBottom: "1px solid var(--line)",
                    }}
                  >
                    {n.message}
                    <small
                      className="muted"
                      style={{ display: "block", marginTop: 5 }}
                    >
                      {new Date(n.created_at).toLocaleString("es-HN", {
                        timeZone: "America/Tegucigalpa",
                      })}
                    </small>
                  </p>
                ))
              ) : (
                <p className="muted">
                  Todo al día. Aún no tienes notificaciones.
                </p>
              )}
            </section>
          )}
          {!activeNav && !newRequest ? (
            <div className="empty">Sección no disponible para tu rol.</div>
          ) : newRequest || (!staff && !driver && section === "inicio") ? (
            <>
              <div className="between page-head">
                <div>
                  <span className="eyebrow">VAMOS JUNTOS</span>
                  <h1 style={{ marginTop: 8 }}>
                    {staff
                      ? "Nuevo servicio"
                      : `Hola, ${data.actor.name.split(" ")[0]}`}
                  </h1>
                  <p>
                    {staff
                      ? "Registra una solicitud recibida fuera de la aplicación."
                      : "Tu próximo destino está a un viaje de distancia."}
                  </p>
                </div>
              </div>
              {!staff && activeTrips.length > 0 ? (
                <>
                  <div className="notice mb-5">
                    Ya tienes un servicio activo. Consulta su estado y
                    conductor.
                  </div>
                  <TripList data={data} command={command} activeOnly />
                </>
              ) : (
                <TripRequest
                  actor={data.actor}
                  staff={staff}
                  locations={data.locations}
                  addresses={data.addresses}
                  charges={data.charges}
                  command={command}
                  onCreated={() => router.push("/panel/viajes")}
                />
              )}
            </>
          ) : section === "inicio" && staff ? (
            <>
              <div className="between page-head">
                <div>
                  <span className="eyebrow">
                    TU OPERACIÓN, EN UN SOLO LUGAR
                  </span>
                  <h1 style={{ marginTop: 8 }}>Un buen día para avanzar</h1>
                  <p>Esto está pasando hoy en {data.settings.name}.</p>
                </div>
                <div className="row">
                  <Button
                    variant="outline"
                    onClick={load}
                    aria-label="Actualizar datos"
                  >
                    <RefreshCw size={16} />
                  </Button>
                  <Button asChild>
                    <Link href="/panel/solicitar">
                      <Plus size={17} />
                      Nuevo servicio
                    </Link>
                  </Button>
                </div>
              </div>
              <div
                className="row muted"
                style={{ fontSize: 13, margin: "-7px 0 24px" }}
              >
                <CalendarDays size={15} />
                {new Date().toLocaleDateString("es-HN", {
                  timeZone: "America/Tegucigalpa",
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
                <span style={{ marginLeft: "auto", fontSize: 12 }}>
                  Actualiza cada 15 s
                </span>
              </div>
              <div className="metrics">
                {[
                  {
                    label: "Viajes de hoy",
                    value: data.stats.today,
                    icon: Route,
                    sub: `${data.stats.pending} pendientes en total`,
                  },
                  {
                    label: "Ingresos de hoy",
                    value: money(data.stats.revenue_today),
                    icon: Wallet,
                    sub: `Mes actual: ${money(data.stats.revenue_month)}`,
                  },
                  {
                    label: "Conductores conectados",
                    value: data.drivers.filter(
                      (d) => d.active && d.availability !== "desconectado",
                    ).length,
                    icon: Users,
                    sub: `De ${data.drivers.filter((d) => d.active).length} conductores activos`,
                  },
                  {
                    label: "Vehículos disponibles",
                    value: data.vehicles.filter(
                      (v) => v.status === "disponible",
                    ).length,
                    icon: CarFront,
                    sub: `${data.vehicles.length} unidades en la flota`,
                  },
                ].map((m) => (
                  <div className="card metric" key={m.label}>
                    <div className="between">
                      <p>{m.label}</p>
                      <span className="metric-icon">
                        <m.icon size={19} />
                      </span>
                    </div>
                    <strong>{m.value}</strong>
                    <p>{m.sub}</p>
                  </div>
                ))}
              </div>
              <div
                className="grid2"
                style={{ marginBottom: 24, gridTemplateColumns: undefined }}
              >
                <section className="card">
                  <div className="between section-head">
                    <div>
                      <h2>Ingresos de la semana</h2>
                      <p
                        className="muted"
                        style={{ fontSize: 13, marginTop: 6 }}
                      >
                        Servicios completados · HNL
                      </p>
                    </div>
                    <span className="badge">Últimos 7 días</span>
                  </div>
                  <RevenueChart data={data.chart} />
                </section>
                <section className="card">
                  <h2 className="section-head">Estado de los servicios</h2>
                  <DistributionChart data={distribution} />
                  <div
                    className="between muted"
                    style={{
                      fontSize: 12,
                      borderTop: "1px solid var(--line)",
                      paddingTop: 15,
                    }}
                  >
                    <span>{data.stats.completed} completados en total</span>
                    <span>{data.stats.cancelled} cancelados en total</span>
                  </div>
                </section>
              </div>
              <div className="between section-head">
                <h2>Servicios recientes</h2>
                <Link
                  href="/panel/viajes"
                  style={{ fontSize: 13, fontWeight: 600 }}
                >
                  Ver todos los viajes
                </Link>
              </div>
              <TripList
                data={{ ...data, trips: data.trips.slice(0, 5) }}
                command={command}
              />
            </>
          ) : section === "inicio" && driver ? (
            <>
              <div className="between page-head">
                <div>
                  <span className="eyebrow">AL VOLANTE</span>
                  <h1 style={{ marginTop: 8 }}>Tu jornada, a tu ritmo</h1>
                  <p>
                    {data.drivers[0]
                      ? `${data.drivers[0].unit ?? "Sin unidad"} · ${data.drivers[0].plate ?? "Sin placa"}`
                      : "Tu cuenta aún no está vinculada a un conductor. Contacta al administrador."}
                  </p>
                </div>
                {data.drivers[0] && (
                  <Button
                    variant={
                      data.drivers[0].availability === "desconectado"
                        ? "default"
                        : "outline"
                    }
                    disabled={data.drivers[0].availability === "ocupado"}
                    onClick={() =>
                      command("driver.availability", {
                        availability:
                          data.drivers[0].availability === "desconectado"
                            ? "conectado"
                            : "desconectado",
                      })
                    }
                  >
                    {data.drivers[0].availability === "desconectado"
                      ? "Conectarme"
                      : data.drivers[0].availability === "ocupado"
                        ? "En servicio"
                        : "Desconectarme"}
                  </Button>
                )}
              </div>
              <div className="grid3 mb-6">
                <div className="card">
                  <span className="muted">Servicios completados</span>
                  <h2 className="mt-3 text-3xl">{data.stats.completed}</h2>
                </div>
                <div className="card">
                  <span className="muted">Importe de servicios de hoy</span>
                  <h2 className="mt-3 text-3xl">
                    {money(data.stats.revenue_today)}
                  </h2>
                </div>
                <div className="card">
                  <span className="muted">Estado operativo</span>
                  <p className="mt-4">
                    <span className={`badge ${data.drivers[0]?.availability}`}>
                      {data.drivers[0]?.availability ?? "Sin vincular"}
                    </span>
                  </p>
                </div>
              </div>
              <LocationSharing
                enabled={
                  !!data.drivers[0] &&
                  data.drivers[0].availability !== "desconectado"
                }
              />
              <h2 className="section-head">Tus servicios activos</h2>
              <TripList data={data} command={command} activeOnly />
            </>
          ) : section === "despacho" && staff ? (
            <>
              <div className="between page-head">
                <div>
                  <h1>Despacho en vivo</h1>
                  <p>
                    Asigna servicios y coordina a tu equipo. Actualización cada
                    15 segundos.
                  </p>
                </div>
                <Button asChild>
                  <Link href="/panel/solicitar">
                    <Plus size={17} />
                    Nuevo servicio
                  </Link>
                </Button>
              </div>
              <div className="grid2 mb-6">
                <div className="map-panel" style={{ minHeight: 350 }}>
                  <TaxiMap locations={data.locations} />
                  <div className="map-overlay">
                    {data.locations.length} conductores con ubicación reciente
                  </div>
                </div>
                <div className="card">
                  <h2 className="section-head">Disponibilidad de la flota</h2>
                  {data.drivers.map((d) => (
                    <div
                      key={d.id}
                      className="between"
                      style={{
                        padding: "13px 0",
                        borderBottom: "1px solid var(--line)",
                      }}
                    >
                      <div className="row">
                        <div className="avatar">
                          <CarFront size={19} />
                        </div>
                        <div>
                          <b style={{ fontSize: 14 }}>{d.name}</b>
                          <p
                            className="muted"
                            style={{ fontSize: 12, marginTop: 4 }}
                          >
                            {d.unit ?? "Sin unidad"} · {d.plate ?? "Sin placa"}
                          </p>
                        </div>
                      </div>
                      <span className={`badge ${d.availability}`}>
                        {d.availability}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <TripList data={data} command={command} activeOnly />
            </>
          ) : section === "viajes" ? (
            <>
              <div className="between page-head">
                <div>
                  <h1>{staff ? "Todos los viajes" : "Mis viajes"}</h1>
                  <p>
                    Consulta los detalles, estados y el historial de tus
                    servicios.
                  </p>
                </div>
              </div>
              <HistoryFilters
                data={data}
                onApply={(q) => {
                  setFilters(q);
                  setPage(0);
                }}
              />
              <TripList
                data={data}
                command={command}
                onNew={
                  driver ? undefined : () => router.push("/panel/solicitar")
                }
              />
              <div className="between mt-5">
                <Button
                  variant="outline"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Anterior
                </Button>
                <small className="muted">
                  Página {page + 1} · Hasta 50 viajes
                </small>
                <Button
                  variant="outline"
                  disabled={data.trips.length < 50}
                  onClick={() => setPage(page + 1)}
                >
                  Siguiente
                </Button>
              </div>
            </>
          ) : ["conductores", "vehiculos", "clientes"].includes(section) &&
            staff ? (
            <Management section={section} data={data} command={command} />
          ) : section === "reportes" && staff ? (
            <Reports data={data} />
          ) : section === "finanzas" && (admin || driver) ? (
            <Finance data={data} command={command} />
          ) : section === "configuracion" && admin ? (
            <Settings data={data} command={command} />
          ) : section === "perfil" ? (
            <>
              <Settings data={data} command={command} profile />
              <Button
                variant="outline"
                className="mt-6"
                onClick={async () => {
                  await authClient.signOut();
                  router.push("/auth/sign-in");
                }}
              >
                <LogOut size={16} />
                Cerrar sesión
              </Button>
            </>
          ) : (
            <div className="empty">No tienes acceso a esta sección.</div>
          )}
          <footer
            className="between muted"
            style={{
              fontSize: 12,
              marginTop: 30,
              paddingTop: 20,
              borderTop: "1px solid var(--line)",
            }}
          >
            <span>{data.settings.name} · Hecho para movernos</span>
            <span className="row">
              <Clock size={12} />
              Hora de Honduras
            </span>
          </footer>
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Navegación principal">
        {navItems}
      </nav>
      {toast && (
        <div role="status" className="toast success row">
          <CheckCheck size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}
