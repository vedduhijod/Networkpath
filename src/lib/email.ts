/**
 * Email service abstraction.
 *
 * In development, emails are logged to the server console.
 * In production, swap this out for a real SMTP provider (Resend, SendGrid, etc.)
 */

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export async function sendVerificationEmail(
  email: string,
  token: string
): Promise<void> {
  const verifyUrl = `${APP_URL}/verify-email?token=${token}`;

  console.log("\n" + "=".repeat(60));
  console.log("📧 EMAIL VERIFICATION");
  console.log("=".repeat(60));
  console.log(`To:      ${email}`);
  console.log(`Subject: Verify your NetworkPath account`);
  console.log(`Link:    ${verifyUrl}`);
  console.log("=".repeat(60) + "\n");
}

export async function sendPasswordResetEmail(
  email: string,
  token: string
): Promise<void> {
  const resetUrl = `${APP_URL}/reset-password?token=${token}`;

  console.log("\n" + "=".repeat(60));
  console.log("🔑 PASSWORD RESET");
  console.log("=".repeat(60));
  console.log(`To:      ${email}`);
  console.log(`Subject: Reset your NetworkPath password`);
  console.log(`Link:    ${resetUrl}`);
  console.log("=".repeat(60) + "\n");
}
