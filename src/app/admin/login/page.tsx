import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/security/admin-session";
import { AdminLoginForm } from "./admin-login-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Logowanie administratora — Hollywood Gala", robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  if (await getAdminSession()) redirect("/admin");
  return (
    <main className="admin-login-page">
      <div className="admin-login-brand"><span>HOLLYWOOD <i>GALA</i></span><small>PANEL ORGANIZATORA</small></div>
      <section className="admin-login-card">
        <p className="eyebrow">DOSTĘP PRYWATNY</p>
        <h1>Witamy<br /><em>z powrotem.</em></h1>
        <AdminLoginForm />
      </section>
      <Link className="admin-login-back" href="/">← POWRÓT DO WYDARZENIA</Link>
    </main>
  );
}
