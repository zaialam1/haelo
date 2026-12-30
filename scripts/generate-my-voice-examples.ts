/**
 * Generate My Voice examples from synthetic histories.
 * Uses the same model path as the app. Does not write to the database.
 *
 * Run: npx tsx scripts/generate-my-voice-examples.ts
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { generateMyVoiceSummaryContent } from "../src/lib/myVoice/generate";
import { findGuessingOthersMinds } from "../src/lib/myVoice/othersMinds";

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) return;
  for (const rawLine of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvFile(resolve(process.cwd(), ".env.testing.local"));
loadEnvFile(resolve(process.cwd(), ".env.local"));
import {
  buildMyVoiceSynthesisInput,
  selectEligibleMyVoiceSessions,
} from "../src/lib/myVoice/evidence";
import type { SessionWithAttempts } from "../src/lib/sessions/types";
import type {
  MyVoicePreviousSummary,
  MyVoiceSynthesisInput,
} from "../src/lib/myVoice/types";

type Answer = {
  recordedAt: string;
  planet: "connect" | "stand" | "explore" | "express";
  source?: "planet" | "orbit";
  questionText: string;
  transcript: string;
  firstAttemptTranscript?: string;
  retakeComparison?: string;
  selfReportedComfort?: number;
  acoustic?: Record<string, unknown>;
};

let nextId = 0;

/** Synthetic stored session, so labels come from the real evidence code. */
function toSession(answer: Answer): SessionWithAttempts {
  nextId += 1;
  const id = `synthetic-${nextId}`;
  const transcripts = [answer.firstAttemptTranscript, answer.transcript].filter(
    (text): text is string => Boolean(text),
  );
  return {
    id,
    user_id: "synthetic-user",
    planet: answer.planet,
    prompt_id: id,
    prompt_text_snapshot: answer.questionText,
    status: "completed",
    source: answer.source ?? "planet",
    orbit_key: null,
    orbit_question_key: answer.source === "orbit" ? id : null,
    user_orbit_progress_id: null,
    orbit_version: null,
    user_reflection: null,
    feeling_reflection: null,
    sounded_like_you: null,
    authenticity_choice: null,
    comfort_after: answer.selfReportedComfort ?? null,
    analysis_status: "ready",
    created_at: answer.recordedAt,
    completed_at: answer.recordedAt,
    session_attempts: transcripts.map((transcript, index) => ({
      id: `${id}-${index + 1}`,
      session_id: id,
      attempt_number: index + 1,
      storage_path: "synthetic",
      mime_type: "audio/webm",
      file_size_bytes: null,
      duration_seconds: 20,
      transcript,
      transcript_status: "ready",
      created_at: answer.recordedAt,
    })),
    session_analyses: answer.retakeComparison
      ? [
          {
            id: `${id}-analysis`,
            session_id: id,
            status: "ready",
            strength_title: null,
            strength_description: null,
            observation_title: null,
            observation_description: null,
            evidence: null,
            experiment_title: null,
            experiment_instruction: null,
            comparison_observation: answer.retakeComparison,
            created_at: answer.recordedAt,
            completed_at: answer.recordedAt,
          },
        ]
      : null,
  };
}

const response = (answer: Answer): Answer => answer;

function input(
  answers: Answer[],
  previousSummary: MyVoicePreviousSummary | null = null,
): MyVoiceSynthesisInput {
  const sessions = answers.map(toSession);
  const built = buildMyVoiceSynthesisInput({
    eligibleSessions: selectEligibleMyVoiceSessions(sessions),
    orbitSummaries: [],
    acousticSamples: answers.map((answer, index) => ({
      sessionId: sessions[index]!.id,
      recordedAt: answer.recordedAt,
      metrics: answer.acoustic ?? null,
    })),
  });
  if (!built) throw new Error("Synthetic history had too little evidence.");
  return { ...built, previousSummary };
}

