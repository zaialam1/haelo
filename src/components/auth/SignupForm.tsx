"use client";

import { DISPLAY_NAME_MAX } from "@/lib/auth/displayName";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { useOptionalPageTransition } from "@/components/transitions/PageTransitionProvider";
import { HaloCaptcha } from "@/components/auth/HaloCaptcha";
import { HaloUsernameField } from "@/components/auth/HaloUsernameField";
import { useRouter } from "next/navigation";
import { useCallback, useId, useState } from "react";
import { signIn } from "@/lib/auth/signin";
import { signUp } from "@/lib/auth/signup";
import { createClient } from "@/lib/supabase/client";
import { validateUsername } from "@/lib/profiles/username";
import type { UsernameAvailabilityStatus } from "@/lib/profiles/username";

type FieldErrors = {
  firstName?: string;
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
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

export function SignupForm({ notice }: { notice?: React.ReactNode } = {}) {
  const router = useRouter();
  const transition = useOptionalPageTransition();
  const formId = useId();

  const [firstName, setFirstName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameAvailability, setUsernameAvailability] =
    useState<UsernameAvailabilityStatus>("idle");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);

  const onAvailabilityChange = useCallback(
    (status: UsernameAvailabilityStatus) => {
      setUsernameAvailability(status);
    },
    [],
  );

  const firstNameId = `${formId}-first-name`;
  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;
  const confirmId = `${formId}-confirm`;

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    const usernameParsed = validateUsername(username);
    if (!usernameParsed.ok) next.username = usernameParsed.message;
    else if (usernameAvailability === "taken")
      next.username = "That Halo name is already taken.";
    else if (usernameAvailability === "reserved")
      next.username = "That Halo name isn’t available.";
    else if (
      usernameAvailability !== "available" &&
      usernameAvailability !== "idle"
    ) {
      if (usernameAvailability === "checking") {
        next.username = "Still checking that Halo name…";
      } else if (usernameAvailability === "invalid") {
        next.username =
          "Use 3 to 20 letters, numbers, or underscores. Don’t start or end with an underscore.";
      }
    }
    if (!email.trim()) next.email = "Enter your email.";
    else if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email.";
    if (!password) next.password = "Enter a password.";
    else if (password.length < 8) next.password = "Use at least 8 characters.";
    if (!confirmPassword) next.confirmPassword = "Confirm your password.";
    else if (confirmPassword !== password)
      next.confirmPassword = "Passwords don’t match.";
    return next;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    void import("@/lib/analytics/track")
      .then((m) => m.trackEvent("signup_started", { accountType: "personal" }))
      .catch(() => {});

    const usernameParsed = validateUsername(username);
    if (!usernameParsed.ok || usernameAvailability !== "available") {
      setErrors({
        username:
          usernameParsed.ok === false
            ? usernameParsed.message
            : "Choose an available Halo name.",
      });
      return;
    }

    setSubmitting(true);
    setErrors({});

    const wasGuest = await import("@/lib/guest/auth")
      .then((m) => m.peekGuestConversionFlag())
      .catch(() => false);

    // Keep the anonymous session so signUp can convert it in place and
    // preserve demo recordings under the same user_id.

    async function ensureUsernameClaimed(normalized: string): Promise<boolean> {
      const supabase = createClient();
      const { data: claimData } = await supabase.rpc("claim_username", {
        raw_username: normalized,
      });
      const payload = claimData as
        | { ok?: boolean; error?: string }
        | null;
      return Boolean(
        payload?.ok ||
          payload?.error === "already_set",
      );
    }

    function goNext() {
      // Avoid server actions right after client auth — cookie race causes
      // "An unexpected response was received from the server."
      // Username is claimed during signup; proxy sends incomplete profiles
      // to /onboarding/username if needed.
      const href = "/home";
      if (transition) {
        transition.navigate({ href, variant: "fade" });
      } else {
        router.push(href);
      }
    }

    try {

      const result = await signUp({
        firstName: firstName.trim(),
        username: usernameParsed.normalized,
        email: email.trim(),
        password,
        captchaToken,
      });

      if (!result.ok) {
        if (result.code === "email_taken") {
          // Guests keep their anonymous session — do not sign in over it,
          // or demo recordings on that guest user would be dropped.
          if (wasGuest) {
            setErrors({
              form:
                "There’s already an account with this email. Log in instead.",
            });
            return;
          }
          // Auth user often already exists from a previous partial signup attempt.
          const signedIn = await signIn({
            email: email.trim(),
            password,
            captchaToken,
          });
          if (!signedIn.ok) {
            if (signedIn.code === "email_not_confirmed") {
              setCheckEmail(true);
              return;
            }
            setErrors({
              form:
                "There’s already an account with this email. Log in instead.",
            });
            return;
          }
          await ensureUsernameClaimed(
            usernameParsed.normalized,
          );
          goNext();
          return;
        }
        if (result.code === "invalid_email") {
          setErrors({ email: result.message });
        } else if (result.code === "weak_password") {
          setErrors({ password: result.message });
        } else if (
          result.code === "username_taken" ||
          result.code === "username_reserved" ||
          result.code === "username_invalid"
        ) {
          setErrors({ username: result.message });
        } else {
          setErrors({ form: result.message });
        }
        setCaptchaReset((n) => n + 1);
        setCaptchaToken("");
        return;
      }

      function trackSignupSuccess(needsEmailConfirmation: boolean) {
        void import("@/lib/analytics/track")
          .then(async (m) => {
            m.trackEvent("signup_completed", {
              accountType: "personal",
              needsEmailConfirmation,
            });
            if (wasGuest) {
              const { consumeGuestConversionFlag } = await import(
                "@/lib/guest/auth"
              );
              consumeGuestConversionFlag();
              m.trackEvent("guest_converted", {
                accountType: "personal",
                needsEmailConfirmation,
              });
            }
          })
          .catch(() => {});
      }

      if (result.needsEmailConfirmation) {
        trackSignupSuccess(true);
        setCheckEmail(true);
        return;
      }

      trackSignupSuccess(false);
      goNext();
    } catch {
      setErrors({
        form:
          "Something went wrong. If your account was created, try logging in.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (checkEmail) {
    return (
      <div className="flex flex-col gap-5">
        <div>
          <h1
            className="font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight text-[var(--foreground)] sm:text-[2rem]"
            style={{
              fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
              letterSpacing: "-0.015em",
            }}
          >
            Check your email
          </h1>
          <p className="mt-2 text-sm text-[var(--foreground-muted)]">
            We sent a confirmation link to{" "}
            <span className="font-semibold text-[var(--foreground)]">
              {email.trim().toLowerCase()}
            </span>
            . Open it to finish.
          </p>
        </div>
        <TransitionLink
          variant="fade"
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-[0.9375rem] font-semibold text-[var(--on-violet)] shadow-[0_10px_28px_color-mix(in_srgb,var(--violet)_30%,transparent)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          Back to log in
        </TransitionLink>
      </div>
    );
  }

  const canSubmit =
    !submitting && usernameAvailability === "available";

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
          Create account
        </h1>
      </div>

      {notice}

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

      <div>
        <HaloUsernameField
          value={username}
          onChange={(value) => {
            setUsername(value);
            if (errors.username) {
              setErrors((prev) => ({ ...prev, username: undefined }));
            }
          }}
          disabled={submitting}
          onAvailabilityChange={onAvailabilityChange}
        />
        {errors.username ? (
          <p className="mt-1.5 text-sm text-[var(--danger)]" role="alert">
            {errors.username}
          </p>
        ) : null}
      </div>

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

      <Field id={passwordId} label="Password" error={errors.password}>
        <div className="relative">
          <input
            id={passwordId}
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? `${passwordId}-error` : `${passwordId}-hint`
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
        {!errors.password ? (
          <p
            id={`${passwordId}-hint`}
            className="text-xs text-[var(--foreground-muted)]"
          >
            At least 8 characters
          </p>
        ) : null}
      </Field>

      <Field
        id={confirmId}
        label="Confirm password"
        error={errors.confirmPassword}
      >
        <div className="relative">
          <input
            id={confirmId}
            name="confirmPassword"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={
              errors.confirmPassword ? `${confirmId}-error` : undefined
            }
            className={`${inputClassName(Boolean(errors.confirmPassword))} pr-24`}
            disabled={submitting}
          />
          <button
            type="button"
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full px-2 py-1 text-xs font-semibold text-[var(--violet)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            onClick={() => setShowConfirm((v) => !v)}
            aria-label={
              showConfirm ? "Hide confirm password" : "Show confirm password"
            }
          >
            {showConfirm ? "Hide" : "Show"}
          </button>
        </div>
      </Field>

      <Field id={firstNameId} label="Name or nickname (optional)">
        <input
          id={firstNameId}
          name="firstName"
          type="text"
          autoComplete="off"
          maxLength={DISPLAY_NAME_MAX}
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          aria-describedby={`${firstNameId}-hint`}
          className={inputClassName(false)}
          disabled={submitting}
        />
        <p id={`${firstNameId}-hint`} className="text-xs text-[var(--foreground-muted)]">
          It doesn’t have to be your real name. Other users won’t see it.
        </p>
      </Field>

      <HaloCaptcha onToken={setCaptchaToken} resetId={captchaReset} />

      <button
        type="submit"
        disabled={!canSubmit}
        className="mt-1 inline-flex w-full items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-[0.9375rem] font-semibold text-[var(--on-violet)] shadow-[0_10px_28px_color-mix(in_srgb,var(--violet)_30%,transparent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
      >
        {submitting ? "Creating account…" : "Create account"}
      </button>

      <p className="text-center text-xs leading-relaxed text-[var(--foreground-muted)]">
        By creating an account, you agree to the{" "}
        <TransitionLink
          variant="fade"
          href="/terms"
          className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline"
        >
          Terms
        </TransitionLink>{" "}
        and{" "}
        <TransitionLink
          variant="fade"
          href="/privacy"
          className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline"
        >
          Privacy Policy
        </TransitionLink>
        .
      </p>


      <p className="text-center text-sm text-[var(--foreground)]">
        Already have an account?{" "}
        <TransitionLink
          variant="fade"
          href="/login"
          className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          Log in
        </TransitionLink>
      </p>
    </form>
  );
}
