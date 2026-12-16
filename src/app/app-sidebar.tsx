"use client";

import { useEffect, useState } from "react";

type ActivePage = "dashboard" | "orders" | "orders-analytics" | "delivery-delays" | "profile" | "settings" | "access";
type User = { email: string; role: string };

export function AppSidebar({ active }: { active: ActivePage }) {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => { fetch("/api/auth/me").then((response) => response.ok ? response.json() : null).then((payload) => setUser(payload?.user || null)); }, []);
  async function logout() { await fetch("/api/auth/logout", { method: "POST" }); window.location.assign("/login"); }
  const isAdmin = user?.role === "ADMIN";
  return <aside className="sidebar app-sidebar"><a className="brand" href="/"><span className="brand-mark">◇</span><span><strong>Nesterstore</strong><small>Shipment tracker</small></span></a><nav><p>WORKSPACE</p><a className={active === "dashboard" ? "active" : ""} href="/">▦ <span>Dashboard</span></a><a className={active === "orders" ? "active" : ""} href="/orders">◇ <span>Orders</span></a><a className={active === "orders-analytics" ? "active" : ""} href="/orders-analytics">▥ <span>Orders analytics</span></a><a className={active === "delivery-delays" ? "active" : ""} href="/delivery-delays">◷ <span>Delivery delays</span></a><p className="sidebar-section-label">ACCOUNT</p><a className={active === "profile" ? "active" : ""} href="/profile">◉ <span>Profile</span></a><a className={active === "settings" ? "active" : ""} href="/settings">⚙ <span>Settings</span></a>{isAdmin && <><p className="sidebar-section-label">ADMINISTRATION</p><a className={active === "access" ? "active" : ""} href="/admin/access">♙ <span>Access management</span></a></>}</nav><section className="sources"><p>DATA SOURCES</p><span><i className="green" />Shopify <small>orders</small></span><span><i className="green" />Delhivery &amp; BlueDart <small>live tracking</small></span></section>{user && <section className="sidebar-account"><span className="account-avatar">{user.email[0]?.toUpperCase()}</span><div><strong>{user.email}</strong><small>{isAdmin ? "Administrator" : "Team member"}</small></div><button onClick={logout} title="Log out" aria-label="Log out">↪</button></section>}</aside>;
}
