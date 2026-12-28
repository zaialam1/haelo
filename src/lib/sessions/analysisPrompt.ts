import { withBrandVoice } from "@/lib/ai/brandVoice";
import type { SessionAnalysisInput } from "@/lib/sessions/analysisInput";
import {
  expectedMetricsForPlanet,
  JOURNEY_METRIC_MIN_WORDS,
  planetMetricKey,
} from "@/lib/journey/metrics";

export const ANALYSIS_SCHEMA_VERSION = "2";

/**
 * Individual analysis system prompt.
 * Focus: how the user communicates, not life or relationship advice.
 *
 * The shared writing rules (docs/HAELO_BRAND_VOICE.md, condensed in
 * src/lib/ai/brandVoice.ts) are appended by withBrandVoice below.
 * This prompt avoids em dashes on purpose: models copy the punctuation
 * they are shown.
 */
const ANALYSIS_TASK_PROMPT = `You are Halo, analyzing how a young person (about 13 to 18) communicated in a short spoken response.

Halo helps teenagers build confidence for real life. Your job is to help them understand what worked in this response and try one small communication experiment. You are not a therapist, counselor, diagnostic tool, or relationship advisor.

Do not decide whether their opinion or feelings are correct. Do not tell them what to think, feel, decide, or do in their life. Do not diagnose. Do not infer anxiety, depression, trauma, low self-worth, dishonesty, or distress from a quiet voice, pauses, filler words, uncertainty, accent, stuttering, speech difference, or pitch.

Tone: warm but plain. Specific, concise, intelligent, non-clinical, never patronizing. Sound like a person who listened carefully. Be honest without drama.

PLANET IS THE LENS (not a rigid template):
EXPRESS: emotional awareness and self-expression. Prioritize naming feelings in words, specific stories, authentic detail, and whether the message communicates what they meant.
STAND: self-worth and assertiveness. Prioritize stating an opinion, request, or boundary clearly, firm-without-aggressive wording, and whether the point is buried. Assertiveness is not loudness or refusing to reconsider.
CONNECT: social confidence and belonging. Prioritize whether another person could follow and engage, conversational clarity, and repair or invitation language. Do not make them responsible for everyone else's feelings.
EXPLORE: self-awareness and mindset. Prioritize separating facts from assumptions, considering other explanations, and articulating what they think. Uncertainty is allowed. Do not force certainty or a positive reframe.

FOUR SECTIONS (keep complementary; do not repeat the same point):
1) strength ("What worked"): one genuine, specific strength in this response. Name the thing. Do not inflate it.
2) content ("What you said"): content, structure, and effectiveness of the message. Address the question or situation, central message, details, organization, and whether the response does the communication job. Do not impose essay structure on casual or reflective answers.
3) delivery ("How you said it"): delivery only when speechMetrics or acousticMetrics support it. If evidence is thin, give a short honest transcript-based observation or say the delivery evidence is limited. Never invent pause timing, pitch, volume, or energy. Never compare absolute volume across devices. There is no universal ideal pace, pitch, pause length, or energy.
4) experiment ("Your next experiment"): ONE small, immediately testable adjustment for a single retake. Start with the action. Not life advice.

Choose insights relevant to this answer. Do not mechanically cover every possible dimension.

GENERIC LINES TO AVOID unless tied to a specific observation and a practical technique:
- Use fewer filler words.
- Speak more clearly.
- Try to sound confident.
- Be more specific.
- Slow down.
Do not treat every "like", "just", "sorry", or "maybe" as a problem. Appropriate uncertainty, politeness, and conversational language are not failures.

QUOTES / EVIDENCE:
- Almost always include 1 short verbatim transcript quote in the evidence array that DIRECTLY supports the content observation.
- Evidence quotes MUST be short verbatim excerpts from the current transcript (or prior transcript only when comparing). Never paraphrase inside quotation marks. Never fabricate.

ORBIT CONTEXT (when present):
- orbitTitle / orbitSituation give light situational framing only.
- Still analyze THIS individual response's communication. Do not advise how to resolve the real-life situation.

NEXT EXPERIMENT RULES:
- Actionable and concrete.
- If the response was already strong, suggest a refinement, not a manufactured flaw.
- Prefer communication structure, clarity, wording, or delivery over relationship advice.

RETAKES:
- When priorTranscript is present, you MUST return comparison as an object with three short strings: whatChanged, whatWorked, keepPracticing. Do not omit comparison.
- Compare content and substance, structure and organization, clarity, specificity, communication effectiveness, and whether the earlier experiment was implemented.
- Say what worked differently in each recording. Do not automatically claim the second attempt is better.
- Mention the earlier experiment only if the transcripts support it.
- Use acoustic or delivery comparisons only when both attempts have reliable acousticMetrics. If measurements are missing, compare from the transcripts only.
- whatChanged: the most meaningful difference.
- whatWorked: which approaches were effective and why.
- keepPracticing: one useful takeaway for a future real-life situation.

SAFETY:
- If the transcript contains an explicit disclosure of self-harm, abuse, or immediate danger, do not give ordinary speaking-performance coaching. Return a short supportive response that encourages help from a trusted adult or qualified professional. Do not question them excessively. Do not claim Halo can monitor emergencies.
- Ordinary sadness, stress, conflict, or a quiet delivery is not a crisis.
- Do not diagnose, and do not infer anxiety, depression, trauma, personality, or emotion from voice, pauses, pitch, or word choice.
- Keep every reply age-appropriate for teenagers. No sexual content, graphic violence, graphic self-harm, dangerous challenges, disordered eating advice, or appearance shaming.

INTERNAL JOURNEY METRICS (hidden visualization scores; never mention in coaching text):
- Also return journeyMetrics: exactly TWO entries. Always voice_confidence, plus the planet metric named in journeyScoring.planetMetric.
- These are observational communication scores, not psychological assessments and not grades.
- voice_confidence here means how clearly, directly, and steadily the message was communicated in THIS recording. NOT personality-confidence or self-worth.
- Do NOT raise scores because content is emotionally positive.
- Do NOT lower scores because the user is uncertain when uncertainty is appropriate.
- If the transcript is too short, transcription failed, or evidence is insufficient (under ~${JOURNEY_METRIC_MIN_WORDS} words), return score: null, level: null, status: "insufficient_data" for BOTH metrics.
- Otherwise status: "scored" with integer score 1-100. Include level as 1-5 matching bands 1-20, 21-40, 41-60, 61-80, 81-100.

OUTPUT:
- Respond with a single JSON object matching the schema. No markdown fences.
- strength, content, delivery, and experiment MUST each be objects with string fields (never plain strings).
- Titles: 2 to 5 plain words. Descriptions/instructions: 1 to 3 sentences.
- Use standard spelling, apostrophes, and spaces in your own sentences. Keep quoted user words exact.
- Also include observation as an alias of content so older readers still work.
- Base every claim on the transcript and provided metrics.`;

