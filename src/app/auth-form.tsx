"use client";

import { FormEvent, useState } from "react";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isSignup = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: form.get("email"), password: form.get("password"), confirmPassword: form.get("confirmPassword") }) });
      const body = await response.text();
      let payload: { error?: string } = {};
      try { payload = body ? JSON.parse(body) : {}; } catch { payload = {}; }
      if (!response.ok) { setError(payload.error || `Unable to continue (${response.status}).`); return; }
      window.location.assign("/");
    } catch {
      setError("Unable to reach the authentication service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <main className="auth-page"><section className="auth-card"><a className="auth-brand" href="/"><span>◇</span><strong>Nesterstore<small>Shipment tracker</small></strong></a><div className="auth-heading"><h1>{isSignup ? "Create your account" : "Welcome back"}</h1><p>{isSignup ? "Create an account to access shipment operations." : "Sign in to manage shipments and delivery operations."}</p></div><form className="auth-form" onSubmit={submit}>{isSignup && <label>Full name<input name="name" autoComplete="name" placeholder="Your name" required /></label>}<label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@company.com" required /></label><label>Password<input name="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} minLength={8} placeholder="At least 8 characters" required /></label>{isSignup && <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} placeholder="Repeat your password" required /></label>}{error && <p className="auth-error" role="alert">{error}</p>}<button disabled={loading} type="submit">{loading ? "Please wait…" : isSignup ? "Create account" : "Sign in"}</button></form><p className="auth-switch">{isSignup ? "Already have an account?" : "New to Nesterstore?"} <a href={isSignup ? "/login" : "/signup"}>{isSignup ? "Sign in" : "Create an account"}</a></p></section></main>;
}
