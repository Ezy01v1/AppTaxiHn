import { ZodError } from "zod";
import { AppError } from "./db";
export function failure(e: unknown) {
  if (e instanceof ZodError)
    return Response.json(
      { error: e.issues.map((i) => i.message).join(". ") },
      { status: 400 },
    );
  if (e instanceof AppError)
    return Response.json({ error: e.message }, { status: e.status });
  const code = (e as { code?: string })?.code;
  if (code === "23505")
    return Response.json(
      {
        error:
          "El registro ya existe o hay un servicio activo para este cliente o conductor.",
      },
      { status: 409 },
    );
  if (code === "23503")
    return Response.json(
      { error: "El registro seleccionado no existe o está en uso." },
      { status: 400 },
    );
  console.error("Operación fallida", { code: code ?? "INTERNAL" });
  return Response.json(
    { error: "No se pudo completar la operación. Intenta nuevamente." },
    { status: 500 },
  );
}
export function checkOrigin(req: Request) {
  const expectedOrigin = process.env.RENDER_EXTERNAL_URL || new URL(req.url).origin;
  if (req.headers.get("origin") !== expectedOrigin)
    throw new AppError(403, "Origen no permitido.");
}
