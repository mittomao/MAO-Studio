import fs from "node:fs";
import path from "node:path";
import { execFile, spawnSync } from "node:child_process";
import { promisify } from "node:util";
import { REPO_ROOT, resolvePythonBin, startStaticServer } from "./../render/server.mjs";
import { renderExplainer } from "./../render/render-video.mjs";
import { runReadcheck } from "./../render/readcheck.mjs";
import { launchHeadlessBrowser, resolveTargetUrl } from "./../render/browser.mjs";
import { generateSceneVisualsJsWithGemini, reviewFramesWithGeminiVision, editVideoWithGemini, getGeminiConfig } from "./gemini-agent.mjs";

const execFileAsync = promisify(execFile);

function findFfmpeg() {
  for (const bin of ["/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "ffmpeg"]) {
    const res = spawnSync(bin, ["-version"], { stdio: "ignore" });
    if (res.status === 0) return bin;
  }
  return "ffmpeg";
}

function findVenvPython() {
  const venvPy = path.join(REPO_ROOT, ".venv/bin/python3");
  if (fs.existsSync(venvPy)) return venvPy;
  return resolvePythonBin();
}

function readWavDuration(wavPath) {
  const buf = fs.readFileSync(wavPath);
  if (buf.length < 44) return 4.0;
  const byteRate = buf.readUInt32LE(28);
  const dataIdx = buf.indexOf("data");
  const dataSize = dataIdx >= 0 && dataIdx + 8 <= buf.length ? buf.readUInt32LE(dataIdx + 4) : buf.length - 44;
  if (!byteRate) return 4.0;
  return Math.max(2.0, dataSize / byteRate);
}

function buildSceneHtml({ id, title, bgm, scenes, totalDuration, customVisualJs = null }) {
  const scenesJson = JSON.stringify(scenes);
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title.replace(/</g, "&lt;")}</title>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>
</head>
<body>
<script type="module">
import { ExplainerStage } from "/core/runtime/stage.js";
import { TAU, spring, smoothstep } from "/core/runtime/motion.js";

const SCENES = ${scenesJson};
const st = new ExplainerStage({
  id: ${JSON.stringify(id)},
  title: ${JSON.stringify(title)},
  duration: ${totalDuration},
  fps: 30,
  bg: "#263B59",
  bgm: ${JSON.stringify(bgm)},
  chapters: SCENES.map(s => ({ start: s.start, end: s.end, title: s.heading })),
  events: SCENES.map((s, i) => ({ t: Number((s.start + 0.2).toFixed(2)), sfx: i === 0 ? "pop" : "whoosh", gain: 0.65 })),
});

const c = st.ctx;
const ink = "#17171D";
const white = "#FFFCF1";
const gold = "#F9C34D";
const red = "#E03E4E";
const teal = "#4CC9C0";
const sin = Math.sin;
const settle = (t) => spring(t, { stiffness: 220, damping: 18 });

function at(x, y, k, a, draw) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); draw(); c.restore();
}
function box(x, y, w, h, fill, stroke = null, lw = 3, r = 0) {
  const p = new Path2D();
  if (r) p.roundRect(x, y, w, h, r); else p.rect(x, y, w, h);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(p); }
}
function oval(x, y, rx, ry, fill, stroke = null, w = 3) {
  const p = new Path2D(); p.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p); }
}
function line(d, color = ink, w = 3) {
  const p = new Path2D(d); c.strokeStyle = color; c.lineWidth = w; c.stroke(p);
}

