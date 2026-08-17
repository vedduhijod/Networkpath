import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { generateAccessToken, generateRefreshToken } from "@/lib/auth/tokens";
import { setRefreshTokenCookie } from "@/lib/auth/cookies";

export async function POST(request: NextRequest) {
  const startTime = performance.now();

  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    if (!user.emailVerified) {
      return NextResponse.json(
        { error: "Please verify your email address before logging in" },
        { status: 403 }
      );
    }

    const accessToken = generateAccessToken(user.id, user.role);
    const refreshToken = await generateRefreshToken(user.id);

    const response = NextResponse.json({
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    });

    setRefreshTokenCookie(response, refreshToken);

    const durationMs = (performance.now() - startTime).toFixed(2);
    console.log(`[PERF LOG] POST /api/auth/login - 200 OK - ${durationMs}ms`);

    return response;
  } catch (error: any) {
    console.error("Login error:", error);
    const durationMs = (performance.now() - startTime).toFixed(2);
    console.log(`[PERF LOG] POST /api/auth/login - 500 ERROR - ${durationMs}ms`);
    return NextResponse.json(
      { error: "Internal server error", details: String(error?.stack || error?.message || error) },
      { status: 500 }
    );
  }
}
