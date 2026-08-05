"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="text-center mb-6">
        <h1 className="font-serif text-2xl font-bold text-ink mb-1">
          Access Field Register
        </h1>
        <p className="text-ink-muted text-xs font-mono">
          Enter credentials to access your connection atlas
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
            htmlFor="login-email"
            className="block text-ink-muted mb-1"
          >
            EMAIL ADDRESS
          </label>
          <input
            id="login-email"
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
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="login-password"
              className="block text-ink-muted"
            >
              PASSWORD
            </label>
            <Link
              href="/forgot-password"
              className="text-verdigris hover:underline"
              id="forgot-password-link"
            >
              Reset?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-field py-2 text-xs font-mono"
            placeholder="••••••••"
            required
            autoComplete="current-password"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary w-full py-2.5 text-xs font-mono"
          id="login-submit"
        >
          {isSubmitting ? "Authenticating..." : "Sign in to atlas"}
        </button>
      </form>

      <div className="mt-6 text-center text-xs font-mono text-ink-muted border-t border-rule pt-4">
        Need an account?{" "}
        <Link
          href="/signup"
          className="text-verdigris hover:underline font-semibold"
          id="signup-link"
        >
          Register atlas account
        </Link>
      </div>
    </>
  );
}
