import { signUpAction } from "@/lib/auth/signupActions";
import type { SignUpInput, SignUpResult } from "./types";

/**
 * Create a Halo account. The server enforces eligibility, rate limits,
 * username checks, and CAPTCHA before talking to Supabase Auth.
 */
export async function signUp(input: SignUpInput): Promise<SignUpResult> {
  return signUpAction(input);
}
