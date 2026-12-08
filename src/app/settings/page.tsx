"use client";

import { useEffect, useState } from "react";
import { AppSidebar } from "../app-sidebar";
import { PageLoader } from "../page-loader";

export default function SettingsPage() { const [user, setUser] = useState<{ role: string } | null>(null); useEffect(() => { fetch("/api/auth/me").then(async (response) => { if (response.ok) setUser((await response.json()).user); }); }, []); if (!user) return <PageLoader label="Loading settings…" />; return <main className="shell"><AppSidebar active="settings" /><section className="content account-content"><header><div><p className="page-eyebrow">ACCOUNT</p><h1>Settings</h1><p>Manage account security and workspace access.</p></div></header><section className="settings-grid"><a className="settings-card" href="/profile"><span>◉</span><div><h2>Profile</h2><p>View your email address and workspace role.</p></div><b>›</b></a>{user.role === "ADMIN" && <a className="settings-card admin-setting" href="/admin/access"><span>♙</span><div><h2>Access management</h2><p>Grant approved email addresses permission to create an account.</p></div><b>›</b></a>}</section></section></main>; }
