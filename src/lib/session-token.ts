import { jwtVerify, SignJWT } from "jose";

export const sessionCookieName = "nester_session_v2";

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET must be configured.");
  return new TextEncoder().encode(value);
}

export async function createSessionToken(sessionId: string, expiresAt: Date) {
  return new SignJWT({ sessionId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(Math.floor(expiresAt.getTime() / 1000)).sign(secret());
}

export async function readSessionToken(token?: string) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return typeof payload.sessionId === "string" ? payload.sessionId : null;
  } catch {
    return null;
  }
}
