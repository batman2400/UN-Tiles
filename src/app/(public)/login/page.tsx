"use client";

import { useState, FormEvent, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, ArrowRight, CheckCircle } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { useAuth } from "@/context/AuthContext";
import { getSafeNextPath } from "@/lib/safeNextPath";
import { createClient } from "@/utils/supabase/client";

const ALLOWLISTED_AUTH_ERRORS: Record<string, string> = {
  oauth_failed: "Google sign-in could not be completed. Please try again.",
};

function LoginSkeleton() {
  return (
    <section className="min-h-[calc(100svh-6rem)] flex items-center justify-center bg-surface px-4 sm:px-6 pt-28 sm:pt-32 pb-16">
      <div className="w-full max-w-md bg-surface-container-lowest rounded-3xl border border-outline/20 p-6 sm:p-10 md:p-12 space-y-6 animate-pulse">
        <div className="h-8 w-36 mx-auto rounded bg-surface-container" />
        <div className="h-12 w-full rounded-xl bg-surface-container" />
        <div className="h-10 w-full rounded bg-surface-container" />
        <div className="h-10 w-full rounded bg-surface-container" />
        <div className="h-12 w-full rounded-xl bg-surface-container" />
      </div>
    </section>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = getSafeNextPath(searchParams.get("next"));
  const authErrorCode = searchParams.get("error") ?? "";
  const { login, loginWithGoogle, user, isLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(ALLOWLISTED_AUTH_ERRORS[authErrorCode] || "");

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSending, setResetSending] = useState(false);
  const [resetSuccess, setResetSuccess] = useState("");

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(next);
    }
  }, [user, isLoading, router, next]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");
    setResetSuccess("");
    setIsSubmitting(true);

    const result = await login(email.trim(), password);
    if (!result.success) {
      setError(result.error || "Login failed.");
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isSubmitting) return;
    setError("");
    setResetSuccess("");
    setIsSubmitting(true);
    const result = await loginWithGoogle(next);
    if (!result.success) {
      setError(result.error || "Google login failed.");
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    const targetEmail = resetEmail.trim() || email.trim();
    if (!targetEmail) {
      setError("Enter your email address to receive a password reset link.");
      return;
    }
    setError("");
    setResetSuccess("");
    setResetSending(true);
    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (resetError) {
        setError(resetError.message);
      } else {
        setResetSuccess("If an account exists for that email, a password reset link has been sent.");
        setShowReset(false);
      }
    } catch {
      setError("Could not send password reset email right now.");
    } finally {
      setResetSending(false);
    }
  };

  const registerHref =
    next === "/profile" ? "/register" : `/register?next=${encodeURIComponent(next)}`;

  return (
    <section className="min-h-[calc(100svh-6rem)] flex items-center justify-center bg-surface px-4 sm:px-6 pt-28 sm:pt-32 pb-16">
      <div className="w-full max-w-md motion-fade-up">
        <div className="bg-surface-container-lowest rounded-3xl border border-outline/20 p-6 sm:p-10 md:p-12 ambient-glow">
          {/* Header */}
          <div className="text-center mb-10">
            <h1 className="text-3xl font-display font-semibold tracking-tight text-on-surface mb-3">
              UN Tiles
            </h1>
            <p className="text-sm text-on-surface-variant">
              Sign in to your account
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div role="alert" className="mb-6 bg-[#9f403d]/8 border-l-2 border-[#9f403d] px-5 py-4 motion-fade-up">
              <p className="text-sm text-[#9f403d]">{error}</p>
            </div>
          )}

          {/* Reset Confirmation */}
          {resetSuccess && (
            <div role="status" className="mb-6 bg-emerald-50 border-l-2 border-emerald-700 px-5 py-4 flex items-start gap-3">
              <CheckCircle className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" aria-hidden="true" />
              <p className="text-sm text-emerald-800">{resetSuccess}</p>
            </div>
          )}

          {/* Form */}
          <div className="space-y-8">
            <button
              type="button"
              disabled={isLoading || isSubmitting}
              onClick={handleGoogleLogin}
              className="w-full flex items-center justify-center gap-3 bg-surface border border-outline hover:bg-surface-container-highest py-4 rounded-xl text-sm font-semibold text-on-surface uppercase tracking-widest transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <FcGoogle className="w-5 h-5" aria-hidden="true" />
              Sign In with Google
            </button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-outline" />
              </div>
              <div className="relative flex justify-center text-xs uppercase tracking-widest">
                <span className="bg-surface-container-lowest px-2 text-on-surface-variant">Or continue with</span>
              </div>
            </div>

            {showReset ? (
              <form onSubmit={handlePasswordReset} className="space-y-6">
                <div className="space-y-2">
                  <label htmlFor="reset-email" className="block text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                    Account Email
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                    placeholder="you@example.com"
                    className="w-full bg-transparent border-b border-outline py-3 text-on-surface placeholder:text-outline-variant outline-none form-field-animate focus:border-b-2 focus:border-primary focus:bg-surface-container-highest/40 transition-colors"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="submit"
                    disabled={resetSending}
                    className="flex-1 kinetic-button bg-primary hover:bg-primary-dim text-on-primary py-3.5 rounded-xl text-xs font-semibold uppercase tracking-widest transition-colors disabled:opacity-60"
                  >
                    {resetSending ? "Sending..." : "Send Reset Link"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReset(false)}
                    className="px-4 py-3.5 rounded-xl border border-outline/40 text-xs font-semibold uppercase tracking-widest text-on-surface-variant hover:text-on-surface"
                  >
                    Back
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-7">
                <div className="space-y-2">
                  <label htmlFor="login-email" className="block text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="you@example.com"
                    className="w-full bg-transparent border-b border-outline py-3 text-on-surface placeholder:text-outline-variant outline-none form-field-animate focus:border-b-2 focus:border-primary focus:bg-surface-container-highest/40 transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetEmail(email);
                        setError("");
                        setShowReset(true);
                      }}
                      className="text-xs font-medium text-primary hover:text-primary-dim transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="w-full bg-transparent border-b border-outline py-3 pr-10 text-on-surface placeholder:text-outline-variant outline-none form-field-animate focus:border-b-2 focus:border-primary focus:bg-surface-container-highest/40 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-0 top-1/2 -translate-y-1/2 min-h-11 min-w-11 -mr-2 inline-flex items-center justify-center text-outline hover:text-on-surface transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || isSubmitting}
                  className="w-full kinetic-button bg-primary hover:bg-primary-dim text-on-primary py-4 rounded-xl text-sm font-semibold uppercase tracking-widest transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center justify-center gap-3">
                    {isSubmitting ? "Signing in..." : "Sign In"}
                    {!isSubmitting && <ArrowRight className="w-4 h-4" />}
                  </span>
                </button>
              </form>
            )}
          </div>

          <p className="text-center text-sm text-on-surface-variant mt-10">
            Don&apos;t have an account?{" "}
            <Link href={registerHref} className="kinetic-link text-primary font-semibold hover:text-primary-dim transition-colors">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
