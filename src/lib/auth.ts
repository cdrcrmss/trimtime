// Owner and staff sign-in.
//
// Passwords are stored as scrypt hashes, never as plain text. After signing in, the browser
// keeps a cookie holding "userId.expiry.signature". The signature is an HMAC made with
// SESSION_SECRET, so the cookie can't be forged or edited. Set SESSION_SECRET in production.

import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { all } from "./store";
import type { Role, User } from "./types";

const COOKIE = "tt_session";
const SESSION_DAYS = 7;
const SECRET = process.env.SESSION_SECRET ?? "dev-only-secret-change-me";

export class AuthError extends Error {
  constructor(public status: 401 | 403, message: string) {
    super(message);
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const attempt = scryptSync(password, salt, 32);
  const expected = Buffer.from(hash, "hex");
  return expected.length === attempt.length && timingSafeEqual(attempt, expected);
}

function sign(value: string): string {
  return createHmac("sha256", SECRET).update(value).digest("base64url");
}

export async function startSession(user: User): Promise<void> {
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const value = `${user.id}.${expires}`;
  (await cookies()).set(COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** The signed-in user, or null. */
export async function currentUser(): Promise<User | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, expires, signature] = raw.split(".");
  if (!id || !expires || !signature) return null;
  const expected = sign(`${id}.${expires}`);
  if (expected.length !== signature.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  if (Number(expires) < Date.now()) return null;
  const [user] = await all("users", { id });
  return user && user.active ? user : null;
}

/** Throws unless someone is signed in (and, if roles are given, has one of them). */
export async function requireUser(roles?: Role[]): Promise<User> {
  const user = await currentUser();
  if (!user) throw new AuthError(401, "Please sign in.");
  if (roles && !roles.includes(user.role)) throw new AuthError(403, "Only the owner can do that.");
  return user;
}

/** What the browser is allowed to know about a user (never the password hash). */
export function publicUser(u: User) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, branch_id: u.branch_id, active: u.active };
}

/** The branch a user may look at: staff tied to a branch always get theirs. */
export async function branchFor(user: User, requested: string | null): Promise<string> {
  if (user.role === "staff" && user.branch_id) return user.branch_id;
  const branches = (await all("branches")).filter((b) => b.active);
  return branches.find((b) => b.id === requested)?.id ?? branches[0]?.id ?? "";
}
