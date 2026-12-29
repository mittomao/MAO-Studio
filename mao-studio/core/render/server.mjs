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
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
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

      if (req.method === "POST" && ["/api/improve-prompt", "/api/voice-preview", "/api/library-item"].includes(pathname)) {
        const { handleStudioAction } = await import("../studio/studio-actions.mjs");
        await handleStudioAction(req, res, pathname, path.join(REPO_ROOT, "out/studio"));
        return;
      }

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
        res.end(JSON.stringify({ videos: videos }));
        return;
      }

      if (req.method === "GET" && pathname === "/api/folders") {
        const foldersPath = path.join(REPO_ROOT, "out/studio/folders.json");
        let folders = [];
        if (fs.existsSync(foldersPath)) {
          try { folders = JSON.parse(fs.readFileSync(foldersPath, "utf-8")); } catch {}
        }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ folders: Array.isArray(folders) ? folders : [] }));
        return;
      }

      if (req.method === "POST" && pathname === "/api/folders") {
        const chunks = [];
        for await (const ch of req) chunks.push(ch);
        const body = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");
        const name = String(body.name || "").trim();
        if (!name) {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
          res.end(JSON.stringify({ error: "Tên thư mục không được trống." }));
          return;
        }
        const foldersPath = path.join(REPO_ROOT, "out/studio/folders.json");
        fs.mkdirSync(path.dirname(foldersPath), { recursive: true });
        let folders = [];
        if (fs.existsSync(foldersPath)) {
          try { folders = JSON.parse(fs.readFileSync(foldersPath, "utf-8")); } catch {}
        }
        if (!Array.isArray(folders)) folders = [];
        const palette = ["#22d3ee", "#a855f7", "#34d399", "#fbbf24", "#f472b6"];
        let folder;
        if (body.id) {
          folder = folders.find((f) => f.id === body.id);
          if (folder) folder.name = name;
        }
        if (!folder) {
          folder = {
            id: `fld-${Date.now().toString(36)}`,
            name,
            color: body.color || palette[folders.length % palette.length],
          };
          folders.push(folder);
        }
        fs.writeFileSync(foldersPath, JSON.stringify(folders, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ folder, folders }));
        return;
      }

      if (req.method === "DELETE" && pathname.startsWith("/api/folders/")) {
        const folderId = pathname.slice("/api/folders/".length);
        const foldersPath = path.join(REPO_ROOT, "out/studio/folders.json");
        let folders = [];
        if (fs.existsSync(foldersPath)) {
          try { folders = JSON.parse(fs.readFileSync(foldersPath, "utf-8")); } catch {}
        }
        folders = Array.isArray(folders) ? folders.filter((f) => f.id !== folderId) : [];
        fs.mkdirSync(path.dirname(foldersPath), { recursive: true });
        fs.writeFileSync(foldersPath, JSON.stringify(folders, null, 2));

        const studioDir = path.join(REPO_ROOT, "out/studio");
        if (fs.existsSync(studioDir)) {
          for (const dir of fs.readdirSync(studioDir)) {
            const mp = path.join(studioDir, dir, "meta.json");
            if (!fs.existsSync(mp)) continue;
            try {
              const meta = JSON.parse(fs.readFileSync(mp, "utf-8"));
              if (meta.folderId === folderId) {
                meta.folderId = null;
                fs.writeFileSync(mp, JSON.stringify(meta, null, 2));
              }
            } catch {}
          }
        }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ ok: true, folders }));
        return;
      }

      if (req.method === "PATCH" && pathname.startsWith("/api/videos/") && pathname.endsWith("/folder")) {
        const id = pathname.slice("/api/videos/".length, -"/folder".length);
        const chunks = [];
        for await (const ch of req) chunks.push(ch);
        const body = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");
        const mp = path.join(REPO_ROOT, "out/studio", id, "meta.json");
        if (!fs.existsSync(mp)) {
          res.writeHead(404, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
          res.end(JSON.stringify({ error: "Không tìm thấy video." }));
          return;
        }
        const meta = JSON.parse(fs.readFileSync(mp, "utf-8"));
        meta.folderId = body.folderId || null;
        fs.writeFileSync(mp, JSON.stringify(meta, null, 2));
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ ok: true, video: meta }));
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
            speakerVoicesOverride: body.speakerVoices,
            voiceLangOverride: body.voiceLang || null,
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
            quickSpeaker: body.quickSpeaker,
            voiceLangOverride: body.voiceLang || null,
            speakerVoicesOverride: body.speakerVoices,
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

          const {resolvePair}=await import("../studio/voice-track.mjs");
          const speakerVoices=resolvePair(style,[],body.speakerVoices);
          let plan;
          if (cfg.apiKey) {
            sendEvent("step", { step: "script", status: "in_progress", detail: `Đang gọi ${cfg.model} sáng tác kịch bản riêng...` });
            plan = await generatePlanWithGemini({ prompt: promptText, aspect, voiceLang, style, speakerVoices });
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
            speakerVoices,
            speechRate,
            voiceEnabled,
            style,
            env: plan.env || "street",
            folderId: body.folderId || null,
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
        const isDistRoute =
          rootDir === REPO_ROOT &&
          fs.existsSync(distPath) &&
          (pathname === "/" || (pathname.startsWith("/assets/") && fs.existsSync(path.resolve(distPath, rel))));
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
      const headers = {
        "Content-Type": mime,
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      };
      // Browsers need byte ranges to seek beyond the buffered preview.
      let range;
      if (ext === ".mp4") {
        const { size } = fs.statSync(targetPath);
        headers["Accept-Ranges"] = "bytes";
        headers["Content-Length"] = size;
        const match = /^bytes=(\d*)-(\d*)$/i.exec(req.headers.range || "");
        if (req.method === "GET" && match && (match[1] || match[2])) {
          const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
          const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
          if (start > end) {
            res.writeHead(416, { "Content-Range": `bytes */${size}` });
            res.end();
            return;
          }
          range = { start, end };
          headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
          headers["Content-Length"] = end - start + 1;
        }
      }
      res.writeHead(range ? 206 : 200, headers);
      if (req.method === "HEAD") return res.end();
      const stream = fs.createReadStream(targetPath, range);
      res.on("close", () => stream.destroy());
      stream.on("error", (error) => res.destroy(error));
      stream.pipe(res);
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
  startStaticServer({ port }).then(({ baseUrl, server }) => {
    // Let active renders finish before the development watcher replaces this process.
    process.once("SIGTERM", () => server.close(() => process.exit(0)));
    console.log(`MAO STUDIO đang chạy tại: ${baseUrl}/`);
    console.log(`Thư viện mẫu (Tùy chọn): ${baseUrl}/docs/index.html`);
  });
}
