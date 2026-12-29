import fs from "node:fs";
import path from "node:path";
import { REPO_ROOT } from "../render/server.mjs";

export function loadStudioEnv() {
  const envPath = path.join(REPO_ROOT, ".env");
  const env = { ...process.env };
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf-8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq > 0) {
        const key = trimmed.slice(0, eq).trim();
        let val = trimmed.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (val) env[key] = val;
      }
    }
  }
  return env;
}

export function getGeminiConfig() {
  const env = loadStudioEnv();
  return {
    apiKey: env.GEMINI_API_KEY || "",
    model: env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  };
}

const STYLE_GUIDES = {
  "auto": "Choose rich saturated colors, bold #17171D outlines (3-5px), expressive characters and recognizable props.",
  "stick-qa-history": "History Matters style: slate-blue/teal backgrounds (#487396, #355570), rectangular-headed stick characters via helper.stickActor(), bold #17171D ink outlines, gold #F9C34D and red #E03E4E callouts/stamps.",
  "casually-minimal-doodle": "Casually Explained style: clean off-white/cream paper or soft slate backgrounds, minimal deadpan stick figures with expressive eyebrows, simple hilarious charts/arrows.",
  "kurzgesagt-cosmos": "Kurzgesagt style: deep space/vibrant flat vector gradients (#0B132B, #1C2541), glowing orbs, cute rounded geometric icons, crisp layered shapes without harsh black outlines.",
  "dayone-docu-essay": "DayOne poetic essay style: atmospheric sunset/night gradients (#181E2E, #4A334D, #C97A57), warm golden highlights (#F9C34D), silhouettes, gentle floating particles.",
};

let _cachedTemplates = null;

export function loadStyleTemplates() {
  if (_cachedTemplates) return _cachedTemplates;
  const stylesDir = path.join(REPO_ROOT, "styles");
  if (!fs.existsSync(stylesDir)) return [];
  const items = [];
  for (const entry of fs.readdirSync(stylesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const jsonPath = path.join(stylesDir, entry.name, "style.json");
    if (!fs.existsSync(jsonPath)) continue;
    try {
      const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
      items.push({
        id: data.id || entry.name,
        order: Number(data.order) || 999,
        station: data.station || "other",
        stationTitle: data.stationTitleEn || data.station || "Other",
        title: data.titleEn || entry.name,
        tagline: data.taglineEn || "",
        palette: Array.isArray(data.palette) ? data.palette.slice(0, 5) : [],
        bgm: data.bgm || "editorial_pulse",
        bestFor: Array.isArray(data.bestForEn) ? data.bestForEn.slice(0, 3) : [],
        duration: Number(data.duration) || 20,
        supports: Array.isArray(data.supports) ? data.supports : ["16:9", "9:16"],
      });
    } catch {}
  }
  items.sort((a, b) => a.order - b.order);
  _cachedTemplates = items;
  return items;
}

export function resolveStyleGuide(styleId) {
  if (!styleId || styleId === "auto") {
    return { desc: STYLE_GUIDES.auto, bgmHint: "", palette: [] };
  }
  const tpl = loadStyleTemplates().find((t) => t.id === styleId);
  const legacy = STYLE_GUIDES[styleId] || "";
  if (!tpl) {
    return { desc: legacy || STYLE_GUIDES.auto, bgmHint: "", palette: [] };
  }
  let styleMdExcerpt = "";
  const mdPath = path.join(REPO_ROOT, "styles", tpl.id, "STYLE.md");
  if (fs.existsSync(mdPath)) {
    try {
      styleMdExcerpt = fs
        .readFileSync(mdPath, "utf-8")
        .replace(/^#[^\n]*\n+/, "")
        .slice(0, 900)
        .trim();
    } catch {}
  }
  const paletteStr = tpl.palette.length
    ? `Exact color palette (MUST USE): ${tpl.palette.join(", ")} (primary accents: ${tpl.palette[2] || tpl.palette[0]}, ${tpl.palette[3] || tpl.palette[1]}).`
    : "";
  const bestForStr = tpl.bestFor.length ? `Best for: ${tpl.bestFor.join("; ")}.` : "";
  return {
    desc: `${legacy ? legacy + " " : ""}Template "${tpl.title}" (${tpl.id} · ${tpl.stationTitle}): ${tpl.tagline} ${paletteStr} ${bestForStr}${styleMdExcerpt ? `\nStyle Reference:\n${styleMdExcerpt}` : ""}`,
    bgmHint: tpl.bgm || "",
    palette: tpl.palette || [],
  };
}

async function callGemini({ parts, responseMimeType = "text/plain", temperature = 0.7 }) {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) throw new Error("Chưa cấu hình GEMINI_API_KEY trong mao-studio/.env");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { temperature, responseMimeType },
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!text) throw new Error("Gemini không trả về nội dung.");
      return text;
    }

    const errText = await res.text().catch(() => res.statusText);
    if ((res.status === 503 || res.status === 429) && attempt < 2) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      continue;
    }
    throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 300)}`);
  }
}

export async function generatePlanWithGemini({ prompt, aspect = "9:16", voiceLang = "vi-hoaimy", style = "auto", speakerVoices = null }) {
  const isBilingual = style === "bilingual-shadowing-reel";
  const isVi = speakerVoices ? speakerVoices.A.startsWith("vi") : voiceLang.startsWith("vi") || voiceLang === "none";
  const langInstruction = isVi ? "Vietnamese (Tiếng Việt tự nhiên, súc tích, cuốn hút)" : "English (natural, punchy)";
  const { desc: styleDesc, bgmHint } = resolveStyleGuide(style);

  const sysPrompt = isBilingual
    ? `You are an expert bilingual English-Vietnamese language-learning video director.