const CASES: Array<{ name: string; input: MyVoiceSynthesisInput }> = [
  {
    name: "Repeated communication challenges",
    input: input([
      response({
        recordedAt: "2026-08-01T12:00:00.000Z",
        planet: "stand",
        questionText: "Describe a time you needed something from a teacher.",
        transcript:
          "I needed more time on the history project. I knew I should ask, but I waited until the night before and then just stayed up. I didn't want to sound like I was making excuses.",
      }),
      response({
        recordedAt: "2026-08-03T12:00:00.000Z",
        planet: "stand",
        questionText: "What do you do when you disagree with a group plan?",
        transcript:
          "Usually I already know I don't want to do it, but I say it's fine. Then I'm annoyed later. Asking feels like I'm making it a big deal.",
      }),
      response({
        recordedAt: "2026-08-05T12:00:00.000Z",
        planet: "connect",
        questionText: "When is it hard to tell a friend what you need?",
        transcript:
          "If I need them to text me back or include me, I wait. I can explain it later to myself, but in the moment I freeze.",
      }),
      response({
        recordedAt: "2026-08-07T12:00:00.000Z",
        planet: "express",
        questionText: "What is something you wish people understood about you?",
        transcript:
          "I do know what I want to say. I just don't always get it out when the other person is right there.",
      }),
      response({
        recordedAt: "2026-08-09T12:00:00.000Z",
        planet: "stand",
        questionText: "How do you ask for help without feeling awkward?",
        transcript:
          "I still haven't really asked. I practiced the sentence in my head: I want to do this properly, can I have until Friday? I just didn't say it to my teacher.",
      }),
    ]),
  },
  {
    name: "Changing approaches across retakes",
    input: input([
      response({
        recordedAt: "2026-08-02T12:00:00.000Z",
        planet: "stand",
        questionText: "How would you ask a teacher for more time?",
        firstAttemptTranscript:
          "Um, I guess I could say sorry and that I was busy and maybe they could give me more time if that's okay.",
        transcript:
          "I want to do this properly. Would it be possible to have until Friday?",
        retakeComparison:
          "The second attempt named the request first and dropped the long apology.",
      }),
      response({
        recordedAt: "2026-08-04T12:00:00.000Z",
        planet: "stand",
        questionText: "Describe a real time you asked for something you needed.",
        transcript:
          "I asked my coach if I could switch practice days because of tutoring. I said the reason in one sentence and then stopped talking.",
      }),
      response({
        recordedAt: "2026-08-06T12:00:00.000Z",
        planet: "connect",
        questionText: "What helps a conversation feel fair?",
        transcript:
          "If I say what I need first, people actually answer. If I start with a huge explanation, I lose the point.",
      }),
      response({
        recordedAt: "2026-08-08T12:00:00.000Z",
        planet: "explore",
        questionText: "What are you trying to get better at lately?",
        transcript:
          "Asking without apologizing five times. I still do it with friends sometimes, but with my coach it worked.",
      }),
      response({
        recordedAt: "2026-08-10T12:00:00.000Z",
        planet: "express",
        questionText: "Tell about a small win from this week.",
        transcript:
          "I asked for Friday. I used the shorter sentence. My teacher said yes.",
        selfReportedComfort: 4,
      }),
    ]),
  },
  {
    name: "Friendship and belonging reflections",
    input: input([
      response({
        recordedAt: "2026-08-01T12:00:00.000Z",
        planet: "connect",
        questionText: "What makes a friendship feel solid?",
        transcript:
          "Trust. If I tell someone something private, I need to know they won't turn it into a joke in the group chat.",
      }),
      response({
        recordedAt: "2026-08-03T12:00:00.000Z",
        planet: "connect",
        questionText: "When do you feel like you belong?",
        transcript:
          "With two friends from middle school. We can be quiet and it's still fine. Bigger groups make me watch what I say.",
      }),
      response({
        recordedAt: "2026-08-06T12:00:00.000Z",
        planet: "explore",
        questionText: "What do you value that other people might not notice?",
        transcript:
          "Loyalty. I'd rather have a small group that keeps things private than a lot of people who only talk when something is happening.",
      }),
      response({
        recordedAt: "2026-08-08T12:00:00.000Z",
        planet: "connect",
        questionText: "Describe a time you felt left out.",
        transcript:
          "They made weekend plans in a chat I wasn't in. I didn't say anything because I didn't want to sound clingy. I just felt weird on Monday.",
      }),
      response({
        recordedAt: "2026-08-10T12:00:00.000Z",
        planet: "express",
        questionText: "What do you want from the people close to you?",
        transcript:
          "I want people to keep what I tell them. And I want to be able to say when a plan hurt without it becoming drama.",
      }),
    ]),
  },
  {
    name: "Self-comparison and personal interests",
    input: input([
      response({
        recordedAt: "2026-08-01T12:00:00.000Z",
        planet: "explore",
        questionText: "What do you spend time on because you actually like it?",
        transcript:
          "I draw characters and make little comics. I'm not posting them. I like figuring out how a face looks when someone is trying not to laugh.",
      }),
      response({
        recordedAt: "2026-08-03T12:00:00.000Z",
        planet: "explore",
        questionText: "When do you compare yourself to other people?",
        transcript:
          "Mostly online. People post finished art and I look at my sketchbook and feel behind. Then I don't draw for a few days.",
      }),
      response({
        recordedAt: "2026-08-06T12:00:00.000Z",
        planet: "express",
        questionText: "What is something you're proud of that isn't a grade?",
        transcript:
          "A comic where the two friends finally say the awkward thing. I rewrote that page a lot. Nobody else has seen it.",
      }),
      response({
        recordedAt: "2026-08-08T12:00:00.000Z",
        planet: "connect",
        questionText: "Who can you share unfinished work with?",
        transcript:
          "My cousin. She doesn't rank it. Other people online make it feel like if it isn't perfect it doesn't count.",
      }),
      response({
        recordedAt: "2026-08-10T12:00:00.000Z",
        planet: "explore",
        questionText: "What would you try if nobody was scoring it?",
        transcript:
          "I'd finish the comic and maybe show one person. I don't want to become someone who only makes things if they look popular.",
      }),
    ]),
  },
  {
    name: "Worrying about what other people think",
    input: input([
      response({
        recordedAt: "2026-08-01T12:00:00.000Z",
        planet: "connect",
        questionText: "What was hard about this week?",
        transcript:
          "My friend answered with one word all day. I kept trying to work out if she was mad at me. I didn't ask her.",
      }),
      response({
        recordedAt: "2026-08-03T12:00:00.000Z",
        planet: "stand",
        questionText: "When is it hard to speak up in class?",
        transcript:
          "When I think everyone is going to decide my answer is dumb. I had the right answer and didn't say it.",
      }),
      response({
        recordedAt: "2026-08-05T12:00:00.000Z",
        planet: "express",
        questionText: "What do you replay in your head?",
        transcript:
          "Conversations. Like, what did he mean by that. I can do that for a whole evening.",
      }),
      response({
        recordedAt: "2026-08-07T12:00:00.000Z",
        planet: "connect",
        questionText: "Tell about a conversation that went better than expected.",
        transcript:
          "I finally asked my friend if we were okay. She said she had a headache that day. It took like ten seconds.",
      }),
      response({
        recordedAt: "2026-08-09T12:00:00.000Z",
        planet: "explore",
        questionText: "What do you want to do differently?",
        transcript:
          "Ask sooner. I spend so long guessing and then I'm wrong anyway.",
      }),
    ]),
  },
  {
    name: "No clear recurring patterns",
    input: input([
      response({
        recordedAt: "2026-08-01T12:00:00.000Z",
        planet: "express",
        questionText: "What did you do this weekend?",
        transcript: "I watched a movie and walked the dog. Pretty normal.",
      }),
      response({
        recordedAt: "2026-08-03T12:00:00.000Z",
        planet: "explore",
        questionText: "What's a class you're curious about?",
        transcript: "Astronomy. I like the pictures, not really the math.",
      }),
      response({
        recordedAt: "2026-08-05T12:00:00.000Z",
        planet: "connect",
        questionText: "Who did you talk to today?",
        transcript: "My brother, about whose turn it was to empty the dishwasher.",
      }),
      response({
        recordedAt: "2026-08-07T12:00:00.000Z",
        planet: "stand",
        questionText: "What's a small preference you have?",
        transcript: "I like sitting by the window. That's about it.",
      }),
      response({
        recordedAt: "2026-08-09T12:00:00.000Z",
        planet: "express",
        questionText: "Describe your lunch.",
        transcript: "Rice and leftover soup. It was fine.",
      }),
    ]),
  },
  {
    name: "Insufficient acoustic evidence",
    input: input(
      [
        response({
          recordedAt: "2026-08-01T12:00:00.000Z",
          planet: "stand",
          questionText: "What do you need more of at school?",
          transcript:
            "Clearer instructions. I asked once and the teacher said just do your best, which didn't help.",
          acoustic: {
            available: true,
            quality: "medium",
            algorithmVersion: "1",
            durationSeconds: 18,
            pauseCount: 4,
          },
        }),
        response({
          recordedAt: "2026-08-03T12:00:00.000Z",
          planet: "stand",
          questionText: "When is it hard to ask a follow-up question?",
          transcript:
            "If everyone else seems to get it, I stay quiet even when I don't.",
        }),
        response({
          recordedAt: "2026-08-05T12:00:00.000Z",
          planet: "explore",
          questionText: "What helps you learn something new?",
          transcript: "An example first, then I try it. Just the rule isn't enough.",
        }),
        response({
          recordedAt: "2026-08-07T12:00:00.000Z",
          planet: "connect",
          questionText: "How do you ask a classmate for help?",
          transcript:
            "I usually wait until after class. Asking in front of people feels worse than being confused.",
        }),
        response({
          recordedAt: "2026-08-09T12:00:00.000Z",
          planet: "express",
          questionText: "What would make class easier to follow?",
          transcript:
            "If I could ask one specific question without it sounding like I wasn't paying attention.",
        }),
      ],
    ),
  },
  {
    name: "Mixture of real experiences and hypothetical scenarios",
    input: input([
      response({
        recordedAt: "2026-08-01T12:00:00.000Z",
        planet: "connect",
        questionText: "What does trust look like in a friendship?",
        transcript:
          "My friend kept a secret I told her last year. That's why I still talk to her about real stuff.",
      }),
      response({
        recordedAt: "2026-08-03T12:00:00.000Z",
        planet: "stand",
        source: "orbit",
        questionText:
          "Your teacher assigns a project due tomorrow. Practice asking for more time.",
        transcript:
          "I would say I want to do this properly and ask for Friday.",
      }),
      response({
        recordedAt: "2026-08-05T12:00:00.000Z",
        planet: "explore",
        questionText:
          "Describe a real or hypothetical moment when comparison got in the way.",
        transcript:
          "If I saw someone post a perfect weekend, I might feel behind.",
      }),
      response({
        recordedAt: "2026-08-07T12:00:00.000Z",
        planet: "stand",
        questionText: "Describe a real time you needed more time.",
        transcript:
          "The science lab writeup. I stayed after and asked if I could turn it in Monday. She said yes.",
      }),
      response({
        recordedAt: "2026-08-09T12:00:00.000Z",
        planet: "connect",
        source: "orbit",
        questionText:
          "A friend shares a rumor about someone you know. Practice responding.",
        transcript:
          "I'd say I don't want to pass that on.",
      }),
    ]),
  },
  {
    name: "Update with an earlier suggestion and reliable audio measurements",
    input: input(
      (
        [
          ["stand", "What makes asking for help hard?", "I know what I need, but I wait until it's almost too late to ask. With math I waited two weeks."],
          ["connect", "What is hard to say to a friend?", "That I wanted to be asked along. I said it was fine when it wasn't."],
          ["stand", "When did you last ask for something?", "I wrote one sentence down before I talked to my math teacher. I read it off my hand, basically. It worked and she set up a time."],
          ["explore", "What have you noticed about yourself lately?", "Writing it down first helps. I still can't do that when it's a friend and it's happening right then."],
          ["connect", "What happened with a friend this week?", "They changed the plan without telling me. I said okay. Later I thought of what I wanted to say."],
          ["express", "What do you want to get better at?", "Saying the thing while it's still happening, not three hours later in my room."],
        ] as const
      ).map(([planet, questionText, transcript], index) => ({
        recordedAt: `2026-08-${10 + index}T12:00:00.000Z`,
        planet,
        questionText,
        transcript,
        acoustic: {
          available: true,
          quality: "high",
          algorithmVersion: "1",
          durationSeconds: 20 + index,
          pauseCount: index < 3 ? 9 : 5,
          averagePauseMs: 600,
          pitchVariation: 0.2,
        },
      })),
      {
        promptVersion: "2",
        sectionTitles: ["Knowing what you need", "Write one sentence first"],
        nextStep:
          "Before you ask for something, write down one sentence you could start with.",
      },
    ),
  },
];

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

