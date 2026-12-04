
"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Tractor } from "lucide-react";
import {
  Turnstile,
  type TurnstileInstance,
} from "@marsidev/react-turnstile";
import { createClient } from "@/lib/supabase/client";

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export default function ForgotPasswordPage() {
  const turnstileRef = useRef<TurnstileInstance>(null);

  const [email, setEmail] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setSent(false);

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!captchaToken) {
      setError("Please complete the security verification.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/recovery`,
          captchaToken,
        });

      if (resetError) {
        if (resetError.status === 429) {
          setError("Too many requests. Please try again later.");
        } else if (resetError.code === "captcha_failed") {
          setError("Security verification failed. Please try again.");
        } else {
          setError("Unable to process your request. Please try again later.");
        }

        return;
      }

      setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setCaptchaToken(null);
      turnstileRef.current?.reset();
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-green-50 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <Link
          href="/"
          className="mb-6 flex items-center justify-center gap-2 text-xl font-bold text-green-800"
        >
          <Tractor className="h-6 w-6" />
          Agrent
        </Link>

        <h1 className="text-center text-2xl font-semibold text-gray-900">
          Forgot your password?
        </h1>

        <p className="mt-2 text-center text-sm text-gray-500">
          Enter your email address to request a password reset link.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Email address
            </label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              disabled={loading}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-600/20"
            />
          </div>

          <div className="flex justify-center">
            {siteKey ? (
              <Turnstile
                ref={turnstileRef}
                siteKey={siteKey}
                options={{
                  theme: "light",
                  size: "flexible",
                }}
                onSuccess={setCaptchaToken}
                onExpire={() => setCaptchaToken(null)}
                onError={() => {
                  setCaptchaToken(null);
                  setError("Security verification failed.");
                }}
              />
            ) : (
              <p role="alert" className="text-sm text-red-600">
                Security verification is not configured.
              </p>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {sent && (
            <div role="status" className="rounded-lg bg-green-50 p-4 text-sm text-green-800">
              If an account exists for this email address, a password
              reset link will be sent. Check your inbox and spam folder.
              Open the link in the same browser.
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !siteKey || !captchaToken}
            className="w-full rounded-lg bg-green-700 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        <Link
          href="/login"
          className="mt-6 block text-center text-sm font-medium text-green-700 hover:underline"
        >
          Back to Login
        </Link>
      </div>
    </main>
  );
}
