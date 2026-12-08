"use client";

import { useEffect, useState } from "react";

type User = { email: string; role: string };

export function AccountMenu() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => { fetch("/api/auth/me").then((response) => response.ok ? response.json() : null).then((payload) => setUser(payload?.user || null)); }, []);
  async function logout() { await fetch("/api/auth/logout", { method: "POST" }); window.location.assign("/login"); }
  if (!user) return null;
  return <section className="account-menu"><strong>{user.email}</strong><span>{user.role === "ADMIN" ? "Administrator" : "Team member"}</span><a href="/profile">Profile</a><a href="/settings">Settings</a>{user.role === "ADMIN" && <a href="/admin/access">Access management</a>}<button onClick={logout}>Log out</button></section>;
}