async function main() {
  for (const testCase of CASES) {
    console.log(`\n===== ${testCase.name} =====`);
    console.log(
      `labels: ${testCase.input.responses.map((r) => r.questionKind).join(", ")}`,
    );
    const generated = await generateMyVoiceSummaryContent(testCase.input);
    const body = [
      ...generated.content.sections.map(
        (section) => `${section.title}\n${section.body}`,
      ),
      generated.content.exploreNext
        ? `Explore next [${generated.content.exploreNext.scenarioKey ?? generated.content.exploreNext.planet}]\n${generated.content.exploreNext.body}`
        : "",
      generated.content.speakingInsights
        ? `Speaking insights\n${
            typeof generated.content.speakingInsights === "string"
              ? generated.content.speakingInsights
              : [
                  generated.content.speakingInsights.pacing,
                  generated.content.speakingInsights.tone,
                  generated.content.speakingInsights.phrasing,
                  generated.content.speakingInsights.structure,
                ]
                  .filter(Boolean)
                  .join("\n")
          }`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    console.log(body);
    console.log(`\nmodel: ${generated.modelVersion}`);
    console.log(`words: ${wordCount(body)}`);
    console.log(
      `guessing about others: ${findGuessingOthersMinds(generated.content).length}`,
    );
  }

}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