function drawActor(t, x, y, k, mood) {
  at(x, y, k, 0, () => {
    line("M-26 220L-34 326h-20", ink, 14);
    line("M26 220L34 326h20", ink, 14);
    const p = new Path2D("M-86 100L-30 78H30L86 100L68 232H-68Z");
    c.fillStyle = "#3B6E8C"; c.fill(p); c.strokeStyle = ink; c.lineWidth = 4.5; c.stroke(p);
    line("M-80 112Q-124 164 -88 210", ink, 13);
    line("M80 112Q124 164 88 210", ink, 13);
    at(0, 2 * sin(t * 3), 1, 0, () => {
      box(-110, -82, 220, 164, "#F6C8A6", ink, 4.5, 22);
      const hair = new Path2D("M-112 -36Q-126 -86 -78 -92Q-35 -108 10 -92Q56 -110 94 -88Q122 -78 110 -32Q78 -54 42 -46Q6 -58 -30 -44Q-72 -58 -112 -36Z");
      c.fillStyle = "#2D2422"; c.fill(hair); c.strokeStyle = ink; c.lineWidth = 4; c.stroke(hair);
      for (const ex of [-42, 46]) {
        const r = mood === "shock" ? 20 : 11;
        oval(ex, 8, r, r, white, ink, 2.6);
        oval(ex + 3, 8, 3.8, 4.2, ink);
        if (mood === "angry") at(ex, -11, 1, ex < 0 ? 0.34 : -0.34, () => line("M-16 0h32", ink, 4.5));
        if (mood === "shock") at(ex, -19, 1, Math.sign(ex) * 0.25, () => line("M-14 0h28", ink, 4));
      }
      if (mood === "shock") oval(4, 52, 13, 16, "#673637", ink, 3);
      else if (mood === "happy") line("M-20 48Q6 66 36 42", ink, 3.5);
      else if (mood === "sad") line("M-18 54Q4 42 26 54", ink, 3.4);
      else line("M-18 50h44", ink, 3.2);
    });
  });
}

const PALETTES = {
  slate: ["#487396", "#355570"],
  sunset: ["#4A334D", "#C97A57"],
  dark: ["#181E2E", "#0F1420"],
  crimson: ["#591D26", "#2B0E14"],
};

const helper = {
  box: (x, y, w, h, fill, stroke = null, lw = 3, r = 0) => box(x, y, w, h, fill, stroke, lw, r),
  oval: (x, y, rx, ry, fill, stroke = null, w = 3) => oval(x, y, rx, ry, fill, stroke, w),
  spring: (val) => spring(val, { stiffness: 220, damping: 18 }),
  stickActor: (x, y, k, opts = {}) => drawActor(0, x, y, k, opts.mood || "happy"),
  badge: (x, y, text, bg = "#E03E4E", fg = "#FFFCF1", k = 1) => {
    at(x, y, k, 0, () => {
      const w = Math.max(180, text.length * 24 + 48);
      box(-w / 2, -38, w, 76, bg, ink, 4, 16);
      st.drawText(text, 0, 2, { family: "Arial, sans-serif", weight: 800, size: 32, baseline: "middle", align: "center", color: fg, role: "badge" });
    });
  },
};

${customVisualJs || "function drawSceneVisual() { return false; }"}

