// Run after npm run build. Render requests are intercepted to avoid writing projects.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { startStaticServer } from "../render/server.mjs";

import { join } from "node:path";

const { server, baseUrl } = await startStaticServer();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const videos = (await (await fetch(baseUrl + "/api/videos")).json()).videos;
  const fallback = { id: "demo", title: "Demo", duration: 20, mp4Url: "/missing.mp4", aspect: "9:16" };
  const sample = {
    ...(videos[0] || fallback),
    scenes: videos[0]?.scenes?.length
      ? videos[0].scenes
      : [
          { start: 0, end: 2, heading: "Một", text: "Xin chào" },
          { start: 2, end: 5, heading: "Hai", text: "Tiếp theo" },
        ],
  };
  sample.style = "auto";
  sample.speakerVoices = null;
  sample.scenes = sample.scenes.map((s) => ({ ...s, viText: undefined }));
  if (videos.length) {
    const media = new URL(sample.mp4Url, baseUrl);
    assert.equal(media.origin, new URL(baseUrl).origin);
    const request = (range) => fetch(media, { headers: { Range: range } });
    for (const range of ["bytes=0-9", "bytes=-10"]) {
      const response = await request(range);
      assert.equal(response.status, 206);
      assert.equal((await response.arrayBuffer()).byteLength, 10);
    }
    assert.equal((await request("bytes=999999999999-")).status, 416);
  }
  let list = [sample, ...videos.slice(1)];
  const emptyPrompt = await fetch(baseUrl + "/api/improve-prompt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "" }),
  });
  assert.equal(emptyPrompt.status, 400);
  assert.ok((await emptyPrompt.json()).error);
  let outdated = true;
  let offline = false;
  const calls = [];
  await page.route("**/*", (route) => {
    const req = route.request();
    if (!req.url().startsWith(baseUrl + "/")) return route.abort();
    if (offline && req.url().includes("/api/")) return route.fulfill({ status: 503 });
    if (req.url().endsWith("/api/status"))
      return route.fulfill({ json: { geminiConfigured: true, model: "test" } });
    if (req.url().endsWith("/api/voice-preview") && process.env.UI_TEST_VOICE) return route.continue();
    if (req.url().endsWith("/api/videos")) return route.fulfill({ json: { videos: list } });
    if (outdated && req.url().endsWith("/api/improve-prompt"))
      return route.fulfill({
        status: 404,
        contentType: "text/plain",
        body: "Not found: /api/improve-prompt",
      });
    if (req.url().endsWith("/api/improve-prompt"))
      return route.fulfill({ json: { prompt: "Gợi ý thử nghiệm" } });
    if (req.method() !== "GET") {
      calls.push({ path: new URL(req.url()).pathname, body: req.postDataJSON() });
      const data =
        calls.length === 1
          ? 'event: error\ndata: {"error":"Test error"}'
          : "event: done\ndata: " + JSON.stringify(sample);
      return route.fulfill({ contentType: "text/event-stream", body: data + "\n\n" });
    }
    return route.continue();
  });
  const find = (s) => page.locator(s);
  const snap = async (name) => {
    if (process.env.UI_SCREENSHOTS)
      await page.screenshot({ path: join(process.env.UI_SCREENSHOTS, name + ".jpg"), quality: 78 });
  };
  for (const [width, height] of [
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(baseUrl);
    await find("#prompt").waitFor();
    await find("video").waitFor();
    await find(".caption .muted")
      .getByText(/^[1-9]/)
      .waitFor();
    if (videos.length) await page.waitForFunction(() => document.querySelector("video").readyState >= 2);
    if (videos.length && width === 1440) await find(".ribbon img").first().waitFor({ state: "attached" });
    await snap(String(width));
    const layout = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
      document.querySelector(".stage").clientHeight,
      document.querySelector(".library").clientWidth,
    ]);
    console.log(width, layout);
    assert.equal(layout[0], width);
    assert.equal(layout[1], height);
    assert.ok(layout[2] > 150);
    assert.equal(layout[3] > 0, width >= 1280);
    if (videos.length && sample.duration > 5 && width === 1440) {
      await find('[title="Tắt tiếng"]').click();
      await find(".play").click();
      await page.waitForFunction(() => document.querySelector("video").currentTime > 0);
      await find(".play").click();
      await find(".stage").click({ position: { x: 2, y: 2 } });
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(() => document.querySelector("video").currentTime >= 5);
    }
    if (width === 1440) {
      await find(".welcome button").click();
      await page.keyboard.press("?");
      await find(".topbar dialog .primary").click();
      await find("#prompt").fill("Ý tưởng");
      await find(".assist").click();
      await page.getByText(/Máy chủ Studio chưa có API/).waitFor();
      assert.equal(await find("#prompt").inputValue(), "Ý tưởng");
      outdated = false;
      await find(".assist").click();
      await page.getByText("Dùng gợi ý").click();
      assert.equal(await find("#prompt").inputValue(), "Gợi ý thử nghiệm");
      await find(".promptTools .icon").click();
      assert.equal(await find("#prompt").inputValue(), "Ý tưởng");
    } else assert.equal(await find("#prompt").inputValue(), "Test");
    await find("#prompt").fill("Test");
    await find("[aria-haspopup=dialog]").click();
    await page.waitForFunction(() => document.querySelector(".styleThumb img")?.naturalWidth > 0);
    if (width === 390) await snap("picker");
    if (width === 1440) {
      await snap("styles");
      await find(".styleGrid .heart").first().click();
      await find(".picker select").selectOption("liked");
      assert.equal(await find(".styleThumb").count(), 1);
      await find(".styleThumb").first().click();
      await page.frameLocator(".picker iframe").locator("canvas").first().waitFor();
      await snap("demo");
      await page.getByText("Áp dụng phong cách").click();
      await find("[aria-haspopup=dialog]").click();
    }
    await find(".picker input").fill("xyznotfound");
    await page.getByText(/Không tìm thấy mẫu/).waitFor();
    await page.keyboard.press("Escape");
    if (width < 1024) await find(".mobileNav").getByText("Timeline").click();
    await find('[title="Phóng to"]').click();
    await find(".ribbon button").first().click();
    assert.equal(await find(".ribbon button").first().getAttribute("aria-pressed"), "true");
    if (width === 1440 && sample.scenes.length > 1) {
      await find(".ribbon button").first().dblclick();
      await find('[aria-label="Lời thoại"]').fill("Bản nháp");
      await find('[title="Hoàn tác"]').click();
      await find('[title="Làm lại"]').click();
      await find('[title="Sửa cảnh tiếp theo"]').click();
      await page.getByRole("button", { name: "Hủy", exact: true }).click();
      assert.equal(await find('[aria-label="Lời thoại"]').inputValue(), "Bản nháp");
      await page.getByText("Hủy thay đổi").click();
      await snap("scene");
    }
    if (width < 1024) await find(".mobileNav").getByText("Thư viện").click();
    else if (width < 1280) await find(".topbar .desktop").click();
    await find(".more").first().click();
    await find(".library .actions button").nth(1).click();
    await find('[aria-label="Phạm vi sửa"]').waitFor();
    await page.getByRole("button", { name: "Tạo mới", exact: true }).first().click();
    assert.equal(await find("#prompt").inputValue(), "Test");
  }
  // Hold a synthetic stream open so every intermediate state is testable without a render.
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = (url, init) => {
      if (url !== "/api/prompt-render") return original(url, init);
      window.fetch = original;
      return Promise.resolve(
        new Response(
          new ReadableStream({
            start(controller) {
              window.sendRenderEvent = (event, data) =>
                controller.enqueue(
                  new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
                );
              window.sendRenderEvent("step", { step: "script", status: "done" });
              window.sendRenderEvent("step", {
                step: "tts",
                status: "in_progress",
                detail: "Đang tạo giọng đọc (8 cảnh)...",
              });
            },
          }),
        ),
      );
    };
  });
  await find(".footer .primary").click();
  await page.getByText("Đang tạo giọng đọc", { exact: true }).waitFor();
  for (const [width, height] of [
    [390, 844],
    [360, 640],
    [1024, 768],
    [1366, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await find(".renderScreen").waitFor();
    const [screenBox, monitorBox] = await page.evaluate(() =>
      [".renderScreen", ".monitor"].map((selector) =>
        document.querySelector(selector).getBoundingClientRect().toJSON(),
      ),
    );
    assert.deepEqual(screenBox, monitorBox);
    assert.ok(
      await find(".renderScreen").evaluate(
        (node) => node.scrollHeight <= node.clientHeight + 1 && node.scrollWidth <= node.clientWidth + 1,
      ),
    );
    assert.ok(await find(".stage").isHidden());
    assert.ok(await find(".transport").isHidden());
    assert.ok(await find(".stage video").evaluate((video) => video.paused));
    await snap("render-" + width);
  }
  await find(".renderScreen button").click();
  await find(".stage").waitFor();
  await page.getByText("Xem tiến trình", { exact: true }).click();
  await page.evaluate(() => {
    window.sendRenderEvent("step", { step: "tts", status: "done" });
    window.sendRenderEvent("step", { step: "scene", status: "in_progress" });
  });
  await page.getByText("Đang dựng hình ảnh", { exact: true }).waitFor();
  assert.equal(await find(".renderSteps [data-state=done]").count(), 2);
  await page.evaluate((video) => window.sendRenderEvent("done", video), sample);
  await find(".transport").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await find(".footer .primary").click();
  await find(".footer .secondary").click();
  await page.getByText("Đã hoàn tất", { exact: true }).waitFor();
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], calls[1]);
  assert.equal(calls[0].body.prompt, "Test");
  await find(".monitorHead .secondary").click();
  await page.getByText("Đã hoàn tất", { exact: true }).waitFor();
  assert.equal(calls.at(-1).path, "/api/convert-aspect");
  assert.equal(calls.at(-1).body.targetAspect, sample.aspect === "9:16" ? "16:9" : "9:16");
  await find(".options button[aria-expanded]").click();
  await find('select[aria-label="Giọng đọc"]').selectOption("vi-VN-NamMinhNeural");
  if (process.env.UI_TEST_VOICE) {
    await page.getByText("Nghe thử giọng", { exact: true }).click();
    await page.waitForFunction(() => document.querySelector("audio")?.readyState >= 2, null, {
      timeout: 15000,
    });
    await snap("voice");
  }
  await page.getByText("Tạo giọng đọc toàn bộ cảnh").click();
  await page.getByText("Đã hoàn tất", { exact: true }).waitFor();
  assert.equal(calls.at(-1).path, "/api/voiceover-all");
  assert.equal(calls.at(-1).body.voiceLang, "vi-VN-NamMinhNeural");
  await find(".mobileNav").getByText("Chỉnh sửa").click();
  await find('[aria-label="Yêu cầu chỉnh sửa"]').fill("Test edit");
  await find(".footer .primary").click();
  await page.getByText("Đã hoàn tất", { exact: true }).waitFor();
  assert.equal(calls.at(-1).path, "/api/edit-video");
  assert.equal(calls.at(-1).body.editPrompt, "Test edit");
  list = [
    {
      ...sample,
      style: "bilingual-shadowing-reel",
      scenes: sample.scenes.map((s) => ({ ...s, speaker: "A", voice: "en-US-AndrewNeural" })),
    },
  ];
  await page.goto(baseUrl);
  await find("video").waitFor();
  await find(".mobileNav").getByText("Chỉnh sửa").click();
  await find(".options button[aria-expanded]").click();
  const luna = find('[aria-label="Giọng Luna"]');
  const milo = find('[aria-label="Giọng Milo"]');
  await luna.waitFor();
  assert.equal(await luna.inputValue(), "en-US-AnaNeural");
  assert.equal(await milo.inputValue(), "en-US-AndrewNeural");
  await snap("duo");
  await luna.selectOption("en-US-AriaNeural");
  await milo.selectOption("en-US-GuyNeural");
  await page.getByText("Ghép lại giọng Luna và Milo").click();
  await page.getByText("Đã hoàn tất", { exact: true }).waitFor();
  assert.deepEqual(calls.at(-1).body.speakerVoices, { A: "en-US-AriaNeural", B: "en-US-GuyNeural" });
  await page.goto(baseUrl);
  await find("video").waitFor();
  await find(".mobileNav").getByText("Chỉnh sửa").click();
  await find('[aria-label="Phạm vi sửa"]').selectOption("0");
  await page.getByRole("button", { name: "Milo · Nam" }).click();
  await find(".footer .primary").click();
  await page.getByText("Đã hoàn tất", { exact: true }).waitFor();
  assert.equal(calls.at(-1).body.quickSpeaker, "B");
  await find(".mobileNav").getByText("Tạo mới").click();
  await page.getByText("Học Tiếng Anh (2 giọng)").click();
  await find(".footer .primary").click();
  await page.getByText("Đã hoàn tất", { exact: true }).waitFor();
  assert.deepEqual(calls.at(-1).body.speakerVoices, { A: "en-US-AnaNeural", B: "en-US-AndrewNeural" });
  list = [{ ...sample, scenes: [] }];
  await page.goto(baseUrl);
  await find("video").waitFor();
  await find(".mobileNav").getByText("Timeline").click();
  await page.getByText("Chưa có dữ liệu cảnh").waitFor();
  const landscape = videos.find((v) => v.aspect === "16:9");
  if (landscape) {
    list = [landscape];
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(baseUrl);
    await page.waitForFunction(
      () => document.querySelector("video")?.videoWidth > document.querySelector("video")?.videoHeight,
    );
    await snap("landscape");
  }
  list = [];
  await page.goto(baseUrl);
  await find("#prompt").fill("");
  await find(".empty button").click();
  assert.equal(await find(".ribbon button").count(), 0);
  assert.ok(await find(".footer .primary").isDisabled());
  offline = true;
  await page.goto(baseUrl);
  await page.getByText("Mất kết nối", { exact: true }).waitFor();
  await find(".topbar + .notice").waitFor();
  offline = false;
  await find(".notice").getByText("Tải lại").click();
  await find(".notice").waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log("Studio UI checks passed");
} finally {
  await browser?.close();
  server.close();
}
