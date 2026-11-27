import { Dashboard } from "@/components/dashboard";
import { actor } from "@/lib/db";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  try {
    await actor();
  } catch {
    redirect("/auth/sign-in");
  }
  const { section } = await params;
  return <Dashboard section={section?.[0] ?? "inicio"} />;
}
