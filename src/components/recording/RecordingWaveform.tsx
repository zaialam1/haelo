"use client";

type RecordingWaveformProps = {
  levels: number[];
  accentColor?: string;
};

const BAR_COUNT = 48;

/**
 * Live recording bars driven by real microphone amplitude.
 * The bar count stays fixed so later samples never compress earlier ones.
 */
export function RecordingWaveform({
  levels,
  accentColor = "var(--violet)",
}: RecordingWaveformProps) {
  const padded = Array.from({ length: BAR_COUNT }, (_, i) => {
    const offset = BAR_COUNT - levels.length;
    if (i < offset) return 0.08;
    return levels[i - offset] ?? 0.08;
  });

  return (
    <div
      className="mt-4 flex h-16 w-full max-w-lg items-center justify-between gap-[3px]"
      aria-hidden="true"
    >
      {padded.map((level, index) => {
        const height = Math.max(8, Math.round(level * 56));
        return (
          <span
            key={index}
            className="inline-block w-[3px] shrink-0 rounded-full"
            style={{
              height,
              background: accentColor,
              opacity: 0.35 + level * 0.65,
              transition: "height 80ms linear, opacity 80ms linear",
            }}
          />
        );
      })}
    </div>
  );
}

export const RECORDING_WAVEFORM_BARS = BAR_COUNT;
