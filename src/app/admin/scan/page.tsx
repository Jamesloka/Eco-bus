import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { hasAtLeast } from "@/lib/roles";
import { ScanForm } from "@/components/scan-form";

export const dynamic = "force-dynamic";

export default async function ScanPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!hasAtLeast(session.role, "OPERATOR")) redirect("/");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold text-slate-900">Boarding gate</h1>
      <ScanForm />
    </div>
  );
}
