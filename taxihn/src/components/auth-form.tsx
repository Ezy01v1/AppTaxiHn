"use client";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CarFront, ShieldCheck, MapPin, LoaderCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "./ui/button";
export function AuthForm({ mode }: { mode: string }) {
  const [brand, setBrand] = useState({ name: "TaxiHN", color: "#FACC15" });
  useEffect(() => {
    fetch("/api/company")
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (b) setBrand(b);
      })
      .catch(() => {});
  }, []);
  const router = useRouter(),
    params = useSearchParams();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const signup = mode === "sign-up",
    forgot = mode === "forgot-password",
    reset = mode === "reset-password";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? ""),
      password = String(fd.get("password") ?? "");
    try {
      if (forgot) {
        const r = await authClient.requestPasswordReset({
          email,
          redirectTo: window.location.origin + "/auth/reset-password",
        });
        if (r.error) throw new Error(r.error.message);
        setMessage(
          "Si el correo está registrado, recibirás instrucciones para recuperar el acceso.",
        );
      } else if (reset) {
        const token = params.get("token");
        if (!token)
          throw new Error(
            "Abre el enlace de recuperación recibido por correo.",
          );
        const r = await authClient.resetPassword({
          newPassword: password,
          token,
        });
        if (r.error) throw new Error(r.error.message);
        setMessage("Contraseña actualizada. Ya puedes iniciar sesión.");
      } else {
        const r = signup
          ? await authClient.signUp.email({
              email,
              password,
              name: String(fd.get("name")),
            })
          : await authClient.signIn.email({ email, password });
        if (r.error)
          throw new Error(r.error.message ?? "Revisa tu correo y contraseña.");
        router.push("/panel");
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo conectar. Intenta nuevamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="auth-screen"
      style={{ "--brand": brand.color } as React.CSSProperties}
    >
      <section className="auth-story">
        <Link href="/" className="logo">
          <span className="logo-icon">
            <CarFront size={25} />
          </span>
          {brand.name}
        </Link>
        <div style={{ position: "relative", zIndex: 1 }}>
          <span className="eyebrow" style={{ color: "#facc15" }}>
            HECHO PARA MOVERTE
          </span>
          <h1 style={{ marginTop: 22 }}>
            Tu ciudad.
            <br />
            Tu camino.
            <br />
            <span style={{ color: "#facc15" }}>Tu taxi.</span>
          </h1>
          <p>
            Conectamos tus destinos con personas que conocen el camino. Una
            forma más sencilla de moverte por Tegucigalpa.
          </p>
          <div
            className="row"
            style={{ marginTop: 30, fontSize: 14, color: "#d5dbe5" }}
          >
            <ShieldCheck size={20} color="#facc15" />
            Conductores registrados <MapPin size={20} color="#facc15" />
            Honduras
          </div>
        </div>
        <div className="city-art" />
        <p style={{ fontSize: 12 }}>
          Entorno de pruebas · Tarifas y flota ficticias
        </p>
      </section>
      <section className="auth-form-wrap">
        <div className="auth-form">
          <div className="logo" style={{ marginBottom: 36 }}>
            <span className="logo-icon">
              <CarFront />
            </span>
            {brand.name}
          </div>
          <span className="eyebrow">BIENVENIDO A BORDO</span>
          <h1 style={{ marginTop: 12 }}>
            {signup
              ? "Crea tu cuenta"
              : forgot
                ? "Recupera tu acceso"
                : reset
                  ? "Nueva contraseña"
                  : "Qué bueno verte"}
          </h1>
          <p className="muted" style={{ fontSize: 14, lineHeight: 1.6 }}>
            {signup
              ? "Tu próximo viaje empieza aquí."
              : "Ingresa para continuar con tu día."}
          </p>
          <form onSubmit={submit}>
            {signup && (
              <div className="field">
                <label htmlFor="name">Nombre completo</label>
                <input
                  id="name"
                  name="name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  required
                  placeholder="¿Cómo te llamas?"
                />
              </div>
            )}
            {!reset && (
              <div className="field">
                <label htmlFor="email">Correo electrónico</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="tu@correo.com"
                />
              </div>
            )}
            {!forgot && (
              <div className="field">
                <label htmlFor="password">Contraseña</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  minLength={8}
                  maxLength={128}
                  autoComplete={
                    signup || reset ? "new-password" : "current-password"
                  }
                  required
                  placeholder="Al menos 8 caracteres"
                />
              </div>
            )}
            {error && (
              <p role="alert" className="error" style={{ marginBottom: 16 }}>
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="success" style={{ marginBottom: 16 }}>
                {message}
              </p>
            )}
            <Button className="w-full" disabled={busy}>
              {busy && <LoaderCircle size={17} className="animate-spin" />}
              {signup
                ? "Crear cuenta"
                : forgot
                  ? "Enviar instrucciones"
                  : reset
                    ? "Guardar contraseña"
                    : "Iniciar sesión"}
            </Button>
          </form>
          {!signup && !forgot && !reset && (
            <Link
              className="muted"
              style={{
                display: "block",
                textAlign: "center",
                fontSize: 14,
                marginTop: 18,
              }}
              href="/auth/forgot-password"
            >
              Olvidé mi contraseña
            </Link>
          )}
          <p style={{ textAlign: "center", fontSize: 14, marginTop: 28 }}>
            {signup
              ? "¿Ya tienes cuenta?"
              : forgot || reset
                ? "¿Listo para continuar?"
                : "¿Es tu primer viaje?"}{" "}
            <Link
              style={{ fontWeight: 700 }}
              href={
                signup || forgot || reset ? "/auth/sign-in" : "/auth/sign-up"
              }
            >
              {signup || forgot || reset ? "Inicia sesión" : "Regístrate"}
            </Link>
          </p>
          <p
            className="muted"
            style={{ fontSize: 12, textAlign: "center", marginTop: 40 }}
          >
            Pruebas TaxiHN · Tus datos solo se utilizan para gestionar el
            servicio.
          </p>
        </div>
      </section>
    </div>
  );
}