User request: ${JSON.stringify(prompt)}
Target aspect ratio: ${aspect}
Visual style: ${styleDesc}

Create an 8-turn natural, beginner-friendly English dialogue with Vietnamese translations as strict JSON:
{
  "title": "Short engaging title in Vietnamese (max 60 chars)",
  "bgm": "bento_warm",
  "env": "one of: street, park, cafe, classroom, rain, night",
  "scenes": [
    {
      "speaker": "A or B (alternate A and B)",
      "heading": "Speaker A or Speaker B",
      "text": "Short, natural spoken English sentence (3-10 words).",
      "viText": "Natural Vietnamese translation of the English sentence.",
      "visual": "Specific prop, object, sign, or symbol illustrating this exact sentence (e.g., glowing train station sign, steaming coffee cup, decorated pine tree, traffic light, clock, rain cloud) — NO people.",
      "mood": "one of: happy, flat, angry, shock, sad",
      "palette": "slate"
    }
  ]
}
Make sure there are 8 to 10 conversational turns directly about the user's topic, alternating between speaker A (Luna, female, left) and speaker B (Milo, male, right). Never include speaker labels in text or assign TTS voices.`
    : `You are an expert short-form explainer video director.
User request: ${JSON.stringify(prompt)}
Target aspect ratio: ${aspect}
Visual style: ${styleDesc}
${bgmHint ? `Preferred BGM track: ${bgmHint}` : ""}
Narration language: ${langInstruction}
${speakerVoices?"Write a dialogue with one speaker per scene. Alternate between A (Luna, female, left) and B (Milo, male, right). Add the speaker field as A or B for every scene. Keep names and speaker labels out of spoken text. Do not assign voice IDs.":""}

Create a 6-scene video plan (total spoken duration ~28-35 seconds) as strict JSON:
{
  "title": "Short engaging title (max 60 chars)",
  "bgm": "one of: editorial_pulse, minimal_pad, docu_drone, bento_warm, cyber_grid, finance_drive",
  "scenes": [
    {
      "heading": "2-5 WORD UPPERCASE ON-SCREEN TITLE",
      "text": "2 crisp, engaging spoken sentences (20-32 words total) in ${langInstruction}.",
      "visual": "Detailed description of the custom 2D illustration, characters, props, colors, and animation to draw for this specific scene.",
      "mood": "one of: happy, flat, angry, shock, sad",
      "palette": "one of: slate, sunset, dark, crimson"
    }
  ]
}
Make sure there are 6 scenes, each 20-32 words, directly about the user's request, and each scene has a DIFFERENT visual setting and props.`;

  const raw = await callGemini({ parts: [{ text: sysPrompt }], responseMimeType: "application/json" });
  const parsed = JSON.parse(raw);
  if (!parsed?.scenes?.length) throw new Error("Gemini trả về kịch bản rỗng.");
  if (bgmHint && !isBilingual) parsed.bgm = bgmHint;
  return parsed;
}

