import { signInAction } from "@/lib/auth/signinActions";
import type { SignInInput, SignInResult } from "./types";

/**
 * Sign in to an existing Halo account. Rate limits and CAPTCHA run on the server.
 */
export async function signIn(input: SignInInput): Promise<SignInResult> {
  return signInAction(input);
}
