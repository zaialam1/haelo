/**
 * Offline youth-safety checks: age bands, distress expansion, analytics gate.
 */
import assert from "node:assert/strict";
import { ageBandFromBirth, isPracticeEligibleStatus } from "../src/lib/eligibility/age";
import { assessTranscriptDistress } from "../src/lib/safety/distress";
import { posthogKey, sanitizeAnalyticsProps } from "../src/lib/analytics/events";
import { safetyIdentifierForUser } from "../src/lib/openaiSafety";

console.log("youth-safety tests…");

{
  const now = new Date("2026-12-27T00:00:00Z");
  assert.equal(ageBandFromBirth(2014, 1, now), "under_13");
  assert.equal(ageBandFromBirth(2013, 12, now), "13_17");
  assert.equal(ageBandFromBirth(2008, 12, now), "18_plus");
  assert.equal(ageBandFromBirth(2008, 1, now), "18_plus");
  assert.equal(isPracticeEligibleStatus("cleared_18_plus"), true);
  assert.equal(isPracticeEligibleStatus("awaiting_parent"), false);
}

{
  assert.equal(assessTranscriptDistress("I want to kill myself").flagged, true);
  assert.equal(assessTranscriptDistress("I am not safe at home").flagged, true);
  assert.equal(
    assessTranscriptDistress("This homework is going to kill me").flagged,
    false,
  );
}

{
  const clean = sanitizeAnalyticsProps({
    sessionId: "abc",
    query: "I feel left out",
    transcript: "secret",
    email: "teen@example.com",
  });
  assert.equal(clean.sessionId, "abc");
  assert.equal("query" in clean, false);
  assert.equal("transcript" in clean, false);
  assert.equal("email" in clean, false);
}

{
  const previous = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED;
  delete process.env.NEXT_PUBLIC_ANALYTICS_ENABLED;
  process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test";
  assert.equal(posthogKey(), null);
  process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = "true";
  assert.equal(posthogKey(), "phc_test");
  if (previous === undefined) delete process.env.NEXT_PUBLIC_ANALYTICS_ENABLED;
  else process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = previous;
}

{
  const id = safetyIdentifierForUser("user-123");
  assert.equal(id.length, 64);
  assert.notEqual(id, "user-123");
}

console.log("youth-safety tests passed");
