"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff, User } from "lucide-react";

import { HeritageAuthCard } from "@/components/auth/heritage-auth-shell";
import { BusyButton } from "@/components/shared/busy-button";
import { learnerLoginBlockMessage } from "@/lib/auth/account-approval";
import {
  ADMIN_HOME_ROUTE,
  AUTH_LOGIN_ROUTE,
} from "@/lib/auth/routes";
import { resolvePostLoginPath } from "@/lib/auth/post-login";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { UserRole } from "@/types/database";

export type LoginFormVariant = "learner" | "admin";

interface LoginFormProps {
  variant?: LoginFormVariant;
  title?: string;
  description?: string;
}

function safeNextPath(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return null;
  }

  return value;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return "Unable to sign in right now. Please try again.";
}

export function LoginForm({
  variant = "learner",
  title,
  description,
}: LoginFormProps) {
  const isAdmin = variant === "admin";
  const resolvedTitle =
    title ?? (isAdmin ? "Admin sign in" : "Welcome back");
  const resolvedDescription =
    description ??
    (isAdmin
      ? "Sign in with your administrator account to manage Suguidanon content."
      : "Sign in to continue your Suguidanon learning journey.");

  const searchParams = useSearchParams();
  const requestedNext = safeNextPath(searchParams.get("next"));
  const notice = searchParams.get("notice");
  const noticeMessage = isAdmin
    ? null
    : notice === "rejected" || notice === "pending"
      ? learnerLoginBlockMessage(notice)
      : null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const normalizedEmail = email.trim().toLowerCase();

      // Clear guest session before signing into a permanent account.
      // Ignore sign-out failures — they must not block a valid password login.
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // continue
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword(
        {
          email: normalizedEmail,
          password,
        },
      );

      if (signInError || !data.user) {
        setError(
          isAdmin
            ? "Invalid email or password."
            : "Invalid email or password. New accounts can sign in only after an administrator approves them.",
        );
        setIsLoading(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, display_name, account_status")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) {
        console.warn("Login profile lookup failed:", profileError.message);
      }

      const role = (profile?.role ?? "learner") as UserRole;
      const displayName = profile?.display_name ?? null;

      if (isAdmin && role !== "admin") {
        try {
          await supabase.auth.signOut({ scope: "local" });
        } catch {
          // continue
        }
        setError(
          "This account is not an administrator. Use the learner sign-in page instead.",
        );
        setIsLoading(false);
        return;
      }

      if (!isAdmin && role === "admin") {
        try {
          await supabase.auth.signOut({ scope: "local" });
        } catch {
          // continue
        }
        setError(
          "This sign-in is for learners only. Administrator accounts cannot use this page.",
        );
        setIsLoading(false);
        return;
      }

      if (!isAdmin && role !== "admin") {
        if (profileError || !profile) {
          try {
            await supabase.auth.signOut({ scope: "local" });
          } catch {
            // continue
          }
          setError("Unable to verify this account. Please try again.");
          setIsLoading(false);
          return;
        }

        const blocked = learnerLoginBlockMessage(profile.account_status);
        if (blocked) {
          try {
            await supabase.auth.signOut({ scope: "local" });
          } catch {
            // continue
          }
          setError(blocked);
          setIsLoading(false);
          return;
        }
      }

      let destination: string;
      if (role === "admin") {
        const next =
          requestedNext?.startsWith(ADMIN_HOME_ROUTE) &&
          !requestedNext.startsWith("/admin/login")
            ? requestedNext
            : ADMIN_HOME_ROUTE;
        destination = resolvePostLoginPath(role, next, displayName);
      } else if (requestedNext?.startsWith("/learn")) {
        destination = resolvePostLoginPath(role, requestedNext, displayName);
      } else {
        destination = "/learn/continue";
      }

      // Full navigation so session cookies are applied before app routes render.
      window.location.assign(destination);
    } catch (err) {
      console.error("Login failed:", err);
      setError(errorMessage(err));
      setIsLoading(false);
    }
  }

  return (
    <HeritageAuthCard compact>
      <div className="auth-entrance-item auth-d1 space-y-1 text-center">
        <h1 className="font-display text-xl font-semibold tracking-tight text-white drop-shadow-sm sm:text-2xl">
          {resolvedTitle}
        </h1>
        <p className="text-xs leading-snug text-white/85 sm:text-sm">
          {resolvedDescription}
        </p>
      </div>

      <div
        className="auth-entrance-item auth-d2 flex items-center gap-3"
        aria-hidden="true"
      >
        <div className="h-px flex-1 bg-white/30" />
        <div className="h-2 w-2 rotate-45 bg-sl-gold" />
        <div className="h-px flex-1 bg-white/30" />
      </div>

      <form className="auth-entrance-item auth-d3 space-y-2.5" onSubmit={handleSubmit}>
        <label className="block space-y-1 text-sm" htmlFor="email">
          <span className="font-medium text-white">Email</span>
          <span className="flex items-center gap-3 rounded-xl border border-white/40 bg-white/95 px-3 py-2 shadow-sm transition focus-within:border-sl-gold focus-within:shadow-[0_0_0_3px_rgba(209,165,58,0.25)] sm:px-4 sm:py-2.5">
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-sl-ink outline-none placeholder:text-sl-ink-muted/70"
              placeholder="Enter your email"
              disabled={isLoading}
            />
            <User
              className="h-4 w-4 shrink-0 text-sl-ink-muted"
              aria-hidden="true"
            />
          </span>
        </label>

        <label className="block space-y-1 text-sm" htmlFor="password">
          <span className="font-medium text-white">Password</span>
          <span className="flex items-center gap-3 rounded-xl border border-white/40 bg-white/95 px-3 py-2 shadow-sm transition focus-within:border-sl-gold focus-within:shadow-[0_0_0_3px_rgba(209,165,58,0.25)] sm:px-4 sm:py-2.5">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-sl-ink outline-none placeholder:text-sl-ink-muted/70"
              placeholder="Enter your password"
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="shrink-0 text-sl-ink-muted transition hover:text-sl-navy"
              aria-label={showPassword ? "Hide password" : "Show password"}
              disabled={isLoading}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </span>
        </label>

        {!error && noticeMessage ? (
          <p
            className="rounded-xl border border-sl-gold/50 bg-[rgba(7,20,40,0.45)] px-3 py-2 text-xs leading-snug text-white"
            role="status"
          >
            {noticeMessage}
          </p>
        ) : null}

        {error ? (
          <p
            className="rounded-xl border border-destructive/40 bg-destructive/15 px-3 py-2 text-xs leading-snug text-white sm:text-sm"
            role="alert"
          >
            {error}
            {isAdmin && error.includes("learner sign-in") ? (
              <>
                {" "}
                <Link
                  href={AUTH_LOGIN_ROUTE}
                  className="font-medium text-sl-gold-soft underline underline-offset-4"
                >
                  Go to learner sign-in
                </Link>
              </>
            ) : null}
          </p>
        ) : null}

        <BusyButton
          type="submit"
          busy={isLoading}
          busyLabel="Signing in…"
          trailingIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
          className="sl-btn-gold w-full rounded-xl py-2.5 text-sm font-semibold shadow-md"
        >
          Sign In
        </BusyButton>
      </form>

      <p className="auth-entrance-item auth-d4 text-center text-xs text-white/75">
        <span className="opacity-80">Forgot password?</span>{" "}
        <span className="font-medium opacity-70">Coming soon</span>
      </p>

      {isAdmin ? (
        <p className="auth-entrance-item auth-d5 text-center text-xs text-white/80">
          Learner account?{" "}
          <Link
            href={AUTH_LOGIN_ROUTE}
            className="font-medium text-sl-gold-soft underline underline-offset-4"
          >
            Learner sign-in
          </Link>
        </p>
      ) : (
        <p className="auth-entrance-item auth-d5 text-center text-xs text-white/80">
          New learner?{" "}
          <Link
            href="/"
            className="font-medium text-sl-gold-soft underline underline-offset-4"
          >
            Start as guest
          </Link>
          {" · "}
          <Link
            href="/register"
            className="font-medium text-sl-gold-soft underline underline-offset-4"
          >
            Create account
          </Link>
        </p>
      )}
    </HeritageAuthCard>
  );
}
