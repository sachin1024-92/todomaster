// Browser check of the web app: serves web/ and drives it with Playwright (Chromium).
// Run: node tests/e2e.mjs   (needs the playwright package and its Chromium)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("../web/", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

const server = createServer(async (req, res) => {
  const path = normalize(join(root, req.url === "/" ? "index.html" : req.url.split("?")[0]));
  if (!path.startsWith(root)) return res.writeHead(403).end();
  try {
    const body = await readFile(path);
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url);

  await page.fill("#quick-add", "Write report !high #phd @tomorrow");
  await page.press("#quick-add", "Enter");
  await page.fill("#quick-add", "Water plants *daily");
  await page.click("form button");
  await page.fill("#quick-add", "Buy milk !low #home");
  await page.press("#quick-add", "Enter");
  assert.deepEqual(await page.locator("#list .title").allTextContents(), ["Water plants", "Write report", "Buy milk"]);
  assert.match(await page.locator("#list li").nth(1).textContent(), /high.*due \d{4}-\d{2}-\d{2}.*#phd/);

  // completing a daily task adds tomorrow's copy
  await page.getByLabel("Done: Water plants").click(); // the list re-renders, so click rather than check
  assert.equal(await page.locator("#list .title", { hasText: "Water plants" }).count(), 1);
  await page.selectOption("#status", "all");
  assert.equal(await page.locator("#list .title", { hasText: "Water plants" }).count(), 2);
  await page.selectOption("#status", "open");

  // tag filter and search
  await page.selectOption("#tag", "phd");
  assert.deepEqual(await page.locator("#list .title").allTextContents(), ["Write report"]);
  await page.selectOption("#tag", "");
  await page.fill("#search", "milk");
  assert.deepEqual(await page.locator("#list .title").allTextContents(), ["Buy milk"]);
  await page.fill("#search", "");

  // tasks survive a reload; delete works
  await page.reload();
  assert.equal(await page.locator("#list li").count(), 3);
  await page.locator("#list li", { hasText: "Buy milk" }).locator(".del").click();
  assert.equal(await page.locator("#list li").count(), 2);

  // focus timer starts, counts down and resets
  await page.click("#timer-start");
  await page.waitForTimeout(1600);
  assert.notEqual(await page.textContent("#timer"), "25:00");
  await page.click("#timer-reset");
  assert.equal(await page.textContent("#timer"), "25:00");

  // phone width: no sideways scrolling
  await page.setViewportSize({ width: 360, height: 740 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

  assert.deepEqual(errors, []);
  console.log("e2e ok");
} finally {
  await browser.close();
  server.close();
}
