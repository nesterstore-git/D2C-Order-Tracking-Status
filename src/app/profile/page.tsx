"use client";

import { useEffect, useState } from "react";
import { AppSidebar } from "../app-sidebar";
import { PageLoader } from "../page-loader";

export default function ProfilePage() { const [user, setUser] = useState<{ email: string; role: string } | null>(null); useEffect(() => { fetch("/api/auth/me").then(async (response) => { if (response.ok) setUser((await response.json()).user); }); }, []); if (!user) return <PageLoader label="Loading profile…" />; return <main className="shell"><AppSidebar active="profile" /><section className="content account-content"><header><div><p className="page-eyebrow">ACCOUNT</p><h1>Your profile</h1><p>Review your account details and permissions.</p></div><a className="outline-link" href="/settings">Open settings</a></header><section className="profile-grid"><article className="account-panel"><h2>Profile details</h2><p>Identity and access information for this workspace.</p><dl><div><dt>Email address</dt><dd>{user.email}</dd></div><div><dt>Workspace role</dt><dd><span className="role-badge">{user.role === "ADMIN" ? "Administrator" : "Team member"}</span></dd></div></dl></article><article className="account-panel"><h2>Security</h2><p>Password resets require a dedicated transactional email provider and are not enabled yet.</p></article></section></section></main>; }