st.start((t) => {
  c.lineJoin = "round"; c.lineCap = "round";
  let idx = 0;
  for (let i = 0; i < SCENES.length; i++) if (t >= SCENES[i].start) idx = i;
  const s = SCENES[idx];
  const local = t - s.start;
  const { W, H, isPortrait: p, safe } = st;
  const [topCol, botCol] = PALETTES[s.palette] || PALETTES.slate;

  st.useCamera({ t, zoom: 1 + 0.025 * smoothstep(0, 4, local) }, () => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, topCol); g.addColorStop(1, botCol);
    box(0, 0, W, H, g);
    let customDrawn = false;
    if (${Boolean(customVisualJs)}) {
      try {
        c.save();
        drawSceneVisual(c, idx, local, W, H, p, safe, helper);
        c.restore();
        customDrawn = true;
      } catch (e) {
        c.restore();
        customDrawn = false;
      }
    }
    if (!customDrawn) {
      const groundY = p ? 1360 : 860;
      box(0, groundY, W, 600, "rgba(0,0,0,0.22)", ink, 4);
      drawActor(t, W / 2, groundY - 325, p ? 1.15 : 0.95, s.mood || "happy");
    }
  });

  if (s.heading) {
    st.drawText(s.heading.toUpperCase(), W / 2, safe.top + (p ? 160 : 100), {
      family: 'Arial, "Helvetica Neue", sans-serif', weight: 800,
      size: p ? 78 : 74, baseline: "middle", align: "center",
      maxWidth: safe.w - 64, color: gold, role: "title",
      strokeColor: "#0C1017", strokeWidth: 7,
    });
  }

  if (s.text) {
    const boxW = Math.min(safe.w - 48, p ? 940 : 1220);
    const y = safe.bottom - (p ? 148 : 96);
    const fontSize = p ? 31 : 30;
    box(W / 2 - boxW / 2, y - 78, boxW, 164, "rgba(10, 14, 24, 0.86)", "#FFFCF144", 2.5, 20);
    st.drawParagraph(s.text, W / 2, y - 48, boxW - 56, fontSize * 1.24, {
      family: 'Arial, "Helvetica Neue", sans-serif', weight: 700,
      size: fontSize, align: "center", baseline: "middle", color: white, role: "caption",
    });
  }
});
</script>
</body>
</html>`;
}

function normalizeVietnameseTtsText(raw) {
  return String(raw || "")
    .replace(/\r?\n+/g, ". ")
    .replace(/\.\.\.+/g, ", ")
    .replace(/(\d+)\s*%/g, "$1 phần trăm")
    .replace(/(\d+)\s*k\b/gi, "$1 nghìn")
    .replace(/(\d+)\s*tr\b/gi, "$1 triệu")
    .replace(/\b9:16\b/g, "chín chia mười sáu")
    .replace(/\b16:9\b/g, "mười sáu chia chín")
    .trim();
}

const VOICE_PRESETS = {
  "vi-VN-HoaiMyNeural": { edge: "vi-VN-HoaiMyNeural", say: "Linh", pitch: 1.0 },
  "vi-VN-NamMinhNeural": { edge: "vi-VN-NamMinhNeural", say: "Linh", pitch: 0.86 },
  "en-US-AriaNeural": { edge: "en-US-AriaNeural", say: "Samantha", pitch: 1.0 },
  "en-US-GuyNeural": { edge: "en-US-GuyNeural", say: "Daniel", pitch: 1.0 },
  "fpt:banmai": { fpt: "banmai", edge: "vi-VN-HoaiMyNeural", say: "Linh", pitch: 1.0 },
  "fpt:lannhi": { fpt: "lannhi", edge: "vi-VN-HoaiMyNeural", say: "Linh", pitch: 1.02 },
  "fpt:leminh": { fpt: "leminh", edge: "vi-VN-NamMinhNeural", say: "Linh", pitch: 0.88 },
  "fpt:minhquang": { fpt: "minhquang", edge: "vi-VN-NamMinhNeural", say: "Linh", pitch: 0.86 },
  "fpt:myan": { fpt: "myan", edge: "vi-VN-HoaiMyNeural", say: "Linh", pitch: 1.0 },
  "gemini:Kore": { gemini: "Kore", edge: "vi-VN-HoaiMyNeural", say: "Linh", pitch: 1.0 },
  "gemini:Puck": { gemini: "Puck", edge: "vi-VN-NamMinhNeural", say: "Linh", pitch: 0.88 },
  "gemini:Aoede": { gemini: "Aoede", edge: "vi-VN-HoaiMyNeural", say: "Linh", pitch: 1.0 },
  "vi": { edge: "vi-VN-HoaiMyNeural", say: "Linh", pitch: 1.0 },
  "vi-hoaimy": { edge: "vi-VN-HoaiMyNeural", say: "Linh", pitch: 1.0 },
  "vi-namminh": { edge: "vi-VN-NamMinhNeural", say: "Linh", pitch: 0.86 },
  "en-aria": { edge: "en-US-AriaNeural", say: "Samantha", pitch: 1.0 },
  "en-christopher": { edge: "en-US-GuyNeural", say: "Daniel", pitch: 1.0 },
};

const BROADCAST_AF = "highpass=f=80,acompressor=threshold=-18dB:ratio=3:attack=5:release=50:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=11";

async function synthesizeSegment({ text, outWav, voiceId, speechRate = 1.02, ffmpeg, pathEnv }) {
  const cleanText = normalizeVietnameseTtsText(text);
  if (!cleanText) return false;

  const rateClamped = Math.min(1.4, Math.max(0.75, Number(speechRate) || 1.02));
  const deltaPct = Math.round((rateClamped - 1.0) * 100);
  const edgeRate = `${deltaPct >= 0 ? "+" : ""}${deltaPct}%`;

  const preset = VOICE_PRESETS[voiceId] || VOICE_PRESETS["vi-VN-HoaiMyNeural"];
  const edgeBin = path.join(REPO_ROOT, ".venv/bin/edge-tts");

  if (preset.edge && fs.existsSync(edgeBin)) {
    const tmpMp3 = outWav.replace(/\.wav$/i, ".mp3");
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await execFileAsync(edgeBin, ["--voice", preset.edge, "--rate", edgeRate, "--text", cleanText, "--write-media", tmpMp3], {
          env: pathEnv,
          timeout: 7000,
        });
        if (fs.existsSync(tmpMp3) && fs.statSync(tmpMp3).size > 2048) {
          await execFileAsync(ffmpeg, ["-y", "-i", tmpMp3, "-af", BROADCAST_AF, "-ar", "48000", "-ac", "2", outWav, "-loglevel", "error"], { env: pathEnv });
          return true;
        }
      } catch {}
    }
  }

  const aiff = outWav.replace(/\.wav$/i, ".aiff");
  const sayRate = Math.round(185 * rateClamped);
  try {
    await execFileAsync("say", ["-v", preset.say, "-r", String(sayRate), "-o", aiff, cleanText], { env: pathEnv });
    if (fs.existsSync(aiff) && fs.statSync(aiff).size > 2048) {
      const filters = [BROADCAST_AF];
      if (preset.pitch && preset.pitch !== 1.0) {
        filters.unshift(`asetrate=44100*${preset.pitch},aresample=48000,atempo=${(1 / preset.pitch).toFixed(3)}`);
      }
      await execFileAsync(ffmpeg, ["-y", "-i", aiff, "-af", filters.join(","), "-ar", "48000", "-ac", "2", outWav, "-loglevel", "error"], { env: pathEnv });
      return true;
    }
  } catch {}
  return false;
}

async function captureSampleFrames({ htmlPath, aspect, times, outDir }) {
  const resolved = resolveTargetUrl(htmlPath, "", REPO_ROOT);
  const srv = await startStaticServer({ rootDir: REPO_ROOT, extraMount: resolved.extraMount });
  const browser = await launchHeadlessBrowser();
  const paths = [];
  try {
    const size = aspect === "9:16" ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };
    const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const extraQ = resolved.extraQuery ? `&${resolved.extraQuery}` : "";
    await page.goto(`${srv.baseUrl}${resolved.urlPath}?aspect=${encodeURIComponent(aspect)}&capture=1${extraQ}`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.READY === true, null, { timeout: 10000 });
    for (let i = 0; i < times.length; i++) {
      await page.evaluate((sec) => window.seekTo(sec), times[i]);
      await page.waitForTimeout(30);
      const outPng = path.join(outDir, `qa_frame_${i}.png`);
      await page.screenshot({ path: outPng });
      paths.push(outPng);
    }
    await ctx.close();
  } finally {
    await browser.close();
    await srv.close();
  }
  return paths;
}

export async function createStudioVideo({ title = "MAO Studio Video", aspect = "9:16", bgm = "editorial_pulse", voiceLang = "vi-VN-HoaiMyNeural", speechRate = 1.02, voiceEnabled = true, style = "auto", scenes = [], onProgress = null, useGemini = false }) {
  const emit = (step, status, detail = "") => {
    if (typeof onProgress === "function") onProgress({ step, status, detail });
  };
  if (!scenes.length) throw new Error("Cần ít nhất 1 cảnh (scene) để tạo video.");

  const slug = `studio-${Date.now()}`;
  const outRoot = path.join(REPO_ROOT, "out/studio", slug);
  fs.mkdirSync(outRoot, { recursive: true });

  const ffmpeg = findFfmpeg();
  const pyBin = findVenvPython();
  const pathEnv = { ...process.env, PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || ""}` };

  const silWav = path.join(outRoot, "sil.wav");
  await execFileAsync(ffmpeg, ["-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "0.28", silWav, "-loglevel", "error"], { env: pathEnv });

  let cursor = 0;
  const timedScenes = [];
  const concatLines = [];

  emit("tts", "in_progress", `Đang tạo giọng đọc (${scenes.length} cảnh)...`);
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const text = String(sc.text || "").trim();
    let dur = 4.0;
    if (voiceEnabled && voiceLang !== "none" && text) {
      const wav = path.join(outRoot, `seg_${i}.wav`);
      if (await synthesizeSegment({ text, outWav: wav, voiceId: voiceLang, speechRate, ffmpeg, pathEnv })) {
        dur = readWavDuration(wav);
        concatLines.push(`file 'seg_${i}.wav'`, `file 'sil.wav'`);
      }
    }
    const start = Number(cursor.toFixed(3));
    const end = Number((cursor + dur + 0.28).toFixed(3));
    timedScenes.push({
      start,
      end,
      heading: sc.heading || `Cảnh ${i + 1}`,
      text,
      visual: sc.visual || "",
      mood: sc.mood || "happy",
      palette: sc.palette || "slate",
    });
    cursor = end;
  }

  const totalDuration = Number(Math.max(4, cursor + 0.4).toFixed(2));
  let voiceWav = null;
  if (concatLines.length) {
    const concatTxt = path.join(outRoot, "concat.txt");
    fs.writeFileSync(concatTxt, concatLines.join("\n") + "\n");
    voiceWav = path.join(outRoot, "voice.wav");
    await execFileAsync(ffmpeg, ["-y", "-f", "concat", "-safe", "0", "-i", concatTxt, "-c", "copy", voiceWav, "-loglevel", "error"], { env: pathEnv });
  }

  emit("tts", "done", `Đã xong giọng đọc (${totalDuration}s).`);
  emit("scene", "in_progress", "Đang dựng mã nguồn hoạt họa HTML & kiểm tra bố cục...");

  const htmlPath = path.join(outRoot, "index.html");
  const visualPath = path.join(outRoot, "visual.js");
  let usedCustomAiHtml = false;
  let finalVisualJs = "";
  if (useGemini && getGeminiConfig().apiKey) {
    try {
      emit("scene", "in_progress", `Gemini đang vẽ song song ${timedScenes.length} cảnh (phong cách: ${style})...`);
      let customVisualJs = await generateSceneVisualsJsWithGemini({ title, aspect, timedScenes, style });
      fs.writeFileSync(htmlPath, buildSceneHtml({ id: slug, title, bgm, scenes: timedScenes, totalDuration, customVisualJs }));

      // Vision QA Loop: capture 3 frames and let Gemini Vision inspect & auto-fix if needed
      emit("scene", "in_progress", "Đang kiểm tra bố cục & tự nhìn ảnh QA bằng Gemini Vision...");
      const sampleTimes = [0, 2, 4].filter(i => i < timedScenes.length).map(i => Number(((timedScenes[i].start + timedScenes[i].end) / 2).toFixed(2)));
      const framePaths = await captureSampleFrames({ htmlPath, aspect, times: sampleTimes, outDir: outRoot });
      const improvedJs = await reviewFramesWithGeminiVision({ framePaths, timedScenes, currentVisualJs: customVisualJs }).catch(() => null);
      if (improvedJs) {
        customVisualJs = improvedJs;
        fs.writeFileSync(htmlPath, buildSceneHtml({ id: slug, title, bgm, scenes: timedScenes, totalDuration, customVisualJs }));
      }

      const qa = await runReadcheck({ target: htmlPath, aspects: [aspect], samples: 4 });
      if (!qa.passed) throw new Error("Readcheck QA chưa đạt");
      finalVisualJs = customVisualJs;
      fs.writeFileSync(visualPath, finalVisualJs);
      usedCustomAiHtml = true;
    } catch (err) {
      fs.writeFileSync(htmlPath, buildSceneHtml({ id: slug, title, bgm, scenes: timedScenes, totalDuration }));
      emit("scene", "done", `Dùng bố cục chuẩn (Gemini Visual fallback: ${err.message}).`);
    }
  } else {
    fs.writeFileSync(htmlPath, buildSceneHtml({ id: slug, title, bgm, scenes: timedScenes, totalDuration }));
  }

  const eventsPath = path.join(outRoot, "events.json");
  fs.writeFileSync(eventsPath, JSON.stringify(timedScenes.map((s, i) => ({ t: Number((s.start + 0.2).toFixed(2)), sfx: i === 0 ? "pop" : "whoosh", gain: 0.65 }))));

  if (usedCustomAiHtml) {
    emit("scene", "done", "Gemini đã dựng xong code hoạt họa riêng & đạt QA.");
  } else if (!useGemini) {
    emit("scene", "done", "Đã dựng xong scene & căn chỉnh khung hình.");
  }
  emit("audio", "in_progress", `Đang trộn nhạc nền (${bgm}) và hiệu ứng âm thanh -14 LUFS...`);

  const mixWav = path.join(outRoot, "mix.wav");
  const mixArgs = [
    path.join(REPO_ROOT, "core/audio/mix_master.py"),
    "--duration", String(totalDuration),
    "--bgm", bgm,
    "--events-json", eventsPath,
    "--out", mixWav,
  ];
  if (voiceWav) mixArgs.push("--voice", voiceWav);
  await execFileAsync(pyBin, mixArgs, { env: pathEnv });

  emit("audio", "done", "Hoàn tất trộn âm thanh chuẩn -14 LUFS.");
  emit("render", "in_progress", `Đang render video MP4 (${aspect}, 1080p, 30fps)...`);

  const mp4Name = `${slug}.mp4`;
  const mp4Path = path.join(outRoot, mp4Name);
  const posterPath = path.join(outRoot, "poster.webp");

  await renderExplainer({
    target: htmlPath,
    aspect,
    fps: 30,
    duration: totalDuration,
    outMp4: mp4Path,
    outPoster: posterPath,
    audioPath: mixWav,
  });

  emit("render", "done", "Render MP4 hoàn tất!");

  const meta = {
    id: slug,
    title,
    aspect,
    bgm,
    voiceLang,
    style,
    duration: totalDuration,
    createdAt: new Date().toISOString(),
    mp4Url: `/out/studio/${slug}/${mp4Name}`,
    posterUrl: `/out/studio/${slug}/poster.webp`,
    scenes: timedScenes.map(({ start, end, heading, text, mood, palette }) => ({ start, end, heading, text, mood, palette })),
  };
  fs.writeFileSync(path.join(outRoot, "meta.json"), JSON.stringify(meta, null, 2));

  return {
    ok: true,
    ...meta,
  };
}

