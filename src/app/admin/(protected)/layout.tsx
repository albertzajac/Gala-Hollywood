import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminNav } from "./admin-nav";
import { getAdminSession } from "@/lib/security/admin-session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ProtectedAdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return <div className="admin-shell"><AdminNav /><main className="admin-main">{children}</main></div>;
}
