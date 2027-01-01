import { convertAudioToTranscriptionWav } from "@/lib/sessions/convertAudioForTranscription";
import {
  analyzePcmSamples,
  type AcousticAnalysisResult,
} from "@/lib/audio/acousticAnalysis";
import { extensionForMime } from "@/lib/sessions/audio";

function wavPcm16Mono(wav: Buffer): { samples: Float32Array; sampleRate: number } | null {
  if (wav.byteLength < 44) return null;
  if (wav.toString("ascii", 0, 4) !== "RIFF") return null;
  const sampleRate = wav.readUInt32LE(24);
  const bits = wav.readUInt16LE(34);
  const channels = wav.readUInt16LE(22);
  if (bits !== 16 || channels !== 1 || sampleRate < 8000) return null;

  let offset = 12;
  while (offset + 8 <= wav.byteLength) {
    const id = wav.toString("ascii", offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    if (id === "data") {
      const start = offset + 8;
      const end = Math.min(wav.byteLength, start + size);
      const count = Math.floor((end - start) / 2);
      const samples = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        samples[i] = wav.readInt16LE(start + i * 2) / 32768;
      }
      return { samples, sampleRate };
    }
    offset += 8 + size + (size % 2);
  }
  return null;
}

/**
 * Re-measure a stored recording when the browser could not keep usable
 * acoustic metrics. Never invents values.
 */
export async function analyzeStoredRecording(input: {
  bytes: ArrayBuffer;
  mimeType?: string | null;
}): Promise<AcousticAnalysisResult> {
  const extension = extensionForMime(input.mimeType || "audio/webm");
  const wav = await convertAudioToTranscriptionWav(input.bytes, extension);
  if (!wav) {
    return {
      available: false,
      reason: "This recording format could not be analyzed on the server.",
    };
  }
  const decoded = wavPcm16Mono(wav.bytes);
  if (!decoded) {
    return {
      available: false,
      reason: "This recording could not be decoded for acoustic analysis.",
    };
  }
  return analyzePcmSamples(decoded.samples, decoded.sampleRate);
}
