
"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Tractor } from "lucide-react";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { Turnstile } from "@marsidev/react-turnstile";
import { createClient } from "@/lib/supabase/client";
import { T, useLang } from "@/lib/i18n";

const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export default function LoginPage() {
  const { t } = useLang();
  const router = useRouter();

  const turnstileRef = useRef<TurnstileInstance>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function resetCaptcha() {
    setCaptchaToken(null);
    turnstileRef.current?.reset();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");

    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    if (!turnstileSiteKey) {
      setError("Security verification is not configured.");
      return;
    }

    if (!captchaToken) {
      setError("Please complete the security verification.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
          options: {
            captchaToken,
          },
        });

      if (loginError) {
        if (loginError.status === 429) {
          setError(
            "Too many login attempts. Please wait before trying again."
          );
        } else if (loginError.code === "captcha_failed") {
          setError(
            "Security verification failed. Please try again."
          );
        } else {
          setError("Invalid email or password.");
        }

        return;
      }

      if (!data.user) {
        setError("Invalid email or password.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, account_status")
        .eq("id", data.user.id)
        .single();

      if (profileError || !profile) {
        await supabase.auth.signOut({ scope: "local" });
        setError("Unable to load your account profile.");
        return;
      }

      if (profile.account_status !== "active") {
        await supabase.auth.signOut({ scope: "local" });
        setError("Your account is currently unavailable.");
        return;
      }

      const dashboardRoutes = {
        farmer: "/dashboard/farmer",
        owner: "/dashboard/owner",
        admin: "/dashboard/admin",
      } as const;

      type DashboardRole = keyof typeof dashboardRoutes;

      const role = profile.role as unknown;

      if (
        typeof role !== "string" ||
        !["farmer", "owner", "admin"].includes(role)
      ) {
        await supabase.auth.signOut({ scope: "local" });
        setError("Invalid account role.");
        return;
      }

      const destination = dashboardRoutes[role as DashboardRole];
      router.replace(destination);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      resetCaptcha();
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
          <Tractor className="h-6 w-6" /> AgRent
        </Link>

        <h1 className="text-center text-2xl font-semibold text-gray-900">
          <T k="Welcome back" />
        </h1>

        <p className="mt-1 text-center text-sm text-gray-500">
          <T k="Log in to your account" />
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4"
          noValidate
        >
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              <T k="Email" />
            </label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("you@example.com")}
              disabled={loading}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 caret-gray-900 outline-none placeholder:text-gray-300 focus:border-green-600 focus:ring-2 focus:ring-green-600/20 disabled:opacity-60"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="password"
                className="text-sm font-medium text-gray-700"
              >
                <T k="Password" />
              </label>

              <Link
                href="/forgot-password"
                className="text-xs text-green-700 hover:underline"
              >
                <T k="Forgot password?" />
              </Link>
            </div>

            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Enter your password")}
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 pr-10 text-sm text-gray-900 caret-gray-900 outline-none placeholder:text-gray-300 focus:border-green-600 focus:ring-2 focus:ring-green-600/20 disabled:opacity-60"
              />

              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-gray-400 hover:text-gray-600"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex justify-center">
            {turnstileSiteKey ? (
              <Turnstile
                ref={turnstileRef}
                siteKey={turnstileSiteKey}
                options={{
                  theme: "light",
                  size: "flexible",
                }}
                onSuccess={(token) => {
                  setCaptchaToken(token);
                }}
                onExpire={() => {
                  setCaptchaToken(null);
                }}
                onError={() => {
                  setCaptchaToken(null);
                  setError(
                    t("Security verification failed. Please try again.")
                  );
                }}
              />
            ) : (
              <p role="alert" className="text-sm text-red-600">
                <T k="Security verification is not configured. Please contact support." />
              </p>
            )}
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              <T k={String(error)} />
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !turnstileSiteKey}
            className="w-full rounded-lg bg-green-700 py-2.5 text-sm font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? t("Logging in…") : t("Log in")}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-gray-400">
          <span className="h-px flex-1 bg-gray-200" />
          <T k="or" />
          <span className="h-px flex-1 bg-gray-200" />
        </div>

        <button
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <T k="Continue with Google" />
        </button>

        <p className="mt-6 text-center text-sm text-gray-500">
          <T k="Don’t have an account?" />{" "}
          <Link
            href="/register"
            className="font-medium text-green-700 hover:underline"
          >
            <T k="Sign up" />
          </Link>
        </p>
      </div>
    </main>
  );
}
