import { eq } from "drizzle-orm";
import { db } from "../client";
import { ensureDatabase } from "../init";
import { users, sessions } from "../schema";
import crypto from "crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(`artemis_salt_${password}`).digest("hex");
}

export async function findUserByEmail(email: string) {
  await ensureDatabase();
  const rows = await db.select().from(users).where(eq(users.email, email.toLowerCase().trim())).limit(1);
  return rows[0] || null;
}

export async function findUserById(id: string) {
  await ensureDatabase();
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0] || null;
}

export async function registerUser(email: string, name: string, passwordPlain: string) {
  await ensureDatabase();
  const existing = await findUserByEmail(email);
  if (existing) {
    throw new Error("User with this email already exists");
  }

  const userId = `usr_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  await db.insert(users).values({
    id: userId,
    email: email.toLowerCase().trim(),
    name: name.trim(),
    passwordHash: hashPassword(passwordPlain),
    role: "user",
    createdAt: now,
    updatedAt: now,
  });

  return await findUserById(userId);
}

export async function authenticateUser(email: string, passwordPlain: string) {
  await ensureDatabase();
  const user = await findUserByEmail(email);
  if (!user) {
    return null;
  }
  const hash = hashPassword(passwordPlain);
  if (user.passwordHash !== hash) {
    return null;
  }
  return user;
}

export async function createSession(userId: string, ttlDays = 30) {
  await ensureDatabase();
  const sessionId = `ses_${crypto.randomUUID().slice(0, 16)}`;
  const token = `artemis_${crypto.randomBytes(32).toString("hex")}`;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresAt = nowSeconds + ttlDays * 86400;

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    token,
    expiresAt,
    createdAt: new Date().toISOString(),
  });

  return { sessionId, token, expiresAt };
}

export async function validateSessionToken(token: string) {
  await ensureDatabase();
  if (!token) return null;

  // 1. Try Drizzle Database Sessions table
  try {
    const rows = await db.select().from(sessions).where(eq(sessions.token, token)).limit(1);
    if (rows && rows.length > 0) {
      const session = rows[0];
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (session.expiresAt >= nowSeconds) {
        const user = await findUserById(session.userId);
        if (user) {
          return {
            user: {
              id: user.id,
              email: user.email,
              name: user.name,
              avatarUrl: user.avatarUrl,
              role: user.role,
            },
            session,
          };
        }
      }
    }
  } catch (err) {
    console.warn("DB session lookup error:", err);
  }

  // 2. Try JWT Session Payload Decoding
  try {
    const parts = token.split(".");
    if (parts.length === 3) {
      const base64Url = parts[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      const parsed = JSON.parse(jsonPayload);
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (parsed.exp && parsed.exp > nowSeconds) {
        return {
          user: {
            id: parsed.sub || parsed.id || "usr_creator",
            email: parsed.email || "creator@artemis.studio",
            name: parsed.name || "Studio Creator",
            avatarUrl: parsed.picture || "",
            role: parsed.role || "creator",
          },
          session: {
            id: `sess_${parsed.sub || "creator"}`,
            userId: parsed.sub || "usr_creator",
            expiresAt: parsed.exp,
          },
        };
      }
    }
  } catch {
    // invalid JWT
  }

  return null;
}

export async function revokeSessionToken(token: string) {
  await ensureDatabase();
  await db.delete(sessions).where(eq(sessions.token, token));
  return true;
}