export async function editStudioVideo({
  id,
  editPrompt = "",
  targetSceneIdx = -1,
  quickHeading = null,
  quickText = null,
  quickPalette = null,
  voiceLangOverride = null,
  speechRateOverride = null,
  voiceEnabledOverride = null,
  forceVoiceAll = false,
  onProgress = null,
}) {
  const emit = (step, status, detail = "") => {
    if (typeof onProgress === "function") onProgress({ step, status, detail });
  };
  const outRoot = path.join(REPO_ROOT, "out/studio", id);
  const metaPath = path.join(outRoot, "meta.json");
  if (!fs.existsSync(metaPath)) throw new Error(`Không tìm thấy dữ liệu video ${id}`);

  const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
  const ffmpeg = findFfmpeg();
  const pyBin = findVenvPython();
  const pathEnv = { ...process.env, PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || ""}` };

  let scenes = Array.isArray(meta.scenes) && meta.scenes.length ? structuredClone(meta.scenes) : [];
  if (!scenes.length) throw new Error("Video này không có dữ liệu cảnh để chỉnh sửa.");

  emit("script", "in_progress", "Đang áp dụng thay đổi nội dung & bố cục...");
  let textChanged = false;
  if (targetSceneIdx >= 0 && targetSceneIdx < scenes.length) {
    if (quickHeading !== null && quickHeading.trim()) scenes[targetSceneIdx].heading = quickHeading.trim();
    if (quickText !== null && quickText.trim() && quickText.trim() !== scenes[targetSceneIdx].text) {
      scenes[targetSceneIdx].text = quickText.trim();
      textChanged = true;
    }
    if (quickPalette) scenes[targetSceneIdx].palette = quickPalette;
  } else if (quickPalette) {
    scenes.forEach((s) => { s.palette = quickPalette; });
  }
  emit("script", "done", targetSceneIdx >= 0 ? `Đã cập nhật Cảnh ${targetSceneIdx + 1}.` : "Đã cập nhật cấu hình toàn video.");

  let totalDuration = meta.duration || 20;
  const mixWav = path.join(outRoot, "mix.wav");
  const bgm = meta.bgm || "editorial_pulse";
  const voiceLang = voiceLangOverride || meta.voiceLang || "vi-VN-HoaiMyNeural";
  const speechRate = speechRateOverride || meta.speechRate || 1.02;
  const voiceEnabled = voiceEnabledOverride !== null ? voiceEnabledOverride : (meta.voiceEnabled !== false);

  if (forceVoiceAll || textChanged || !fs.existsSync(mixWav)) {
    emit("tts", "in_progress", voiceEnabled ? `Đang tạo giọng đọc (${voiceLang}, ${speechRate}x)...` : "Đang tạo track âm thanh không lời...");
    const silWav = path.join(outRoot, "sil.wav");
    if (!fs.existsSync(silWav)) {
      await execFileAsync(ffmpeg, ["-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "0.28", silWav, "-loglevel", "error"], { env: pathEnv });
    }
    let cursor = 0;
    const concatLines = [];
    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      let dur = Math.max(2.0, (sc.end - sc.start) - 0.28);
      if (voiceEnabled && voiceLang !== "none" && sc.text) {
        const wav = path.join(outRoot, `seg_${i}.wav`);
        if (await synthesizeSegment({ text: sc.text, outWav: wav, voiceId: voiceLang, speechRate, ffmpeg, pathEnv })) {
          dur = readWavDuration(wav);
          concatLines.push(`file 'seg_${i}.wav'`, `file 'sil.wav'`);
        }
      }
      sc.start = Number(cursor.toFixed(3));
      sc.end = Number((cursor + dur + 0.28).toFixed(3));
      cursor = sc.end;
    }
    totalDuration = Number(Math.max(4, cursor + 0.4).toFixed(2));
    let voiceWav = null;
    if (concatLines.length) {
      const concatTxt = path.join(outRoot, "concat.txt");
      fs.writeFileSync(concatTxt, concatLines.join("\n") + "\n");
      voiceWav = path.join(outRoot, "voice.wav");
      await execFileAsync(ffmpeg, ["-y", "-f", "concat", "-safe", "0", "-i", concatTxt, "-c", "copy", voiceWav, "-loglevel", "error"], { env: pathEnv });
    }
    emit("tts", "done", `Đã cập nhật giọng đọc (${totalDuration}s).`);

    emit("audio", "in_progress", "Đang trộn lại âm thanh -14 LUFS...");
    const eventsPath = path.join(outRoot, "events.json");
    fs.writeFileSync(eventsPath, JSON.stringify(scenes.map((s, i) => ({ t: Number((s.start + 0.2).toFixed(2)), sfx: i === 0 ? "pop" : "whoosh", gain: 0.65 }))));
    const mixArgs = [path.join(REPO_ROOT, "core/audio/mix_master.py"), "--duration", String(totalDuration), "--bgm", bgm, "--events-json", eventsPath, "--out", mixWav];
    if (voiceWav) mixArgs.push("--voice", voiceWav);
    await execFileAsync(pyBin, mixArgs, { env: pathEnv });
    emit("audio", "done", "Đã trộn âm thanh mới.");
  } else {
    emit("tts", "done", "Giữ nguyên giọng đọc cũ (tiết kiệm thời gian).");
    emit("audio", "done", "Giữ nguyên nhạc nền -14 LUFS.");
  }

  const visualPath = path.join(outRoot, "visual.js");
  let customVisualJs = fs.existsSync(visualPath) ? fs.readFileSync(visualPath, "utf-8") : null;
  if (editPrompt && editPrompt.trim() && getGeminiConfig().apiKey) {
    emit("scene", "in_progress", "Gemini đang sửa nhân vật, bối cảnh & màu sắc theo yêu cầu...");
    customVisualJs = await editVideoWithGemini({
      editPrompt: editPrompt.trim(),
      targetSceneIdx,
      scenes,
      currentVisualJs: customVisualJs,
      style: meta.style || "auto",
    });
    fs.writeFileSync(visualPath, customVisualJs);
    emit("scene", "done", "Gemini đã chỉnh sửa xong mã đồ họa.");
  } else {
    emit("scene", "done", "Đã cập nhật màu nền & chữ hiển thị.");
  }

  const htmlPath = path.join(outRoot, "index.html");
  fs.writeFileSync(htmlPath, buildSceneHtml({ id, title: meta.title, bgm, scenes, totalDuration, customVisualJs }));

  emit("render", "in_progress", `Đang render lại MP4 (${meta.aspect || "9:16"}, 1080p)...`);
  const mp4Name = `${id}.mp4`;
  const mp4Path = path.join(outRoot, mp4Name);
  const posterPath = path.join(outRoot, "poster.webp");

  await renderExplainer({
    target: htmlPath,
    aspect: meta.aspect || "9:16",
    fps: 30,
    duration: totalDuration,
    outMp4: mp4Path,
    outPoster: posterPath,
    audioPath: mixWav,
  });

  const stamp = Date.now();
  const updatedMeta = {
    ...meta,
    duration: totalDuration,
    updatedAt: new Date().toISOString(),
    mp4Url: `/out/studio/${id}/${mp4Name}?v=${stamp}`,
    posterUrl: `/out/studio/${id}/poster.webp?v=${stamp}`,
    scenes,
  };
  fs.writeFileSync(metaPath, JSON.stringify(updatedMeta, null, 2));
  emit("render", "done", "Đã lưu trực tiếp bản sửa thành công!");

  return { ok: true, ...updatedMeta };
}

export function deleteStudioVideo(id) {
  if (!id || !/^[a-z0-9-]+$/i.test(id)) throw new Error("ID video không hợp lệ.");
  const targetDir = path.join(REPO_ROOT, "out/studio", id);
  if (!fs.existsSync(targetDir)) throw new Error("Không tìm thấy video.");
  fs.rmSync(targetDir, { recursive: true, force: true });
  return { ok: true, id };
}

export async function convertVideoAspect({ id, targetAspect, onProgress = null }) {
  const emit = (step, status, detail = "") => {
    if (typeof onProgress === "function") onProgress({ step, status, detail });
  };
  if (!id || !/^[a-z0-9-]+$/i.test(id)) throw new Error("ID video không hợp lệ.");
  if (targetAspect !== "16:9" && targetAspect !== "9:16") throw new Error("Tỷ lệ không hợp lệ.");

  const outRoot = path.join(REPO_ROOT, "out/studio", id);
  const metaPath = path.join(outRoot, "meta.json");
  const htmlPath = path.join(outRoot, "index.html");
  const mixWav = path.join(outRoot, "mix.wav");
  if (!fs.existsSync(metaPath) || !fs.existsSync(htmlPath)) {
    throw new Error("Không tìm thấy mã nguồn video để chuyển đổi.");
  }

  const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
  emit("render", "in_progress", `Đang render lại MP4 (${targetAspect}, 1080p, 30fps)...`);
  const mp4Name = `${id}.mp4`;
  const mp4Path = path.join(outRoot, mp4Name);
  const posterPath = path.join(outRoot, "poster.webp");

  await renderExplainer({
    target: htmlPath,
    aspect: targetAspect,
    fps: 30,
    duration: meta.duration || 20,
    outMp4: mp4Path,
    outPoster: posterPath,
    audioPath: fs.existsSync(mixWav) ? mixWav : null,
  });

  const stamp = Date.now();
  const updatedMeta = {
    ...meta,
    aspect: targetAspect,
    updatedAt: new Date().toISOString(),
    mp4Url: `/out/studio/${id}/${mp4Name}?v=${stamp}`,
    posterUrl: `/out/studio/${id}/poster.webp?v=${stamp}`,
  };
  fs.writeFileSync(metaPath, JSON.stringify(updatedMeta, null, 2));
  emit("render", "done", `Đã chuyển đổi sang ${targetAspect} thành công!`);
  return { ok: true, ...updatedMeta };
}
