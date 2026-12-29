/**
 * Transcription integration boundary.
 *
 * OpenAI transcription is implemented when OPENAI_API_KEY is set.
 * Deepgram / AssemblyAI keys are detected but not implemented yet.
 *
 * Required env:
 * - OPENAI_API_KEY
 * Optional:
 * - OPENAI_TRANSCRIPTION_MODEL (default gpt-transcribe)
 */

import {
  getOpenAIApiKey,
  getOpenAITranscriptionModel,
} from "@/lib/openai";
import { baseAudioMimeType } from "@/lib/sessions/audioMime";
import { convertAudioToTranscriptionWav } from "@/lib/sessions/convertAudioForTranscription";

export type TranscriptionProviderStatus =
  | { available: false; reason: string }
  | { available: true; provider: string };

export function getTranscriptionProviderStatus(): TranscriptionProviderStatus {
  if (getOpenAIApiKey()) {
    return { available: true, provider: "openai-transcription" };
  }
  if (process.env.DEEPGRAM_API_KEY?.trim()) {
    return { available: true, provider: "deepgram" };
  }
  if (process.env.ASSEMBLYAI_API_KEY?.trim()) {
    return { available: true, provider: "assemblyai" };
  }
  return {
    available: false,
    reason:
      "A transcript isn’t available right now.",
  };
}

export type TranscribeAudioInput = {
  storagePath: string;
  mimeType: string;
  signedUrl?: string;
  userId?: string;
};

export type TranscribeAudioResult = {
  text: string;
};

type DetectedAudio = {
  mimeType: string;
  extension: string;
};

function detectAudioFormat(
  bytes: ArrayBuffer,
  fallbackMime: string,
  storagePath: string,
): DetectedAudio {
  const view = new Uint8Array(bytes);
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...view.slice(start, start + length));

  if (view.length >= 4 && view[0] === 0x1a && view[1] === 0x45 && view[2] === 0xdf && view[3] === 0xa3) {
    return { mimeType: "audio/webm", extension: "webm" };
  }
  if (view.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WAVE") {
    return { mimeType: "audio/wav", extension: "wav" };
  }
  if (view.length >= 8 && ascii(4, 4) === "ftyp") {
    return { mimeType: "audio/mp4", extension: "mp4" };
  }
  if (view.length >= 4 && ascii(0, 4) === "OggS") {
    return { mimeType: "audio/ogg", extension: "ogg" };
  }
  if (view.length >= 3 && (ascii(0, 3) === "ID3" || (view[0] === 0xff && (view[1]! & 0xe0) === 0xe0))) {
    return { mimeType: "audio/mpeg", extension: "mp3" };
  }

  const mimeType = baseAudioMimeType(fallbackMime);
  const fromPath = storagePath.split(".").pop()?.toLowerCase();
  const extension =
    fromPath && /^[a-z0-9]+$/.test(fromPath) ? fromPath : mimeType.split("/")[1] || "webm";
  return { mimeType, extension };
}

function looksLikeAudioBytes(bytes: ArrayBuffer): boolean {
  if (bytes.byteLength < 32) return false;
  const view = new Uint8Array(bytes);
  const start = String.fromCharCode(...view.slice(0, 16)).trim().toLowerCase();
  if (start.startsWith("<!doctype") || start.startsWith("<html") || start.startsWith("{")) {
    return false;
  }
  return true;
}

function audioFilename(storagePath: string, detected: DetectedAudio): string {
  const fromPath = storagePath.split("/").pop();
  if (fromPath && fromPath.toLowerCase().endsWith(`.${detected.extension}`)) {
    return fromPath;
  }
  return `audio.${detected.extension}`;
}

async function transcribeWithOpenAIWhisper(
  input: TranscribeAudioInput,
): Promise<TranscribeAudioResult> {
  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set.");
  }

  if (!input.signedUrl) {
    throw new Error("Missing signed URL for session audio.");
  }

  const audioResponse = await fetch(input.signedUrl);
  if (!audioResponse.ok) {
    throw new Error(
      `Could not download session audio (${audioResponse.status}).`,
    );
  }

  const audioBytes = await audioResponse.arrayBuffer();
  if (audioBytes.byteLength === 0) {
    throw new Error("Session audio file was empty.");
  }
  if (!looksLikeAudioBytes(audioBytes)) {
    throw new Error("Session audio download was not a usable recording.");
  }

  const detected = detectAudioFormat(audioBytes, input.mimeType, input.storagePath);
  const converted =
    detected.extension === "wav"
      ? null
      : await convertAudioToTranscriptionWav(audioBytes, detected.extension);
  const uploadBytes = converted?.bytes ?? Buffer.from(audioBytes);
  const uploadMime = converted?.mimeType ?? detected.mimeType;
  const filename = converted?.filename ?? audioFilename(input.storagePath, detected);
  const model = getOpenAITranscriptionModel();

  if (!converted && detected.extension !== "wav") {
    console.error(
      "[sessions/transcription] sending original recording; wav conversion unavailable",
      { bytes: audioBytes.byteLength, extension: detected.extension },
    );
  }

  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(uploadBytes)], { type: uploadMime }),
    filename,
  );
  form.append("model", model);
  form.append(
    "prompt",
    "Casual spoken English from a teenager. Transcribe the exact words, including fillers like um and like. Use ordinary capitalization and sentence punctuation. Do not turn statements into questions. Do not add or rewrite words.",
  );
  if (input.userId) {
    const { safetyIdentifierForUser } = await import("@/lib/openaiSafety");
    form.append("user", safetyIdentifierForUser(input.userId));
  }

  const response = await fetch(
    "https://api.openai.com/v1/audio/transcriptions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
    },
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `OpenAI transcription failed (${response.status})${detail ? `: ${detail.slice(0, 240)}` : "."}`,
    );
  }

  const payload = (await response.json()) as { text?: unknown };
  const text = typeof payload.text === "string" ? payload.text.trim() : "";
  if (!text) {
    throw new Error("OpenAI transcription returned empty text.");
  }

  return { text };
}

/**
 * Real STT entry point. Throws if no provider is configured.
 * Do not call this to invent placeholder transcripts.
 */
export async function transcribeAudio(
  input: TranscribeAudioInput,
): Promise<TranscribeAudioResult> {
  const status = getTranscriptionProviderStatus();
  if (!status.available) {
    throw new Error(status.reason);
  }

  if (status.provider === "openai-transcription") {
    return transcribeWithOpenAIWhisper(input);
  }

  throw new Error(
    `Transcription provider "${status.provider}" is detected via env but not implemented yet. Use OPENAI_API_KEY.`,
  );
}
