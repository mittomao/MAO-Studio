import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { updateLibraryItem } from "../studio/studio-actions.mjs";
import { loadStyleTemplates } from "../studio/gemini-agent.mjs";
import { REPO_ROOT } from "../render/server.mjs";

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mao-library-"));
try {
  const id = "studio-sample";
  const location = path.join(dir, id);
  await fs.mkdir(location);
  const item = { id, title: "Gốc", folderId: "demo", scenes: [{ text: "Nội dung" }] };
  await fs.writeFile(path.join(location, "meta.json"), JSON.stringify(item));
  await fs.writeFile(path.join(location, id + ".mp4"), "test video");
  await fs.writeFile(path.join(location, "mix.wav"), "test audio");
  const copy = await updateLibraryItem(dir, id, "duplicate");
  assert.notEqual(copy.id, id);
  assert.equal(await fs.readFile(path.join(dir, copy.id, copy.id + ".mp4"), "utf8"), "test video");
  assert.equal(await fs.readFile(path.join(dir, copy.id, "mix.wav"), "utf8"), "test audio");
  assert.deepEqual(copy.scenes, item.scenes);
  const renamed = await updateLibraryItem(dir, copy.id, "rename", "Bản mới");
  assert.equal(renamed.title, "Bản mới");
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(location, "meta.json"), "utf8")), item);
  await assert.rejects(updateLibraryItem(dir, id, "rename", " "));
  for (const t of loadStyleTemplates()) {
    const jpeg = await fs.readFile(path.join(REPO_ROOT, "assets/templates", t.id + ".jpg"));
    assert.equal(jpeg.readUInt16BE(0), 0xffd8);
  }
  console.log("Library and template assets OK");
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}
