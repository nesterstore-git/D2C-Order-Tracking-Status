"use client";

import { FormEvent, useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState(""); const [message, setMessage] = useState(""); const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setError(""); const response = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }); const payload = await response.json(); if (!response.ok) { setError(payload.error || "Unable to request a reset link."); return; } setMessage(payload.message); }
  return <main className="auth-page"><section className="auth-card"><a className="auth-brand" href="/login"><span>◇</span><strong>Nesterstore<small>Shipment tracker</small></strong></a><div className="auth-heading"><h1>Reset password</h1><p>Enter your email address to receive a secure reset link.</p></div><form className="auth-form" onSubmit={submit}><label>Email address<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required /></label>{error && <p className="auth-error">{error}</p>}{message && <p className="auth-success">{message}</p>}<button type="submit">Send reset link</button></form><p className="auth-switch"><a href="/login">Back to sign in</a></p></section></main>;
}
