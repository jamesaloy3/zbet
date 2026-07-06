import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const USER_COOKIE = "sp_uid";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

const GUEST_NAMES = [
  "Curb Scout",
  "Block Analyst",
  "Porch Prophet",
  "Comp Hunter",
  "Zestimate Slayer",
  "Lot Whisperer",
  "Facade Forecaster",
  "Deed Detective",
];

function randomGuestName(): string {
  const base = GUEST_NAMES[Math.floor(Math.random() * GUEST_NAMES.length)];
  const n = Math.floor(100 + Math.random() * 900);
  return `${base} ${n}`;
}

/**
 * Read the current user's id from the cookie (if any). Safe to call from
 * Server Components — it never mutates cookies.
 */
export function getCurrentUserId(): string | null {
  return cookies().get(USER_COOKIE)?.value ?? null;
}

/**
 * Get the current user, creating a guest account if none exists. MUST be called
 * from a Route Handler or Server Action because it may set a cookie.
 */
export async function getOrCreateUser() {
  const store = cookies();
  const existingId = store.get(USER_COOKIE)?.value;

  if (existingId) {
    const user = await prisma.user.findUnique({ where: { id: existingId } });
    if (user) return user;
  }

  const user = await prisma.user.create({
    data: { displayName: randomGuestName(), isGuest: true },
  });

  store.set(USER_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });

  return user;
}

/** Fetch the full user row for a Server Component (read-only). */
export async function getCurrentUser() {
  const id = getCurrentUserId();
  if (!id) return null;
  return prisma.user.findUnique({ where: { id } });
}
