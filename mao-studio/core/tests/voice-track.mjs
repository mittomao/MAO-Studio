import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import {
  buildVoiceTrack,
  englishPair,
  vietnamesePair,
  resolvePair,
  speakerFor,
  wavDuration,
} from "../studio/voice-track.mjs";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mao-track-"));
try {
  const style = "bilingual-shadowing-reel";
  assert.deepEqual(resolvePair(style, [], null), englishPair);
  assert.equal(resolvePair("auto", [], null), null);
  assert.equal(speakerFor({ speaker: "B", heading: "Speaker A" }, 0), "B");
  assert.equal(speakerFor({ heading: "Luna" }, 1), "A");
  assert.equal(speakerFor({}, 1), "B");
  assert.throws(() => resolvePair(style, [], { A: englishPair.B, B: englishPair.A }));
  const calls = [];
  const options = {
    outRoot: dir,
    pair: englishPair,
    voiceLang: vietnamesePair.A,
    voiceEnabled: true,
    ffmpeg: "ffmpeg",
    pathEnv: process.env,
    scenes: [
      { speaker: "B", text: "Ready?", voice: englishPair.A },
      { speaker: "B", text: "Let's go." },
      { speaker: "A", text: "Yes!", voice: englishPair.B },
    ],
    async synthesize({ voiceId, outWav, requiredSource }) {
      calls.push([voiceId, requiredSource]);
      execFileSync("ffmpeg", [
        "-y",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=48000:cl=stereo",
        "-t",
        "0.72",
        outWav,
      ]);
      return voiceId;
    },
  };
  const result = await buildVoiceTrack(options);
  assert.deepEqual(calls, [
    [englishPair.B, undefined],
    [englishPair.B, englishPair.B],
    [englishPair.A, undefined],
  ]);
  assert.deepEqual(
    result.timedScenes.map((s) => s.start),
    [0, 1, 2],
  );
  assert.equal(wavDuration(result.voiceWav), 3);
  assert.equal(result.timedScenes[2].speechEnd, 2.72);
  const vi = await buildVoiceTrack({ ...options, pair: vietnamesePair });
  assert.deepEqual(
    vi.timedScenes.map((s) => s.voice),
    [vietnamesePair.B, vietnamesePair.B, vietnamesePair.A],
  );
  const muted = await buildVoiceTrack({ ...options, voiceEnabled: false });
  assert.equal(muted.voiceWav, null);
  assert.ok(muted.timedScenes.every((s) => s.speechEnd === s.start));
  const single = await buildVoiceTrack({ ...options, pair: null, forceSingle: true });
  assert.ok(single.timedScenes.every((s) => s.voice === options.voiceLang));
  await assert.rejects(buildVoiceTrack({ ...options, synthesize: async () => false }), /Milo/);
  console.log("Voice mapping, timing, silence, fallback and overrides OK");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
