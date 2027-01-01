"use server";

import { cookies } from "next/headers";
import { findAuthUserById } from "./findAuthUser";
import {
  PENDING_SIGNUP_COOKIE,
  decodePendingSignupCookie,
  encodePendingSignupCookie,
  pendingSignupCookieOptions,
} from "./pendingSignupCookie";

export type PendingSignupState = {
  userId: string;
  email: string;
  professional: boolean;
};

export async function rememberPendingSignup(input: {
  userId: string;
  email: string;
  professional?: boolean;
}): Promise<void> {
  const encoded = encodePendingSignupCookie({
    userId: input.userId,
    email: input.email,
    professional: Boolean(input.professional),
  });
  if (!encoded) return;
  const store = await cookies();
  store.set(PENDING_SIGNUP_COOKIE, encoded, pendingSignupCookieOptions());
}

export async function clearPendingSignup(): Promise<void> {
  const store = await cookies();
  store.set(PENDING_SIGNUP_COOKIE, "", {
    ...pendingSignupCookieOptions(),
    maxAge: 0,
  });
}

export async function readPendingSignup(): Promise<PendingSignupState | null> {
  const store = await cookies();
  const payload = decodePendingSignupCookie(
    store.get(PENDING_SIGNUP_COOKIE)?.value,
  );
  if (!payload) return null;

  const user = await findAuthUserById(payload.userId);
  if (!user || user.confirmed) return null;
  return {
    userId: user.id,
    email: user.email || payload.email,
    professional: user.professional || payload.professional,
  };
}

export async function clearPendingSignupAction(): Promise<void> {
  await clearPendingSignup();
}
