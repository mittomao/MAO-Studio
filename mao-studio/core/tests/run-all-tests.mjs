#!/usr/bin/env node
/**
 * MAO STUDIO (explainer-video) · core/tests/run-all-tests.mjs
 * Automated Verification Suite:
 * 1. Core deterministic math, springs & PRNG unit tests.
 * 2. Full 132-style schema, determinism guard (zero Math.random / Date.now), and template loader checks.
 * 3. MCP Server (`core/mcp/server.mjs`) JSON-RPC stdio protocol & `ui://` resource checks.
 * 4. Studio HTTP API smoke test (`/api/status`, `/api/templates`, `/api/videos`).
 * 5. CLI entrypoints & `plugin.json` manifest validation.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { clamp, lerp, spring, createRng, noise2D, Easing } from "../runtime/motion.js";
import { isDirectCliRun, startStaticServer } from "../render/server.mjs";
import { loadStyleTemplates } from "../studio/gemini-agent.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");

let passedCount = 0;
function pass(label) {
  passedCount++;
  console.log(`  ✓ ${label}`);
}

async function testCoreMotion() {
  console.log("\n[1/5] Core Motion & Determinism Unit Tests");
  assert.equal(clamp(1.5, 0, 1), 1);
  assert.equal(lerp(10, 20, 0.5), 15);
  assert.ok(Math.abs(spring(4.0) - 1.0) < 0.002, "Spring should settle to 1.0");
  assert.equal(spring(0), 0);
  assert.equal(Easing.easeOutExpo(1), 1);

  const r1 = createRng("explainer-seed");
  const r2 = createRng("explainer-seed");
  for (let i = 0; i < 20; i++) {
    assert.equal(r1(), r2(), "Seeded PRNG must be 100% deterministic");
  }
  assert.equal(noise2D(1.23, 4.56, 99), noise2D(1.23, 4.56, 99), "noise2D must be deterministic");
  pass("Analytical springs, easings, Mulberry32 PRNG, and 2D gradient noise are deterministic");
}

async function testStylesCatalogAndDeterminism() {
  console.log("\n[2/5] 132 Styles Catalog Schema & Static Determinism Audit");
  const styles = loadStyleTemplates();
  assert.equal(styles.length, 133, `Expected 133 styles, found ${styles.length}`);

  const seenIds = new Set();
  const stations = new Set();
  for (const s of styles) {
    assert.ok(s.id && !seenIds.has(s.id), `Duplicate or missing style id: ${s.id}`);
    seenIds.add(s.id);
    stations.add(s.station);
    assert.ok(s.title, `Missing title in ${s.id}`);
    assert.ok(Array.isArray(s.palette) && s.palette.length >= 3, `Palette too short in ${s.id}`);
    assert.deepEqual(s.supports, ["16:9", "9:16"], `Style ${s.id} must declare 16:9 and 9:16 support`);

    const styleMd = path.join(REPO_ROOT, "styles", s.id, "STYLE.md");
    const demoHtml = path.join(REPO_ROOT, "styles", s.id, "demo/index.html");
    assert.ok(fs.existsSync(styleMd), `Missing STYLE.md for ${s.id}`);
    assert.ok(fs.existsSync(demoHtml), `Missing demo/index.html for ${s.id}`);

    const htmlSrc = fs.readFileSync(demoHtml, "utf-8");
    assert.ok(!/Math\.random\s*\(/.test(htmlSrc), `Forbidden Math.random() found in ${s.id}/demo/index.html`);
    assert.ok(!/Date\.now\s*\(/.test(htmlSrc), `Forbidden Date.now() found in ${s.id}/demo/index.html`);
  }
  assert.equal(stations.size, 8, `Expected 8 scenario stations, found ${stations.size}`);
  pass(`Verified ${styles.length} styles across ${stations.size} stations (zero Math.random/Date.now violations)`);
}

async function testMcpServer() {
  console.log("\n[3/5] MCP Server & Studio UI Resource Handshake");
  const proc = spawn("node", [path.join(REPO_ROOT, "core/mcp/server.mjs")], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  const rl = readline.createInterface({ input: proc.stdout });
  const sendAndRecv = (payload) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`MCP timeout for ${payload.method}`)), 5000);
      rl.once("line", (line) => {
        clearTimeout(timer);
        resolve(JSON.parse(line));
      });
      proc.stdin.write(JSON.stringify(payload) + "\n");
    });

  try {
    const init = await sendAndRecv({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    assert.ok(init.result.capabilities.tools && init.result.capabilities.resources);

    const resList = await sendAndRecv({ jsonrpc: "2.0", id: 2, method: "resources/list", params: {} });
    assert.equal(resList.result.resources[0].uri, "ui://explainer-video/studio.html");
    assert.equal(resList.result.resources[0].mimeType, "text/html;profile=mcp-app");

    const resRead = await sendAndRecv({
      jsonrpc: "2.0",
      id: 3,
      method: "resources/read",
      params: { uri: "ui://explainer-video/studio.html" },
    });
    assert.ok(resRead.result.contents[0].text.includes("Explainer Video Studio"));

    const toolCall = await sendAndRecv({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "open_explainer_studio", arguments: {} },
    });
    assert.equal(toolCall.result.structuredContent.allStyles.length, 133);
    assert.equal(toolCall.result.structuredContent.stations.length, 8);
    pass("MCP Server initialize, ui:// resource, and open_explainer_studio passed");
  } finally {
    rl.close();
    proc.kill();
  }
}

async function testStudioHttpApi() {
  console.log("\n[4/5] Studio HTTP API Smoke Test");
  const { server, baseUrl } = await startStaticServer(REPO_ROOT, 0);
  try {
    const statusRes = await fetch(`${baseUrl}/api/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(typeof statusJson.geminiConfigured, "boolean");

    const tplRes = await fetch(`${baseUrl}/api/templates`);
    assert.equal(tplRes.status, 200);
    const tplJson = await tplRes.json();
    assert.equal(tplJson.templates.length, 133);

    const videosRes = await fetch(`${baseUrl}/api/videos`);
    assert.equal(videosRes.status, 200);
    const videosJson = await videosRes.json();
    assert.ok(Array.isArray(videosJson.videos));
    pass("Studio HTTP API (/api/status, /api/templates, /api/videos) passed");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function testCliAndManifests() {
  console.log("\n[5/5] CLI Entrypoints & Plugin Manifest Checks");
  const pluginJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "plugin.json"), "utf-8"));
  assert.equal(pluginJson.name, "explainer-video");
  assert.equal(pluginJson.author?.name, "MAO STUDIO");

  const listOut = execFileSync(process.execPath, [path.join(REPO_ROOT, "core/cli.mjs"), "list"], { encoding: "utf-8" });
  assert.ok(listOut.includes("133 Deterministic Templates"), "CLI list should report 133 templates");
  assert.ok(isDirectCliRun(import.meta.url), "Cross-platform isDirectCliRun guard must match active script");

  const buildHelp = execFileSync(process.execPath, [path.join(REPO_ROOT, "core/build-film.mjs"), "--help"], { encoding: "utf-8" });
  assert.ok(buildHelp.includes("Usage: node core/build-film.mjs"));

  const renderHelp = execFileSync(process.execPath, [path.join(REPO_ROOT, "core/render/render-video.mjs"), "--help"], { encoding: "utf-8" });
  assert.ok(renderHelp.includes("Usage: node core/render/render-video.mjs"));
  pass("CLI entrypoints and plugin.json manifest verified");
}

async function main() {
  await testCoreMotion();
  await testStylesCatalogAndDeterminism();
  await testMcpServer();
  await testStudioHttpApi();
  await testCliAndManifests();
  console.log(`\n🎉 ALL ${passedCount}/5 TEST SUITES PASSED CLEANLY!`);
}

main().catch((err) => {
  console.error("\n❌ TEST SUITE FAILED:", err);
  process.exit(1);
});
