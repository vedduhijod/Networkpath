import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  generateAccessToken,
  generateRefreshToken,
  validateRefreshToken,
  revokeRefreshToken,
} from "@/lib/auth/tokens";
import {
  getRefreshTokenFromCookies,
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
} from "@/lib/auth/cookies";

export async function POST(request: NextRequest) {
  try {
    const rawToken = getRefreshTokenFromCookies(request.cookies);

    if (!rawToken) {
      return NextResponse.json(
        { error: "No refresh token provided" },
        { status: 401 }
      );
    }

    // Validate the current refresh token
    const record = await validateRefreshToken(rawToken);

    if (!record) {
      const response = NextResponse.json(
        { error: "Invalid or expired refresh token" },
        { status: 401 }
      );
      clearRefreshTokenCookie(response);
      return response;
    }

    // Revoke the old refresh token (rotation)
    const oldTokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    await revokeRefreshToken(oldTokenHash);

    // Generate new tokens
    const newAccessToken = generateAccessToken(record.user.id, record.user.role);
    const newRefreshToken = await generateRefreshToken(record.user.id);

    const response = NextResponse.json({
      accessToken: newAccessToken,
      user: {
        id: record.user.id,
        email: record.user.email,
        role: record.user.role,
      },
    });

    setRefreshTokenCookie(response, newRefreshToken);

    return response;
  } catch (error) {
    console.error("Token refresh error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
