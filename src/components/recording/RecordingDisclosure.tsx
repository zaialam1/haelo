"use client";

type RecordingDisclosureProps = {
  onAccept: () => void;
  busy?: boolean;
};

export function RecordingDisclosure({
  onAccept,
  busy = false,
}: RecordingDisclosureProps) {
  return (
    <section
      className="mt-6 max-w-lg rounded-3xl border-2 p-5"
      style={{
        borderColor: "color-mix(in srgb, var(--violet) 28%, transparent)",
        background: "var(--surface)",
      }}
    >
      <h2
        className="font-[family-name:var(--font-fraunces)] text-xl leading-snug"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 1, "wght" 500',
        }}
      >
        Before you record
      </h2>
      <ul
        className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed"
        style={{ color: "var(--foreground)" }}
      >
        <li>Your audio is stored privately in your Halo account.</li>
        <li>
          Halo sends the raw audio to OpenAI to create a transcript. That step
          is transcription.
        </li>
        <li>
          Feedback is a separate step. The analysis model gets the transcript
          and speaking stats, not the audio file.
        </li>
        <li>
          Halo may also save optional on-device acoustic stats, such as pauses
          and pace. Comfort check-ins stay separate and optional.
        </li>
        <li>
          AI feedback can be wrong or incomplete. It is not therapy, diagnosis,
          or emergency help.
        </li>
      </ul>
      <button
        type="button"
        onClick={onAccept}
        disabled={busy}
        className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3 text-sm font-semibold text-[var(--on-violet)] disabled:opacity-70"
      >
        {busy ? "Saving…" : "Got it"}
      </button>
    </section>
  );
}
