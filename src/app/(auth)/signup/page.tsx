"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth/client";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { signup } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await signup(email, password);
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="text-center">
        <div className="w-10 h-10 rounded-sm bg-verdigris flex items-center justify-center text-paper font-mono text-xs font-bold mx-auto mb-3">
          ✓
        </div>
        <h2 className="font-serif text-xl font-bold text-ink mb-1">
          Verification Email Sent
        </h2>
        <p className="text-ink-muted font-sans text-xs mb-4">{success}</p>
        <Link
          href="/login"
          className="text-verdigris hover:underline font-mono text-xs font-medium"
        >
          Proceed to sign in →
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="text-center mb-6">
        <h1 className="font-serif text-2xl font-bold text-ink mb-1">
          Register Atlas Account
        </h1>
        <p className="text-ink-muted text-xs font-mono">
          Begin mapping and logging your professional connections
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded bg-rust/10 border border-rust/30 text-rust font-mono text-xs">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 font-mono text-xs">
        <div>
          <label
            htmlFor="signup-email"
            className="block text-ink-muted mb-1"
          >
            EMAIL ADDRESS
          </label>
          <input
            id="signup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field py-2 text-xs font-mono"
            placeholder="surveyor@domain.com"
            required
            autoComplete="email"
          />
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="block text-ink-muted mb-1"
          >
            PASSWORD (MIN 8 CHARS)
          </label>
          <input
            id="signup-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-field py-2 text-xs font-mono"
            placeholder="••••••••"
            required
            minLength={8}
            autoComplete="new-password"
          />
        </div>

        <div>
          <label
            htmlFor="signup-confirm"
            className="block text-ink-muted mb-1"
          >
            CONFIRM PASSWORD
          </label>
          <input
            id="signup-confirm"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="input-field py-2 text-xs font-mono"
            placeholder="••••••••"
            required
            minLength={8}
            autoComplete="new-password"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary w-full py-2.5 text-xs font-mono"
          id="signup-submit"
        >
          {isSubmitting ? "Creating account..." : "Register account"}
        </button>
      </form>

      <div className="mt-6 text-center text-xs font-mono text-ink-muted border-t border-rule pt-4">
        Already registered?{" "}
        <Link
          href="/login"
          className="text-verdigris hover:underline font-semibold"
          id="login-link"
        >
          Sign in
        </Link>
      </div>
    </>
  );
}
