"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

const links = [
  ["/admin", "Przegląd"],
  ["/admin/participants", "Uczestnicy"],
  ["/admin/groups", "Grupy"],
  ["/admin/messages", "Wiadomości"],
  ["/admin/editor", "Treści i wysyłanie maili"],
  ["/admin/settings", "Ustawienia wydarzenia"],
] as const;

export function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <aside className="admin-sidebar">
      <Link className="admin-brand" href="/admin"><span>HOLLYWOOD <i>GALA</i></span><small>ORGANIZACJA WYDARZENIA</small></Link>
      <nav aria-label="Panel administratora">
        {links.map(([href, label]) => <Link key={href} href={href} className={pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`)) ? "active" : ""}>{label}<span>↗</span></Link>)}
      </nav>
      <button type="button" className="admin-logout" disabled={pending} onClick={logout}>{pending ? "WYLOGOWYWANIE…" : "WYLOGUJ SIĘ"}</button>
    </aside>
  );
}