async function generateSingleSceneFn({ scene, idx, aspect, style }) {
  const { desc: styleDesc, palette } = resolveStyleGuide(style);
  const paletteNote = palette.length
    ? `- Exact template colors (also available in \`helper.palette\`): ${palette.join(", ")}.`
    : "";
  const stageBounds =
    style === "bilingual-shadowing-reel"
      ? "CRITICAL: Two 3D characters stand on the LEFT (0..0.33*W) and RIGHT (0.67*W..W). Anything outside the center gap is clipped! Do NOT draw people, stickActor(), cards, grids, or background fills! Leave the canvas transparent and draw ONLY 1 crisp floating prop/icon/object centered at (W*0.5, H*0.38) within width <= W*0.28 and height <= H*0.52 (x in [W*0.36, W*0.64], y in [H*0.12, H*0.64])."
      : "Draw inside the center stage area: x in [W*0.12, W*0.88], y in [H*0.24, H*0.74].";
  const sysPrompt = `You are a Canvas 2D motion graphics artist.
Write ONLY the JavaScript function \`function drawScene_${idx}(c, t, W, H, p, safe, helper)\` for Scene ${idx + 1} (${aspect}).

Scene specification:
- Heading: ${JSON.stringify(scene.heading)}
- Visual to draw: ${JSON.stringify(scene.visual)}
- Mood: ${JSON.stringify(scene.mood)}
- Style: ${styleDesc}
${paletteNote}

Available \`helper\` functions you can call (or use raw \`c\` CanvasRenderingContext2D):
- \`helper.stickActor(x, y, scale, { mood, tilt, walk, gaze })\` — draws an expressive rectangular-headed stick character (mood: "happy"|"flat"|"angry"|"shock"|"sad"). Height ~350*scale.
- \`helper.box(x, y, w, h, fill, stroke, lw, radius)\`
- \`helper.oval(x, y, rx, ry, fill, stroke, lw)\`
- \`helper.badge(x, y, text, bgColor, textColor, scale)\`
- \`helper.spring(t)\` — smooth spring 0->1

Layout rules (CRITICAL):
- ${stageBounds}
- Do NOT draw the top heading or bottom subtitle (the host engine draws them).
- Draw rich, recognizable props/objects/backgrounds specific to "${scene.visual}" (e.g. vegetables, kitchen, fridge, phone, globe, desk, charts, speech bubbles, speed lines) with smooth \`Math.sin(t * 3)\` animation.
- NEVER use \`Math.random()\` or \`Date.now()\`.
- Output ONLY valid JavaScript starting with \`function drawScene_${idx}(c, t, W, H, p, safe, helper) {\` and ending with \`}\`. No markdown fences.`;

  let js = await callGemini({ parts: [{ text: sysPrompt }], responseMimeType: "text/plain" });
  js = js.replace(/^```(?:javascript|js)?\s*/i, "").replace(/```\s*$/i, "").trim();
  if (!js.includes(`function drawScene_${idx}`)) {
    throw new Error(`Invalid function for scene ${idx}`);
  }
  // Validate syntax
  new Function("c", "t", "W", "H", "p", "safe", "helper", js);
  return js;
}

export async function generateSceneVisualsJsWithGemini({ title, aspect, timedScenes, style = "auto" }) {
  const fns = await Promise.all(
    timedScenes.map((scene, idx) =>
      generateSingleSceneFn({ scene, idx, aspect, style }).catch(() => {
        return `function drawScene_${idx}(c, t, W, H, p, safe, helper) {
          const gy = p ? 1360 : 860;
          helper.box(0, gy, W, 600, "rgba(0,0,0,0.22)", "#17171D", 4);
          helper.stickActor(W / 2, gy - 325, p ? 1.15 : 0.95, { mood: ${JSON.stringify(scene.mood || "happy")} });
        }`;
      })
    )
  );

  const switchCases = timedScenes.map((_, i) => `case ${i}: drawScene_${i}(c, t, W, H, p, safe, helper); break;`).join("\n    ");
  return `${fns.join("\n\n")}

function drawSceneVisual(c, idx, t, W, H, p, safe, helper) {
  switch (idx) {
    ${switchCases}
  }
}`;
}

