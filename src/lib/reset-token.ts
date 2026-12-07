import { createHash, createHmac, timingSafeEqual } from "crypto";

// Password-reset links, without a database table: the token is signed with
// AUTH_SECRET and carries the user id, an expiry, and a fingerprint of the
// user's current password hash. Once the password changes (the link is
// used, or admin resets it), the fingerprint no longer matches and every
// older link stops working.

export const RESET_LINK_MINUTES = 30;

function secret(): string {
  const s = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

function fingerprint(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("base64url").slice(0, 16);
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(`pw-reset:${payload}`).digest("base64url");
}

export function createResetToken(userId: string, passwordHash: string): string {
  const payload = Buffer.from(
    JSON.stringify({ u: userId, e: Date.now() + RESET_LINK_MINUTES * 60_000, h: fingerprint(passwordHash) }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** The token's user id and fingerprint if the signature is good and it hasn't expired. */
export function readResetToken(token: string): { userId: string; fp: string } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { u?: unknown; e?: unknown; h?: unknown };
    if (typeof data.u !== "string" || typeof data.e !== "number" || typeof data.h !== "string") return null;
    if (data.e < Date.now()) return null;
    return { userId: data.u, fp: data.h };
  } catch {
    return null;
  }
}

export function tokenMatchesPassword(fp: string, passwordHash: string): boolean {
  return fingerprint(passwordHash) === fp;
}
