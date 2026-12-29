/**
 * Encode decoded PCM as 16-bit WAV so HTML audio can read a real duration
 * and seek accurately. Does not change the recorded samples beyond PCM packing.
 */

function writeString(view: DataView, offset: number, value: string) {
  for (let i = 0; i < value.length; i += 1) {
    view.setUint8(offset + i, value.charCodeAt(i));
  }
}

export function encodeWavPcm16(buffer: AudioBuffer): ArrayBuffer {
  const channels = Math.max(1, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = length * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  const channelData = Array.from({ length: channels }, (_, index) =>
    buffer.getChannelData(index),
  );
  let offset = 44;
  for (let i = 0; i < length; i += 1) {
    for (let ch = 0; ch < channels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, channelData[ch]![i] ?? 0));
      view.setInt16(
        offset,
        sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7fff),
        true,
      );
      offset += 2;
    }
  }

  return out;
}

export async function decodeAudioDurationSeconds(
  bytes: ArrayBuffer,
): Promise<number> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return 0;

  const context = new AudioCtx();
  try {
    const decoded = await context.decodeAudioData(bytes.slice(0));
    return Number.isFinite(decoded.duration) && decoded.duration > 0
      ? decoded.duration
      : 0;
  } finally {
    void context.close().catch(() => {});
  }
}

export async function makeSeekableWavUrl(
  sourceUrl: string,
): Promise<{ url: string; duration: number } | null> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  const response = await fetch(sourceUrl);
  if (!response.ok) return null;
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength < 32) return null;

  const context = new AudioCtx();
  try {
    const decoded = await context.decodeAudioData(bytes.slice(0));
    if (!Number.isFinite(decoded.duration) || decoded.duration <= 0) {
      return null;
    }
    const wav = encodeWavPcm16(decoded);
    const blob = new Blob([wav], { type: "audio/wav" });
    return {
      url: URL.createObjectURL(blob),
      duration: decoded.duration,
    };
  } catch {
    return null;
  } finally {
    void context.close().catch(() => {});
  }
}
