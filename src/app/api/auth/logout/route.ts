import { NextRequest, NextResponse } from "next/server";
import {
  validateRefreshToken,
  revokeRefreshToken,
} from "@/lib/auth/tokens";
import {
  getRefreshTokenFromCookies,
  clearRefreshTokenCookie,
} from "@/lib/auth/cookies";
import crypto from "crypto";

export async function POST(request: NextRequest) {
  try {
    const rawToken = getRefreshTokenFromCookies(request.cookies);

    if (rawToken) {
      // Hash the raw token to find and revoke it in the DB
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");
      await revokeRefreshToken(tokenHash);
    }

    const response = NextResponse.json({ message: "Logged out successfully" });
    clearRefreshTokenCookie(response);

    return response;
  } catch (error) {
    console.error("Logout error:", error);
    // Even if something fails, clear the cookie
    const response = NextResponse.json({ message: "Logged out" });
    clearRefreshTokenCookie(response);
    return response;
  }
}
