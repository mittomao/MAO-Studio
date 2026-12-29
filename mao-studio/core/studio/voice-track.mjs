import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);

export const englishPair = { A: "en-US-AnaNeural", B: "en-US-AndrewNeural" };
export const vietnamesePair = { A: "vi-VN-HoaiMyNeural", B: "vi-VN-NamMinhNeural" };

export function resolvePair(style, scenes, pair) {
  const bilingual = style === "bilingual-shadowing-reel" || scenes.some((s) => s.viText);
  if (!pair) return bilingual ? englishPair : null;
  const female = ["en-US-AnaNeural", "en-US-AriaNeural", vietnamesePair.A];
  const male = ["en-US-AndrewNeural", "en-US-GuyNeural", vietnamesePair.B];
  if (!female.includes(pair.A) || !male.includes(pair.B) || pair.A.slice(0, 2) !== pair.B.slice(0, 2))
    throw new Error("Chọn giọng nữ cho Luna và giọng nam cùng ngôn ngữ cho Milo.");
  return { A: pair.A, B: pair.B };
}

export function speakerFor(scene, index) {
  for (const value of [scene.speaker, scene.heading]) {
    const name = String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/^speaker\s+/, "");
    if (["a", "luna", "female", "nữ"].includes(name)) return "A";
    if (["b", "milo", "male", "nam"].includes(name)) return "B";
  }
  return index % 2 === 0 ? "A" : "B";
}

// FFmpeg emits 48 kHz stereo PCM. Use actual sample lengths, including short replies.
export function wavDuration(file) {
  const buf = fs.readFileSync(file);
  let rate = 0;
  for (let pos = 12; pos + 8 <= buf.length;) {
    const tag = buf.toString("ascii", pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    if (tag === "fmt " && size >= 16) rate = buf.readUInt32LE(pos + 16);
    if (tag === "data" && size > 0 && rate && pos + 8 + size <= buf.length) return size / rate;
    pos += 8 + size + (size % 2);
  }
  throw new Error("Tệp giọng đọc không có âm thanh hợp lệ.");
}

export async function buildVoiceTrack({
  scenes,
  outRoot,
  pair,
  voiceLang,
  speechRate,
  voiceEnabled,
  ffmpeg,
  pathEnv,
  synthesize,
  forceSingle = false,
  onTurn,
}) {
  const files = [];
  const sources = {};
  let cursor = 0;
  let voiced = false;
  const pause = 0.28;
  const silentFile = async (name, duration) => {
    await run(
      ffmpeg,
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=48000:cl=stereo",
        "-t",
        String(duration),
        path.join(outRoot, name),
        "-loglevel",
        "error",
      ],
      { env: pathEnv },
    );
  };
  if (voiceEnabled) await silentFile("sil.wav", pause);
  const timedScenes = [];
  const seconds = (t) => Number(t.toFixed(5));
  for (const [i, scene] of scenes.entries()) {
    const speaker = speakerFor(scene, i);
    const voice = pair ? pair[speaker] : forceSingle ? voiceLang : scene.voice || voiceLang;
    const text = String(scene.text || "").trim();
    const name = "seg_" + i + ".wav";
    const outWav = path.join(outRoot, name);
    let source = null;
    let duration = scene.end > scene.start ? Math.max(0.1, scene.end - scene.start - pause) : 4;
    if (voiceEnabled && voice !== "none" && text) {
      onTurn?.(i, speaker);
      source = await synthesize({
        text,
        outWav,
        voiceId: voice,
        speechRate,
        ffmpeg,
        pathEnv,
        requiredSource: pair ? sources[speaker] : null,
        dialogue: !!pair,
      });
      if (pair && !source)
        throw new Error(
          "Không tạo được giọng " +
            (speaker === "A" ? "Luna" : "Milo") +
            " ở cảnh " +
            (i + 1) +
            ". Kiểm tra kết nối và thử lại.",
        );
      if (source) {
        voiced = true;
        sources[speaker] = source;
        duration = wavDuration(outWav);
      }
    }
    if (voiceEnabled) {
      if (!source) await silentFile(name, duration);
      files.push("file '" + name + "'", "file 'sil.wav'");
    }
    const start = seconds(cursor);
    const speechEnd = source ? seconds(cursor + duration) : start;
    cursor += duration + pause;
    timedScenes.push({
      ...scene,
      text,
      speaker,
      voice,
      voiceSource: source,
      start,
      speechEnd,
      end: seconds(cursor),
    });
  }
  let voiceWav = null;
  if (voiced) {
    const manifest = path.join(outRoot, "concat.txt");
    fs.writeFileSync(manifest, files.join("\n") + "\n");
    voiceWav = path.join(outRoot, "voice.wav");
    await run(
      ffmpeg,
      ["-y", "-f", "concat", "-safe", "0", "-i", manifest, "-c", "copy", voiceWav, "-loglevel", "error"],
      { env: pathEnv },
    );
  }
  return { timedScenes, totalDuration: Math.max(4, seconds(cursor + 0.4)), voiceWav };
}
