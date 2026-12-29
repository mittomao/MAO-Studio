import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export async function updateLibraryItem(root, id, action, title) {
  if (!/^studio-[a-z0-9-]+$/i.test(id)) throw new Error("Video không hợp lệ");
  const dir = path.join(root, id);
  const metaFile = path.join(dir, "meta.json");
  const meta = JSON.parse(await fs.readFile(metaFile, "utf8"));
  if (action === "rename") {
    if (typeof title !== "string" || !title.trim() || title.length > 160) throw new Error("Tên không hợp lệ");
    meta.title = title.trim();
    const tmp = metaFile + ".tmp." + randomUUID();
    await fs.writeFile(tmp, JSON.stringify(meta, null, 2));
    await fs.rename(tmp, metaFile);
    return meta;
  }
  if (action !== "duplicate") throw new Error("Thao tác không hợp lệ");
  const copyId = "studio-" + randomUUID();
  const dest = path.join(root, copyId);
  await fs.mkdir(dest);
  try {
    for (const file of await fs.readdir(dir, { withFileTypes: true })) {
      if (
        !file.isFile() ||
        ![
          "index.html",
          "events.json",
          "mix.wav",
          "voice.wav",
          "poster.webp",
          "visual.js",
          id + ".mp4",
        ].includes(file.name)
      )
        continue;
      await fs.copyFile(path.join(dir, file.name), path.join(dest, file.name.replace(id, copyId)));
    }
    await fs.access(path.join(dest, copyId + ".mp4"));
    const base = "/out/studio/" + copyId + "/";
    const copy = {
      ...meta,
      id: copyId,
      title: meta.title + " (bản sao)",
      createdAt: new Date().toISOString(),
      mp4Url: base + copyId + ".mp4",
      posterUrl: base + "poster.webp",
    };
    await fs.writeFile(path.join(dest, "meta.json"), JSON.stringify(copy, null, 2));
    return copy;
  } catch (error) {
    await fs.rm(dest, { recursive: true, force: true });
    throw error;
  }
}

export async function handleStudioAction(req, res, pathname, root) {
  const json = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(data));
  };
  try {
    if (!req.headers["content-type"]?.startsWith("application/json"))
      return json(415, { error: "Cần dữ liệu JSON." });
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 65536) return json(413, { error: "Nội dung quá dài." });
      chunks.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (pathname === "/api/library-item") {
      const video = await updateLibraryItem(root, body.id, body.action, body.title);
      return json(200, { video });
    }
    if (pathname === "/api/improve-prompt") {
      if (typeof body.prompt !== "string" || !body.prompt.trim())
        return json(400, { error: "Nhập ý tưởng trước." });
      const { improveStudioPrompt, getGeminiConfig } = await import("./gemini-agent.mjs");
      if (!getGeminiConfig().apiKey)
        return json(400, { error: "Cần cấu hình GEMINI_API_KEY để dùng tính năng này." });
      return json(200, {
        prompt: await improveStudioPrompt(body.prompt, body.aspect === "16:9" ? "16:9" : "9:16"),
      });
    }
    const { previewVoice } = await import("./studio-renderer.mjs");
    const { audio, source } = await previewVoice(body.voiceId, body.speechRate, body.dialogue === true);
    res.writeHead(200, { "Content-Type": "audio/wav", "X-Voice": source });
    res.end(audio);
  } catch {
    json(500, {
      error:
        pathname === "/api/improve-prompt"
          ? "Gemini chưa phản hồi. Hãy kiểm tra kết nối và thử lại."
          : "Không thực hiện được thao tác. Vui lòng thử lại.",
    });
  }
}
