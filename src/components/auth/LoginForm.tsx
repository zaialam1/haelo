"use client";

import Link from "next/link";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { useOptionalPageTransition } from "@/components/transitions/PageTransitionProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { resolvePostAuthPathAction } from "@/lib/auth/postAuth";
import { safeNextPath } from "@/lib/auth/paths";
import { HaloCaptcha } from "@/components/auth/HaloCaptcha";
import { VerifyEmailPanel } from "@/components/auth/VerifyEmailPanel";
import { signIn } from "@/lib/auth/signin";
import { createClient } from "@/lib/supabase/client";

type FieldErrors = {
  email?: string;
  password?: string;
  form?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-[var(--foreground)]">
        {label}
      </label>
      {children}
      {error ? (
        <p id={errorId} className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function inputClassName(hasError: boolean) {
  return [
    "w-full rounded-2xl border-2 bg-[var(--surface)] px-4 py-3 text-[0.9375rem] text-[var(--foreground)] outline-none transition-colors",
    "placeholder:text-[var(--placeholder)]",
    "focus-visible:border-[var(--violet)] focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--violet)_25%,transparent)]",
    hasError
      ? "border-[#E8A0A0]"
      : "border-[var(--surface-border)]",
  ].join(" ");
}

export function LoginForm() {
  const router = useRouter();
  const transition = useOptionalPageTransition();
  const searchParams = useSearchParams();
  const formId = useId();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [checkEmail, setCheckEmail] = useState(false);

  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;
  const nextPath = searchParams.get("next");
  const signupHref = nextPath
    ? `/signup?next=${encodeURIComponent(nextPath)}`
    : "/signup";
  const cameFromApp = Boolean(nextPath && nextPath.startsWith("/"));

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!email.trim()) next.email = "Enter your email.";
    else if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email.";
    if (!password) next.password = "Enter your password.";
    return next;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setErrors({});

    try {
      const result = await signIn({
        email: email.trim(),
        password,
        captchaToken,
      });

      if (!result.ok) {
        if (result.code === "email_not_confirmed") {
          setCheckEmail(true);
          return;
        }
        if (result.code === "invalid_email") {
          setErrors({ email: result.message });
        } else if (result.code === "invalid_credentials") {
          setErrors({ form: result.message });
        } else {
          setErrors({ form: result.message });
        }
        setCaptchaReset((n) => n + 1);
        setCaptchaToken("");
        return;
      }

      let next = safeNextPath(searchParams.get("next"), "/home");
      try {
        next = await resolvePostAuthPathAction(
          searchParams.get("next"),
          "/home",
        );
      } catch {
        // Session is already created. Keep going instead of showing a false login error.
      }
      if (transition) {
        await transition.navigate({ href: next, variant: "fade" });
      } else {
        router.push(next);
      }
    } catch {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session) {
          router.push(safeNextPath(searchParams.get("next"), "/home"));
          return;
        }
      } catch {
        // Fall through to the generic error.
      }
      setErrors({
        form: "Something went wrong. Try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (checkEmail) {
    return <VerifyEmailPanel email={email.trim().toLowerCase()} />;
  }

  return (
    <form
      className="flex flex-col gap-5"
      method="post"
      onSubmit={onSubmit}
      noValidate
    >
      <div>
        <h1
          className="font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight text-[var(--foreground)] sm:text-[2rem]"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
            letterSpacing: "-0.015em",
          }}
        >
          Welcome back
        </h1>
      </div>

      {errors.form ? (
        <p
          className="rounded-2xl border-2 px-4 py-3 text-sm"
          style={{
            borderColor: "color-mix(in srgb, var(--danger) 35%, transparent)",
            backgroundColor: "color-mix(in srgb, var(--danger) 8%, var(--background))",
            color: "var(--danger)",
          }}
          role="alert"
        >
          {errors.form}
        </p>
      ) : null}

      <Field id={emailId} label="Email" error={errors.email}>
        <input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? `${emailId}-error` : undefined}
          className={inputClassName(Boolean(errors.email))}
          disabled={submitting}
        />
      </Field>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <label
            htmlFor={passwordId}
            className="text-sm font-semibold text-[var(--foreground)]"
          >
            Password
          </label>
          <Link
            href="/forgot-password"
            className="halo-btn text-xs font-medium text-[var(--violet)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input
            id={passwordId}
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? `${passwordId}-error` : undefined
            }
            className={`${inputClassName(Boolean(errors.password))} pr-24`}
            disabled={submitting}
          />
          <button
            type="button"
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full px-2 py-1 text-xs font-semibold text-[var(--violet)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {errors.password ? (
          <p id={`${passwordId}-error`} className="text-sm text-[var(--danger)]" role="alert">
            {errors.password}
          </p>
        ) : null}
      </div>

      <HaloCaptcha onToken={setCaptchaToken} resetId={captchaReset} />

      <button
        type="submit"
        disabled={submitting}
        className="mt-1 inline-flex w-full items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-[0.9375rem] font-semibold text-[var(--on-violet)] shadow-[0_10px_28px_color-mix(in_srgb,var(--violet)_30%,transparent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
      >
        {submitting ? "Logging in…" : "Log in"}
      </button>

      {cameFromApp ? (
        <TransitionLink
          href={signupHref}
          variant="fade"
          className="inline-flex w-full items-center justify-center rounded-full border-2 border-[var(--violet)] bg-[color-mix(in_srgb,var(--rose)_20%,var(--background))] px-6 py-3.5 text-[0.9375rem] font-semibold text-[var(--violet)] transition-colors hover:bg-[color-mix(in_srgb,var(--rose)_35%,var(--background))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          New here? Create an account
        </TransitionLink>
      ) : (
        <p className="text-center text-sm text-[var(--foreground)]">
          Don&rsquo;t have an account?{" "}
          <TransitionLink
            href={signupHref}
            variant="fade"
            className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          >
            Create an account
          </TransitionLink>
        </p>
      )}

      <p className="text-center text-sm text-[var(--foreground-muted)]">
        <TransitionLink
          href="/login/professional"
          variant="fade"
          className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          Professional login
        </TransitionLink>
      </p>
    </form>
  );
}
