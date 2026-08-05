import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  validateEmailToken,
  markEmailTokenUsed,
} from "@/lib/auth/tokens";
import { EmailTokenType } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token } = body;

    if (!token) {
      return NextResponse.json(
        { error: "Verification token is required" },
        { status: 400 }
      );
    }

    // Validate the token
    const record = await validateEmailToken(token, EmailTokenType.VERIFICATION);

    if (!record) {
      return NextResponse.json(
        { error: "Invalid or expired verification token" },
        { status: 400 }
      );
    }

    // Mark the user as verified and the token as used
    await prisma.user.update({
      where: { id: record.userId },
      data: { emailVerified: true },
    });

    await markEmailTokenUsed(record.id);

    return NextResponse.json({
      message: "Email verified successfully. You can now log in.",
    });
  } catch (error) {
    console.error("Email verification error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
