"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { enterDemoModeAction } from "@/app/login/actions";

export default function LoginForm({
  nextPath,
  allowDemoMode = false,
}: {
  nextPath: string;
  allowDemoMode?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const showDemoBypass = allowDemoMode && !isSupabaseConfigured;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const safeNext = nextPath.startsWith("/admin") ? nextPath : "/admin";

  const handleSupabaseLogin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured) {
      setError(
        "Supabase keys are not configured in .env.local yet. Use 'Enter Demo Preview Mode' below to access the dashboard.",
      );
      return;
    }

    startTransition(async () => {
      const supabase = createClient();
      if (!supabase) {
        setError("Supabase client is unavailable.");
        return;
      }

      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        setError(authError.message || "Invalid email or password.");
        return;
      }

      router.replace(safeNext);
      router.refresh();
    });
  };

  const handleDemoPreview = () => {
    setError(null);
    startTransition(async () => {
      const res = await enterDemoModeAction(safeNext);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.replace(res.redirectTo);
      router.refresh();
    });
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-cream px-5 py-10">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Return to Public Storefront
        </Link>
      </div>

      <main className="mx-auto my-10 w-full max-w-md">
        <div className="border border-line bg-card p-8 sm:p-10">
          <div className="border-b border-line pb-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-brass">
              Operations Console &middot; Dilsukhnagar
            </p>
            <h1 className="mt-2 font-serif text-3xl font-medium text-ink sm:text-4xl">
              Priya&rsquo;s Kitchen
            </h1>
            <p className="mt-1 text-xs text-muted">
              By SBT &ndash; Sri Balaji Tiffins 1989 &middot; Staff Authentication
            </p>
          </div>

          {/* Demo Preview Mode Callout — hidden whenever live Supabase env vars are configured */}
          {showDemoBypass && (
            <div className="mt-6 border border-brass/35 bg-brass-tint p-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-brass"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="text-xs leading-relaxed text-ink">
                  <p className="font-semibold">Demo Preview Mode Available</p>
                  <p className="mt-1 text-muted">
                    Supabase <code className="font-mono text-[11px]">.env.local</code> credentials
                    are not set yet. Launch the interactive admin dashboard with live storefront
                    sync in one click.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={handleDemoPreview}
                className="btn btn-brass mt-4 w-full"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Opening Console...
                  </>
                ) : (
                  <>
                    Enter Demo Preview Mode
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          )}

          {/* Supabase Auth Form */}
          <form onSubmit={handleSupabaseLogin} className="mt-6 space-y-5" noValidate>
            <div>
              <label htmlFor="admin-email" className="label">
                Staff Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@priyaskitchen.in"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="label">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="field pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-subtle hover:text-ink"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                className="border border-red-900/30 bg-red-950/[0.04] px-3.5 py-2.5 text-xs font-medium text-red-900"
                role="alert"
              >
                {error}
              </div>
            )}

            <button type="submit" disabled={isPending} className="btn btn-primary w-full">
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing In...
                </>
              ) : (
                <>
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign In with Supabase
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      <p className="text-center text-xs text-subtle">
        Restricted access &middot; Authorized management of Priya&rsquo;s Kitchen only
      </p>
    </div>
  );
}
