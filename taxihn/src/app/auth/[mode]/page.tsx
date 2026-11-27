import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
export default async function Page({
  params,
}: {
  params: Promise<{ mode: string }>;
}) {
  const { mode } = await params;
  if (
    !["sign-in", "sign-up", "forgot-password", "reset-password"].includes(mode)
  )
    notFound();
  return (
    <Suspense fallback={<div className="empty">Cargando…</div>}>
      <AuthForm mode={mode} />
    </Suspense>
  );
}
