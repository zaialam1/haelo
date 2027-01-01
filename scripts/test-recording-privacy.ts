/** Run: npx tsx scripts/test-recording-privacy.ts */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { recordingPathBelongsToUser } from "../src/lib/privacy/recordingAccess";

const ROOT = process.cwd();

assert.equal(
  recordingPathBelongsToUser("user-1/session-1/clip.webm", "user-1"),
  true,
);
assert.equal(
  recordingPathBelongsToUser("user-2/session-1/clip.webm", "user-1"),
  false,
);
assert.equal(recordingPathBelongsToUser("../user-1/clip.webm", "user-1"), false);
assert.equal(recordingPathBelongsToUser("/user-1/clip.webm", "user-1"), false);
assert.equal(recordingPathBelongsToUser("user-1/clip.webm", ""), false);
assert.equal(recordingPathBelongsToUser("", "user-1"), false);

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const adminFiles = [
  ...walk(path.join(ROOT, "src/lib/admin")),
  ...walk(path.join(ROOT, "src/app/admin")),
  ...walk(path.join(ROOT, "src/components/admin")),
];
const forbiddenAdmin = [
  "transcript",
  "storage_path",
  "reflections-audio",
  "createSignedUrl",
  "SessionAudioPlayer",
  "feeling_reflection",
  "getSessionAudioUrl",
];

for (const file of adminFiles) {
  const source = fs.readFileSync(file, "utf8");
  for (const needle of forbiddenAdmin) {
    assert.equal(
      source.includes(needle),
      false,
      `${path.relative(ROOT, file)} must not include ${needle}`,
    );
  }
}

const processAnalysis = read("src/lib/sessions/processAnalysis.ts");
assert.equal(
  processAnalysis.includes("admin.storage"),
  false,
  "automated analysis must not download recordings with the service role",
);
assert.match(processAnalysis, /recordingPathBelongsToUser/);

const audio = read("src/lib/sessions/audio.ts");
assert.match(audio, /recordingPathBelongsToUser/);
assert.match(audio, /createClient\(\)/);
assert.equal(audio.includes("createAdminClient"), false);

const settings = read("src/components/home/SettingsClient.tsx");
assert.match(settings, /Privacy & Legal/);
assert.match(settings, /href="\/privacy"/);
assert.match(settings, /href="\/terms"/);
assert.match(settings, /Privacy Policy/);
assert.match(settings, /Terms of Service/);

const privacy = read("src/app/privacy/page.tsx");
assert.match(privacy, /Halo&apos;s founder does not have a personal viewing or listening/);
assert.match(privacy, /infrastructure-level access is/);
assert.match(privacy, /December 31, 2026/);

const terms = read("src/app/terms/page.tsx");
assert.match(terms, /Halo&apos;s founder does not have a personal listening or viewing area/);
assert.match(terms, /Infrastructure-level/);
assert.match(terms, /December 31, 2026/);

console.log("recording privacy tests passed");
