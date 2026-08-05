import { NextResponse } from "next/server";

const REFRESH_TOKEN_COOKIE = "networkpath_refresh_token";
const COOKIE_MAX_AGE_DAYS = 30;

/**
 * Set the refresh token as an httpOnly cookie on the response
 */
export function setRefreshTokenCookie(
  response: NextResponse,
  token: string
): void {
  response.cookies.set(REFRESH_TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_DAYS * 24 * 60 * 60,
  });
}

/**
 * Clear the refresh token cookie from the response
 */
export function clearRefreshTokenCookie(response: NextResponse): void {
  response.cookies.set(REFRESH_TOKEN_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Read the refresh token from the incoming request cookies
 */
export function getRefreshTokenFromCookies(
  cookies: { get: (name: string) => { value: string } | undefined }
): string | null {
  const cookie = cookies.get(REFRESH_TOKEN_COOKIE);
  return cookie?.value ?? null;
}

export { REFRESH_TOKEN_COOKIE };