export async function reviewFramesWithGeminiVision({ framePaths, timedScenes, currentVisualJs }) {
  const parts = [
    {
      text: `You are a senior motion graphics art director reviewing rendered PNG frames of a video.
Check these ${framePaths.length} frames for visual quality:
1. Are the illustrations clearly visible, well-centered between y=24% and y=74%, and NOT overlapping the top title or bottom subtitle?
2. Are the props/objects recognizable and matching the scenes?
If everything looks good, reply with exactly: OK
If any scene looks broken, empty, or overlapping, reply with an improved complete \`drawSceneVisual\` JavaScript code (and all \`drawScene_i\` functions) fixing the layout/visuals, with NO markdown fences.
CRITICAL: You MUST keep the exact function signature \`function drawSceneVisual(c, idx, t, W, H, p, safe, helper)\` (8 parameters, with \`idx\` as the 2nd parameter!).

Scenes:
${JSON.stringify(timedScenes.map((s, i) => ({ idx: i, heading: s.heading, visual: s.visual })), null, 2)}

Current JS:
${currentVisualJs.slice(0, 6000)}`,
    },
  ];

  for (const fp of framePaths) {
    if (fs.existsSync(fp)) {
      parts.push({
        inlineData: {
          mimeType: "image/png",
          data: fs.readFileSync(fp).toString("base64"),
        },
      });
    }
  }

  const reply = (await callGemini({ parts, responseMimeType: "text/plain", temperature: 0.4 })).trim();
  if (reply === "OK" || reply.startsWith("OK")) return null;
  const cleaned = reply.replace(/^```(?:javascript|js)?\s*/i, "").replace(/```\s*$/i, "").trim();
  if (/function\s+drawSceneVisual\s*\(\s*c\s*,\s*idx\s*,/.test(cleaned) && cleaned.includes("function drawScene_0")) {
    new Function("c", "idx", "t", "W", "H", "p", "safe", "helper", cleaned);
    return cleaned;
  }
  return null;
}

export async function editVideoWithGemini({ editPrompt, targetSceneIdx = -1, scenes = [], currentVisualJs = "", style = "auto" }) {
  const { desc: styleDesc } = resolveStyleGuide(style);
  const scopeDesc = targetSceneIdx >= 0
    ? `Modify ONLY Scene ${targetSceneIdx + 1} (function drawScene_${targetSceneIdx}) while keeping all other drawScene_i functions intact.`
    : `Apply the requested edit across all scenes (drawScene_0 .. drawScene_${scenes.length - 1}).`;

  const baseJs = currentVisualJs || scenes.map((s, i) => `function drawScene_${i}(c, t, W, H, p, safe, helper) {
  const gy = p ? 1360 : 860;
  helper.box(0, gy, W, 600, "rgba(0,0,0,0.22)", "#17171D", 4);
  helper.stickActor(W / 2, gy - 325, p ? 1.15 : 0.95, { mood: ${JSON.stringify(s.mood || "happy")} });
}`).join("\n\n") + `\n\nfunction drawSceneVisual(c, idx, t, W, H, p, safe, helper) {\n  switch (idx) {\n${scenes.map((_, i) => `    case ${i}: drawScene_${i}(c, t, W, H, p, safe, helper); break;`).join("\n")}\n  }\n}`;

  const sysPrompt = `You are an expert Canvas 2D motion graphics editor.
User edit instruction: ${JSON.stringify(editPrompt)}
Scope: ${scopeDesc}
Style: ${styleDesc}

Scenes context:
${JSON.stringify(scenes.map((s, i) => ({ idx: i, heading: s.heading, text: s.text, mood: s.mood })), null, 2)}

Current JavaScript code:
${baseJs}

Rules:
- Apply the user's requested changes (character, outfit, background, colors, props, objects, lighting) clearly and artistically.
- Keep all \`drawScene_0\`..\`drawScene_${scenes.length - 1}\` functions and \`function drawSceneVisual(c, idx, t, W, H, p, safe, helper)\`.
- Keep drawings inside y in [H*0.24, H*0.74] so they never overlap the top title or bottom subtitle.
- NEVER use \`Math.random()\` or \`Date.now()\`.
- Output ONLY valid JavaScript with NO markdown fences.`;

  let js = await callGemini({ parts: [{ text: sysPrompt }], responseMimeType: "text/plain", temperature: 0.5 });
  js = js.replace(/^```(?:javascript|js)?\s*/i, "").replace(/```\s*$/i, "").trim();
  if (!js.includes("function drawSceneVisual")) {
    throw new Error("Mã chỉnh sửa từ Gemini không hợp lệ.");
  }
  new Function("c", "idx", "t", "W", "H", "p", "safe", "helper", js);
  return js;
}

export async function improveStudioPrompt(prompt, aspect) {
  const text = await callGemini({
    temperature: 0.4,
    responseMimeType: "application/json",
    parts: [{
      text: `Viết lại ý tưởng làm video theo tỷ lệ ${aspect} thành một yêu cầu sản xuất ngắn, rõ và cụ thể, cùng ngôn ngữ với bản gốc. Giữ nguyên chủ đề, nhân vật, thời lượng và các ràng buộc đã có. Không bịa dữ kiện. Trả về một đối tượng JSON gồm ba chuỗi {"opening":"Chủ đề và mở đầu","main":"Diễn biến và hình ảnh","ending":"Kết thúc"}. Mỗi phần là một câu hoàn chỉnh, tổng cộng tối đa 100 từ, không Markdown. Ý tưởng gốc: ${JSON.stringify(prompt)}`,
    }],
  });
  const result = JSON.parse(text);
  const sections = [result?.opening, result?.main, result?.ending];
  if (!sections.every(part => typeof part === "string" && part.trim())) {
    throw new Error("Gợi ý chưa đầy đủ.");
  }
  return sections.map(part => part.trim()).join("\n");
}
