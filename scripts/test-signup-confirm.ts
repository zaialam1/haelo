/** Run: npx tsx scripts/test-signup-confirm.ts */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  decodePendingSignupCookie,
  encodePendingSignupCookie,
} from "../src/lib/auth/pendingSignupCookie";
import {
  SIGNUP_CONFIRM_TTL_MS,
  createSignupConfirmToken,
  signupConfirmExpired,
  signupConfirmTokenMatches,
} from "../src/lib/auth/signupConfirmToken";

process.env.ELIGIBILITY_COOKIE_SECRET ||= "test-pending-signup-secret";

const issued = createSignupConfirmToken(5_000);
assert.equal(SIGNUP_CONFIRM_TTL_MS, 10 * 60 * 1000);
assert.equal(signupConfirmTokenMatches(issued.token, issued.hash), true);
assert.equal(signupConfirmTokenMatches("other", issued.hash), false);
assert.equal(signupConfirmExpired(issued.expiresAt, 5_000 + SIGNUP_CONFIRM_TTL_MS - 1), false);
assert.equal(signupConfirmExpired(issued.expiresAt, 5_000 + SIGNUP_CONFIRM_TTL_MS), true);

const encoded = encodePendingSignupCookie({
  userId: "user-1",
  email: "Teen@Example.com",
  professional: false,
});
assert.ok(encoded);
const decoded = decodePendingSignupCookie(encoded);
assert.equal(decoded?.userId, "user-1");
assert.equal(decoded?.email, "teen@example.com");
assert.equal(decodePendingSignupCookie("tampered.cookie"), null);

const loginPage = readFileSync("src/app/login/page.tsx", "utf8");
const signupPage = readFileSync("src/app/signup/page.tsx", "utf8");
const proxy = readFileSync("src/lib/supabase/proxy.ts", "utf8");
const panel = readFileSync("src/components/auth/VerifyEmailPanel.tsx", "utf8");
assert.match(loginPage, /VerifyEmailPanel/);
assert.match(signupPage, /VerifyEmailPanel/);
assert.match(proxy, /PENDING_SIGNUP_COOKIE/);
assert.match(proxy, /pendingSignup/);
assert.match(panel, /Verify your email first/);
assert.match(panel, /Resend email/);
assert.match(panel, /10 minutes/);

console.log("signup confirm tests passed");
