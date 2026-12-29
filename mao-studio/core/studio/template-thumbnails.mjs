// Generate static previews directly from the bundled, silent demos.
import fs from "node:fs";
import path from "node:path";
import { launchHeadlessBrowser } from "../render/browser.mjs";
import { startStaticServer, REPO_ROOT } from "../render/server.mjs";
import { loadStyleTemplates } from "./gemini-agent.mjs";

const dir = path.join(REPO_ROOT, "assets/templates");
fs.mkdirSync(dir, { recursive: true });
const { server, baseUrl } = await startStaticServer();
let browser;
try {
  browser = await launchHeadlessBrowser();
  const queue = loadStyleTemplates().filter(
    (t) => !fs.existsSync(path.join(dir, t.id + ".jpg")) || process.argv.includes("--force"),
  );
  async function worker() {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.375 });
    await page.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(baseUrl + "/")
        ? r.continue()
        : r.abort(),
    );
    while (queue.length) {
      const { id } = queue.shift();
      try {
        await page.goto(baseUrl + "/styles/" + id + "/demo/index.html?aspect=16%3A9&capture=1", {
          timeout: 15000,
        });
        await page.waitForFunction(() => window.READY && window.seekTo, null, { timeout: 9000 });
        await page.evaluate(() => window.seekTo(Math.min(3.2, window.DUR * 0.18)));
        await page.screenshot({ path: path.join(dir, id + ".jpg"), quality: 81 });
      } catch (e) {
        console.error(id, e.message);
        process.exitCode = 1;
      }
    }
  }
  await Promise.all([worker(), worker()]);
} finally {
  await browser?.close();
  server.close();
}
