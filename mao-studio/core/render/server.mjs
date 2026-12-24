#!/usr/bin/env node
/**
 * explainer-video · core/render/server.mjs
 * Zero-dependency static HTTP server for deterministic headless rendering & local live preview.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "../..");

export function isDirectCliRun(importMetaUrl) {
  if (!process.argv[1]) return false;
  const selfAbs = path.resolve(fileURLToPath(importMetaUrl));
  const argAbs = path.resolve(process.argv[1]);
  try {
    return fs.realpathSync(selfAbs) === fs.realpathSync(argAbs);
  } catch {
    return process.platform === "win32"
      ? selfAbs.toLowerCase() === argAbs.toLowerCase()
      : selfAbs === argAbs;
  }
}

let cachedPythonAll = null;
let cachedPythonImaging = null;

export function resolvePythonBin({ imaging = false } = {}) {
  const envBin = process.env.EXPLAINER_PYTHON || process.env.PYTHON;
  if (envBin) return envBin;
  if (imaging && cachedPythonImaging) return cachedPythonImaging;
  if (!imaging && cachedPythonAll) return cachedPythonAll;

  const venvPy = process.platform === "win32"
    ? path.join(REPO_ROOT, ".venv/Scripts/python.exe")
    : path.join(REPO_ROOT, ".venv/bin/python3");
  const baseCandidates =
    process.platform === "win32" ? ["python", "python3", "py"] : ["python3", "python"];
  const candidates = fs.existsSync(venvPy) ? [venvPy, ...baseCandidates] : baseCandidates;

  for (const bin of candidates) {
    const check = imaging
      ? "import sys, numpy, PIL; assert sys.version_info[0] >= 3"
      : "import sys; assert sys.version_info[0] >= 3";
    const res = spawnSync(bin, ["-c", check], { stdio: "ignore", windowsHide: true });
    if (res.status === 0) {
      if (imaging) cachedPythonImaging = bin;
      else cachedPythonAll = bin;
      return bin;
    }
  }
  return imaging ? resolvePythonBin({ imaging: false }) : (process.platform === "win32" ? "python" : "python3");
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".md": "text/markdown; charset=utf-8",
};

export function startStaticServer({ rootDir = REPO_ROOT, extraMount = null, port = 0, host = "localhost" } = {}) {
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        });
        res.end();
        return;
      }

      const parsed = new URL(req.url || "/", `http://${host}`);
      let pathname = decodeURIComponent(parsed.pathname);

      if (req.method === "GET" && pathname === "/api/status") {
        const { getGeminiConfig } = await import("../studio/gemini-agent.mjs");
        const cfg = getGeminiConfig();
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ geminiConfigured: Boolean(cfg.apiKey), model: cfg.model }));
        return;
      }

      if (req.method === "GET" && pathname === "/api/templates") {
        const { loadStyleTemplates } = await import("../studio/gemini-agent.mjs");
        const templates = loadStyleTemplates();
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ templates }));
        return;
      }

      if (req.method === "GET" && pathname === "/api/videos") {
        const studioDir = path.join(REPO_ROOT, "out/studio");
        const videos = [];
        if (fs.existsSync(studioDir)) {
          for (const dir of fs.readdirSync(studioDir)) {
            const metaPath = path.join(studioDir, dir, "meta.json");
            const mp4Path = path.join(studioDir, dir, `${dir}.mp4`);
            if (fs.existsSync(metaPath)) {
              try {
                videos.push(JSON.parse(fs.readFileSync(metaPath, "utf-8")));
              } catch {}
            } else if (fs.existsSync(mp4Path)) {
              videos.push({
                id: dir,
                title: dir,
                aspect: "9:16",
                duration: 0,
                createdAt: fs.statSync(mp4Path).mtime.toISOString(),
                mp4Url: `/out/studio/${dir}/${dir}.mp4`,
                posterUrl: `/out/studio/${dir}/poster.webp`,
              });
            }
          }
        }
        videos.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ videos: videos.slice(0, 60) }));
        return;
      }

      if (req.method === "DELETE" && pathname.startsWith("/api/videos/")) {
        const id = pathname.slice("/api/videos/".length);
        const { deleteStudioVideo } = await import("../studio/studio-renderer.mjs");
        const result = deleteStudioVideo(id);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify(result));
        return;
      }

      if (req.method === "POST" && pathname === "/api/convert-aspect") {
        const chunks = [];
        for await (const ch of req) chunks.push(ch);
        const body = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");

        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
          "Access-Control-Allow-Origin": "*",
        });
        const sendEvent = (event, data) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };
        try {
          const { convertVideoAspect } = await import("../studio/studio-renderer.mjs");
          const result = await convertVideoAspect({
            id: body.id,
            targetAspect: body.targetAspect,
            onProgress: (ev) => sendEvent("step", ev),
          });
          sendEvent("done", result);
        } catch (err) {
          sendEvent("error", { error: err.message || String(err) });
        } finally {
          res.end();
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/voiceover-all") {
        const chunks = [];
        for await (const ch of req) chunks.push(ch);
        const body = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");

        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
          "Access-Control-Allow-Origin": "*",
        });
        const sendEvent = (event, data) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        try {
          const { editStudioVideo } = await import("../studio/studio-renderer.mjs");
          const result = await editStudioVideo({
            id: body.id,
            voiceLangOverride: body.voiceLang || "vi-VN-HoaiMyNeural",
            speechRateOverride: Number(body.speechRate || 1.02),
            voiceEnabledOverride: body.voiceEnabled !== false,
            forceVoiceAll: true,
            onProgress: (ev) => sendEvent("step", ev),
          });
          sendEvent("done", result);
        } catch (err) {
          sendEvent("error", { error: err.message || String(err) });
        } finally {
          res.end();
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/edit-video") {
        const chunks = [];
        for await (const ch of req) chunks.push(ch);
        const body = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");

        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
          "Access-Control-Allow-Origin": "*",
        });
        const sendEvent = (event, data) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        try {
          const { editStudioVideo } = await import("../studio/studio-renderer.mjs");
          const result = await editStudioVideo({
            id: body.id,
            editPrompt: body.editPrompt || "",
            targetSceneIdx: typeof body.targetSceneIdx === "number" ? body.targetSceneIdx : -1,
            quickHeading: body.quickHeading ?? null,
            quickText: body.quickText ?? null,
            quickPalette: body.quickPalette ?? null,
            onProgress: (ev) => sendEvent("step", ev),
          });
          sendEvent("done", result);
        } catch (err) {
          sendEvent("error", { error: err.message || String(err) });
        } finally {
          res.end();
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/prompt-render") {
        const chunks = [];
        for await (const ch of req) chunks.push(ch);
        const body = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");

        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
          "Access-Control-Allow-Origin": "*",
        });
        const sendEvent = (event, data) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        try {
          const { getGeminiConfig, generatePlanWithGemini } = await import("../studio/gemini-agent.mjs");
          const { buildScriptFromPrompt } = await import("../studio/prompt-engine.mjs");
          const { createStudioVideo } = await import("../studio/studio-renderer.mjs");
          const cfg = getGeminiConfig();
          const promptText = body.prompt || "Tạo clip người que giải trí";
          const aspect = body.aspect || "9:16";
          const voiceLang = body.voiceLang || "vi-VN-HoaiMyNeural";
          const speechRate = Number(body.speechRate || 1.02);
          const voiceEnabled = body.voiceEnabled !== false;
          const style = body.style || "auto";

          let plan;
          if (cfg.apiKey) {
            sendEvent("step", { step: "script", status: "in_progress", detail: `Đang gọi ${cfg.model} sáng tác kịch bản riêng...` });
            plan = await generatePlanWithGemini({ prompt: promptText, aspect, voiceLang, style });
            sendEvent("step", { step: "script", status: "done", detail: `Gemini đã lập kịch bản "${plan.title}" (${plan.scenes.length} cảnh).`, plan });
          } else {
            sendEvent("step", { step: "script", status: "in_progress", detail: "Chưa có GEMINI_API_KEY trong .env — đang dùng chế độ mẫu..." });
            plan = buildScriptFromPrompt(promptText);
            sendEvent("step", { step: "script", status: "done", detail: `Chế độ mẫu (chưa có GEMINI_API_KEY): "${plan.title}".`, plan });
          }

          const result = await createStudioVideo({
            title: plan.title,
            aspect,
            bgm: body.bgm || plan.bgm,
            voiceLang,
            speechRate,
            voiceEnabled,
            style,
            scenes: plan.scenes,
            useGemini: Boolean(cfg.apiKey),
            onProgress: (ev) => sendEvent("step", ev),
          });
          sendEvent("done", result);
        } catch (err) {
          sendEvent("error", { error: err.message || String(err) });
        } finally {
          res.end();
        }
        return;
      }

      let targetPath = null;
      if (extraMount && pathname.startsWith("/external/")) {
        const rel = pathname.slice("/external/".length);
        targetPath = path.resolve(extraMount, rel);
        if (!targetPath.startsWith(path.resolve(extraMount))) {
          res.writeHead(403);
          res.end("Forbidden");
          return;
        }
      } else {
        const rel = pathname.replace(/^\/+/, "");
        const distPath = path.join(REPO_ROOT, "dist");
        const isDistRoute = rootDir === REPO_ROOT && fs.existsSync(distPath) && (pathname === "/" || pathname.startsWith("/assets/"));
        targetPath = isDistRoute ? path.resolve(distPath, rel || "index.html") : path.resolve(rootDir, rel);
        if (!targetPath.startsWith(path.resolve(isDistRoute ? distPath : rootDir))) {
          res.writeHead(403);
          res.end("Forbidden");
          return;
        }
      }

      if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
        targetPath = path.join(targetPath, "index.html");
      }

      if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
        if (pathname === "/favicon.ico") {
          const fallbackIcon = path.join(REPO_ROOT, "docs/logo.svg");
          if (fs.existsSync(fallbackIcon)) {
            res.writeHead(200, { "Content-Type": "image/svg+xml" });
            fs.createReadStream(fallbackIcon).pipe(res);
            return;
          }
        }
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(`Not found: ${pathname}`);
        return;
      }

      const ext = path.extname(targetPath).toLowerCase();
      const mime = MIME_TYPES[ext] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": mime,
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      });
      fs.createReadStream(targetPath).pipe(res);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(String(err));
    }
  });

  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(port, host, () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      resolve({
        server,
        port: actualPort,
        baseUrl: `http://${host}:${actualPort}`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  const portIdx = args.indexOf("--port");
  const port = portIdx >= 0 ? Number(args[portIdx + 1]) : 4173;
  startStaticServer({ port }).then(({ baseUrl }) => {
    console.log(`MAO STUDIO đang chạy tại: ${baseUrl}/`);
    console.log(`Thư viện mẫu (Tùy chọn): ${baseUrl}/docs/index.html`);
  });
}
