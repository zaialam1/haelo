/**
 * Chrome MediaRecorder WebM files are often playable in the browser but
 * rejected by gpt-transcribe as "corrupted or unsupported". Convert to
 * 16 kHz mono WAV before sending audio to the transcription API.
 */

import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type PreparedTranscriptionAudio = {
  bytes: Buffer;
  mimeType: string;
  extension: string;
  filename: string;
};

function runFfmpeg(ffmpegPath: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
      if (stderr.length > 4000) stderr = stderr.slice(-4000);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`ffmpeg exited ${code}${stderr ? `: ${stderr.slice(-240)}` : ""}`));
    });
  });
}

async function resolveFfmpegPath(): Promise<string | null> {
  try {
    const imported = (await import("ffmpeg-static")) as
      | string
      | { default?: string | null };
    if (typeof imported === "string" && imported) return imported;
    if (imported && typeof imported === "object" && imported.default) {
      return imported.default;
    }
  } catch {
    return null;
  }
  return null;
}

export async function convertAudioToTranscriptionWav(
  inputBytes: ArrayBuffer,
  inputExtension: string,
): Promise<PreparedTranscriptionAudio | null> {
  const ffmpegPath = await resolveFfmpegPath();
  if (!ffmpegPath) return null;

  const dir = await mkdtemp(join(tmpdir(), "halo-transcribe-"));
  const inputPath = join(dir, `input.${inputExtension || "webm"}`);
  const outputPath = join(dir, "output.wav");

  try {
    await writeFile(inputPath, Buffer.from(inputBytes));
    await runFfmpeg(ffmpegPath, [
      "-y",
      "-i",
      inputPath,
      "-ac",
      "1",
      "-ar",
      "16000",
      "-c:a",
      "pcm_s16le",
      outputPath,
    ]);
    const wav = await readFile(outputPath);
    if (wav.byteLength < 44) return null;
    return {
      bytes: wav,
      mimeType: "audio/wav",
      extension: "wav",
      filename: "audio.wav",
    };
  } catch (error) {
    console.error(
      "[sessions/transcription] wav conversion failed:",
      error instanceof Error ? error.message : error,
    );
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
