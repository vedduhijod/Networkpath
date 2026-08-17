import jwt from "jsonwebtoken";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { EmailTokenType } from "@prisma/client";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "dev-access-secret-do-not-use-in-production-abc123xyz";
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-do-not-use-in-production-def456uvw";

const ACCESS_TOKEN_EXPIRY = "15m";
const REFRESH_TOKEN_EXPIRY_DAYS = 30;
const EMAIL_TOKEN_EXPIRY_HOURS = 1;

export interface AccessTokenPayload {
  userId: string;
  role: string;
}

/**
 * Generate a short-lived JWT access token
 */
export function generateAccessToken(userId: string, role: string): string {
  return jwt.sign({ userId, role } as AccessTokenPayload, ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY,
  });
}

/**
 * Verify and decode a JWT access token
 */
export function verifyAccessToken(
  token: string
): AccessTokenPayload | null {
  try {
    return jwt.verify(token, ACCESS_SECRET) as AccessTokenPayload;
  } catch {
    return null;
  }
}

/**
 * Generate a random refresh token and store its hash in the database
 * Returns the raw token (to be sent to the client)
 */
export async function generateRefreshToken(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(48).toString("base64url");
  const tokenHash = hashToken(rawToken);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return rawToken;
}

/**
 * Validate a refresh token against the database.
 * Returns the DB record if valid, null otherwise.
 */
export async function validateRefreshToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);

  const record = await prisma.refreshToken.findFirst({
    where: {
      tokenHash,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: { user: true },
  });

  return record;
}

/**
 * Revoke a refresh token by setting revokedAt
 */
export async function revokeRefreshToken(tokenHash: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Revoke all refresh tokens for a user
 */
export async function revokeAllUserRefreshTokens(
  userId: string
): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Generate an email verification or password reset token.
 * Returns the raw token (to be included in the email link).
 */
export async function generateEmailToken(
  userId: string,
  type: EmailTokenType
): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);

  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + EMAIL_TOKEN_EXPIRY_HOURS);

  await prisma.emailToken.create({
    data: {
      userId,
      tokenHash,
      type,
      expiresAt,
    },
  });

  return rawToken;
}

/**
 * Validate an email token. Returns the DB record if valid, null otherwise.
 */
export async function validateEmailToken(
  rawToken: string,
  type: EmailTokenType
) {
  const tokenHash = hashToken(rawToken);

  const record = await prisma.emailToken.findFirst({
    where: {
      tokenHash,
      type,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: { user: true },
  });

  return record;
}

/**
 * Mark an email token as used
 */
export async function markEmailTokenUsed(id: string): Promise<void> {
  await prisma.emailToken.update({
    where: { id },
    data: { usedAt: new Date() },
  });
}

/**
 * SHA-256 hash a raw token string for secure storage
 */
function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
