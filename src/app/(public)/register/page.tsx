"use client";

import { useState, FormEvent, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, ArrowRight, CheckCircle } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { useAuth } from "@/context/AuthContext";
import { getSafeNextPath, loginUrlWithNext } from "@/lib/safeNextPath";

function RegisterSkeleton() {
  return (
    <section className="min-h-[calc(100svh-6rem)] flex items-center justify-center bg-surface px-4 sm:px-6 pt-24 sm:pt-28 pb-12">
      <div className="w-full max-w-lg bg-surface-container-lowest rounded-3xl border border-outline/20 p-6 sm:p-9 space-y-5 animate-pulse">
        <div className="h-8 w-44 mx-auto rounded bg-surface-container" />
        <div className="h-12 w-full rounded-xl bg-surface-container" />
        <div className="grid grid-cols-2 gap-4">
          <div className="h-10 rounded bg-surface-container" />
          <div className="h-10 rounded bg-surface-container" />
        </div>
        <div className="h-10 w-full rounded bg-surface-container" />
        <div className="h-12 w-full rounded-xl bg-surface-container" />
      </div>
    </section>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<RegisterSkeleton />}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = getSafeNextPath(searchParams.get("next"));
  const { register, loginWithGoogle, user, isLoading } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Redirect if already logged in
  useEffect(() => {
    if (!isLoading && user) {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
      router.replace(next);
    }
  }, [user, isLoading, router, next]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedFirst || !trimmedLast) {
      setError("Please enter your first and last name.");
      return;
    }
    if (!trimmedEmail) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please try again.");
      return;
    }

    setIsSubmitting(true);

    const callbackQuery = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
    const result = await register({
      firstName: trimmedFirst,
      lastName: trimmedLast,
      email: trimmedEmail,
      phone: "",
      password,
      emailRedirectTo: `${window.location.origin}/auth/callback${callbackQuery}`,
    });

    if (result.success) {
      setSuccess(true);
      if (!result.hasSession) {
        redirectTimerRef.current = window.setTimeout(() => {
          router.replace(loginUrlWithNext(next));
        }, 5000);
      }
    } else {
      setError(result.error || "Registration failed.");
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (isSubmitting) return;
    setError("");
    setIsSubmitting(true);
    const result = await loginWithGoogle(next);
    if (!result.success) {
      setError(result.error || "Google login failed.");
      setIsSubmitting(false);
    }
  };

  return (
    <section className="min-h-[calc(100svh-6rem)] flex items-center justify-center bg-surface px-4 sm:px-6 pt-24 sm:pt-28 pb-12">
      <div className="w-full max-w-lg motion-fade-up">
        <div className="bg-surface-container-lowest rounded-3xl border border-outline/20 p-6 sm:p-9 ambient-glow">
          {/* Header */}
          <div className="text-center mb-7">
            <h1 className="text-3xl font-display font-semibold tracking-tight text-on-surface mb-2">
              Create Account
            </h1>
            <p className="text-sm text-on-surface-variant">
              Join UN Tiles for exclusive collections
            </p>
          </div>

          {/* Success Message */}
          {success && (
            <div role="status" className="mb-6 bg-primary/5 border-l-2 border-primary px-5 py-4 motion-fade-up">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-primary flex-shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-on-surface">Account created successfully!</p>
                  <p className="text-sm text-on-surface-variant">We&apos;ve sent a verification link to your email. Please verify your email before signing in.</p>
                  <p className="text-xs text-on-surface-variant/70 italic pt-2">Redirecting to login...</p>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div role="alert" className="mb-6 bg-[#9f403d]/8 border-l-2 border-[#9f403d] px-5 py-4 motion-fade-up">
              <p className="text-sm text-[#9f403d]">{error}</p>
            </div>
          )}

          {/* Form */}
          {!success && (
            <div className="space-y-5">
              <button
                type="button"
                disabled={isLoading || isSubmitting}
                onClick={handleGoogleSignUp}
                className="w-full flex items-center justify-center gap-3 bg-surface border border-outline hover:bg-surface-container-highest py-3.5 rounded-xl text-sm font-semibold text-on-surface uppercase tracking-widest transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <FcGoogle className="w-5 h-5" aria-hidden="true" />
                Sign Up with Google
              </button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-outline" />
                </div>
                <div className="relative flex justify-center text-xs uppercase tracking-widest">
                  <span className="bg-surface-container-lowest px-2 text-on-surface-variant">Or continue with email</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div className="space-y-1.5">
                    <label htmlFor="register-first-name" className="block text-xs font-semibold uppercase tracking-widest text-on-surface-variant">First Name</label>
                    <input
                      id="register-first-name"
                      type="text"
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required
                      placeholder="John"
                      className="w-full bg-transparent border-b border-outline py-2.5 text-on-surface placeholder:text-outline-variant outline-none form-field-animate focus:border-b-2 focus:border-primary focus:bg-surface-container-highest/40 transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="register-last-name" className="block text-xs font-semibold uppercase tracking-widest text-on-surface-variant">Last Name</label>
                    <input
                      id="register-last-name"
                      type="text"
                      autoComplete="family-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      required
                      placeholder="Doe"
                      className="w-full bg-transparent border-b border-outline py-2.5 text-on-surface placeholder:text-outline-variant outline-none form-field-animate focus:border-b-2 focus:border-primary focus:bg-surface-container-highest/40 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="register-email" className="block text-xs font-semibold uppercase tracking-widest text-on-surface-variant">Email Address</label>
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="you@example.com"
                    className="w-full bg-transparent border-b border-outline py-2.5 text-on-surface placeholder:text-outline-variant outline-none form-field-animate focus:border-b-2 focus:border-primary focus:bg-surface-container-highest/40 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="register-password" className="block text-xs font-semibold uppercase tracking-widest text-on-surface-variant">Password</label>
                  <div className="relative">
                    <input
                      id="register-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="Minimum 8 characters"
                      className="w-full bg-transparent border-b border-outline py-2.5 pr-10 text-on-surface placeholder:text-outline-variant outline-none form-field-animate focus:border-b-2 focus:border-primary focus:bg-surface-container-highest/40 transition-colors"
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-0 top-1/2 -translate-y-1/2 min-h-11 min-w-11 -mr-2 inline-flex items-center justify-center text-outline hover:text-on-surface transition-colors">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="register-confirm-password" className="block text-xs font-semibold uppercase tracking-widest text-on-surface-variant">Confirm Password</label>
                  <div className="relative">
                    <input
                      id="register-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      placeholder="Re-enter your password"
                      className="w-full bg-transparent border-b border-outline py-2.5 pr-10 text-on-surface placeholder:text-outline-variant outline-none form-field-animate focus:border-b-2 focus:border-primary focus:bg-surface-container-highest/40 transition-colors"
                    />
                    <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? "Hide password" : "Show password"} className="absolute right-0 top-1/2 -translate-y-1/2 min-h-11 min-w-11 -mr-2 inline-flex items-center justify-center text-outline hover:text-on-surface transition-colors">
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || isSubmitting}
                  className="w-full kinetic-button bg-primary hover:bg-primary-dim text-on-primary py-3.5 rounded-xl text-sm font-semibold uppercase tracking-widest transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center justify-center gap-3">
                    {isSubmitting ? "Creating Account..." : "Create Account"}
                    {!isSubmitting && <ArrowRight className="w-4 h-4" />}
                  </span>
                </button>
              </form>
            </div>
          )}

          <p className="text-center text-sm text-on-surface-variant mt-7">
            Already have an account?{" "}
            <Link href={loginUrlWithNext(next)} className="kinetic-link text-primary font-semibold hover:text-primary-dim transition-colors">Log in</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
