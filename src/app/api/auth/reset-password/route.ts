import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import {
  validateEmailToken,
  markEmailTokenUsed,
  revokeAllUserRefreshTokens,
} from "@/lib/auth/tokens";
import { EmailTokenType } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, password } = body;

    if (!token || !password) {
      return NextResponse.json(
        { error: "Token and new password are required" },
        { status: 400 }
      );
    }

    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    // Validate the token
    const record = await validateEmailToken(token, EmailTokenType.RESET);

    if (!record) {
      return NextResponse.json(
        { error: "Invalid or expired reset token" },
        { status: 400 }
      );
    }

    // Update password
    const passwordHash = await hashPassword(password);
    await prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    });

    // Mark token as used
    await markEmailTokenUsed(record.id);

    // Revoke all refresh tokens for this user (force re-login everywhere)
    await revokeAllUserRefreshTokens(record.userId);

    return NextResponse.json({
      message: "Password reset successfully. Please log in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