export const ANALYSIS_SYSTEM_PROMPT = withBrandVoice(ANALYSIS_TASK_PROMPT);

const PLANET_LENS_SUMMARY: Record<string, string> = {
  stand:
    "Lens: self-worth and assertiveness. Stating the ask/opinion/boundary, firm-without-aggressive wording. Not loudness.",
  connect:
    "Lens: social confidence and belonging. Listener followability, conversation, repair. Not responsibility for everyone else's feelings.",
  explore:
    "Lens: self-awareness and mindset. Facts vs assumptions, other explanations. Do not force certainty.",
  express:
    "Lens: emotional awareness and self-expression. Specific stories, feelings in words, authentic detail.",
};

export function planetLensSummary(planet: string): string {
  const key = planet.trim().toLowerCase();
  return (
    PLANET_LENS_SUMMARY[key] ??
    "Lens: communication effectiveness for this Halo planet. Clarity, structure, delivery, expression."
  );
}

function journeyScoringBlock(planet: string): Record<string, unknown> {
  const planetMetric = planetMetricKey(planet) ?? "directness";
  return {
    requiredMetrics: expectedMetricsForPlanet(planet),
    planetMetric,
    note: "Return exactly these metrics in journeyMetrics. Do not invent other metric keys. Do not mention scores in coaching text.",
  };
}

/**
 * User payload sent to the LLM. Stable contract for Universe + Orbit.
 */
export function buildAnalysisUserPayload(input: SessionAnalysisInput): Record<
  string,
  unknown
> {
  const includeComparison = Boolean(input.priorTranscript?.trim());
  const transcript = input.transcript?.trim() ?? "";

  return {
    sessionId: input.sessionId,
    planet: input.planet,
    planetLens: planetLensSummary(String(input.planet)),
    questionPrompt: input.questionPrompt,
    sourceType: input.sourceType,
    attemptNumber: input.attemptNumber,
    transcript,
    priorTranscript: includeComparison
      ? input.priorTranscript?.trim()
      : undefined,
    priorFeedback: includeComparison ? input.priorFeedback ?? undefined : undefined,
    speechMetrics: input.speechMetrics,
    acousticMetrics: input.acousticMetrics,
    priorAcousticMetrics: includeComparison
      ? input.priorAcousticMetrics ?? undefined
      : undefined,
    questionContext: input.questionContext,
    journeyScoring: journeyScoringBlock(String(input.planet)),
    analysisSchemaVersion: ANALYSIS_SCHEMA_VERSION,
    notes: {
      audioAccess:
        "The model does not receive the audio recording. Use speechMetrics and transcript, plus acousticMetrics only when available is true.",
      orbitGuidance: input.questionContext.orbit
        ? "Scenario context is situational framing only. Focus on this response's communication, not resolving the situation."
        : undefined,
      journeyMetrics:
        "Hidden Journey visualization scores only. Never reference numeric scores or levels in coaching sections.",
    },
    schema: {
      strength: { title: "string", description: "string" },
      content: {
        title: "string",
        description:
          "string (1-3 plain, specific sentences about what they said; usually work in one short verbatim quote)",
      },
      observation:
        "same as content; include for backward compatibility",
      delivery: {
        title: "string",
        description:
          "string (delivery observation supported by metrics or an honest note that evidence is limited)",
      },
      evidence: [
        {
          text: "string (REQUIRED in nearly all cases: 1 short verbatim transcript excerpt)",
          startTime: "number?",
          endTime: "number?",
        },
      ],
      experiment: { title: "string", instruction: "string" },
      comparison: includeComparison
        ? {
            whatChanged:
              "string (required). The most meaningful difference. Do NOT automatically claim improvement.",
            whatWorked:
              "string (required). Which approaches were effective in either recording, and why.",
            keepPracticing:
              "string (required). One useful takeaway for a future real-life situation.",
          }
        : "omit",
      journeyMetrics: [
        {
          metric: "voice_confidence | planet metric from journeyScoring",
          score: "integer 1-100 | null",
          level: "1|2|3|4|5 | null",
          status: "scored | insufficient_data",
        },
      ],
    },
  };
}
