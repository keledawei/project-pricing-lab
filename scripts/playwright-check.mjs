import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";

const root = path.resolve(import.meta.dirname, "..");
const artifacts = path.join(root, "qa-artifacts");
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json"
};

const server = http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const target = path.resolve(root, relativePath);
    if (!target.startsWith(`${root}${path.sep}`)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const data = await fs.readFile(target);
    response.writeHead(200, { "Content-Type": contentTypes[path.extname(target)] || "application/octet-stream" });
    response.end(data);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
await fs.mkdir(artifacts, { recursive: true });

const browserCandidates = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser"
];
let browserExecutable;
for (const candidate of browserCandidates) {
  try {
    await fs.access(candidate);
    browserExecutable = candidate;
    break;
  } catch {
    // Try the next installed Chromium browser.
  }
}
if (!browserExecutable) throw new Error("No Chromium browser was found for UI testing.");

const browser = await chromium.launch({ executablePath: browserExecutable, headless: true });

const pages = [
  "index.html",
  "tools/concrete-slab-cost.html",
  "tools/deck-cost.html",
  "tools/roof-replacement-cost.html",
  "tools/interior-paint-cost.html",
  "tools/fence-installation-cost.html",
  "tools/tile-installation-cost.html",
  "methodology.html",
  "privacy.html",
  "terms.html"
];
const failures = [];
const viewports = [
  { name: "desktop", width: 1440, height: 1000, isMobile: false },
  { name: "mobile", width: 390, height: 844, isMobile: true }
];

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: viewport.isMobile,
      acceptDownloads: true
    });
    for (const pagePath of pages) {
      const page = await context.newPage();
      const consoleErrors = [];
      page.on("console", (message) => {
        if (message.type() === "error") consoleErrors.push(message.text());
      });
      page.on("pageerror", (error) => consoleErrors.push(error.message));

      await page.goto(`${origin}/${pagePath}`, { waitUntil: "networkidle" });
      await page.addScriptTag({ path: path.join(root, "node_modules/axe-core/axe.min.js") });
      const accessibility = await page.evaluate(async () => {
        const result = await window.axe.run(document);
        return result.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          help: violation.help,
          nodes: violation.nodes.map((node) => node.target.join(" "))
        }));
      });
      const seriousViolations = accessibility.filter((violation) => ["serious", "critical"].includes(violation.impact));
      if (seriousViolations.length) {
        failures.push(`${viewport.name} ${pagePath}: accessibility violations: ${JSON.stringify(seriousViolations)}`);
      }
      const layout = await page.evaluate(() => {
        const viewportWidth = document.documentElement.clientWidth;
        const offenders = [...document.querySelectorAll("body *")]
          .map((element) => {
            const rect = element.getBoundingClientRect();
            return {
              tag: element.tagName.toLowerCase(),
              className: typeof element.className === "string" ? element.className : "",
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              width: Math.round(rect.width)
            };
          })
          .filter((item) => item.left < -1 || item.right > viewportWidth + 1)
          .slice(0, 20);
        return {
          viewportWidth,
          scrollWidth: document.documentElement.scrollWidth,
          offenders
        };
      });

      if (layout.scrollWidth > layout.viewportWidth + 1) {
        failures.push(`${viewport.name} ${pagePath}: horizontal overflow ${layout.scrollWidth}px > ${layout.viewportWidth}px. Offenders: ${JSON.stringify(layout.offenders)}`);
      }
      if (consoleErrors.length) failures.push(`${viewport.name} ${pagePath}: console errors: ${consoleErrors.join(" | ")}`);
      if (pagePath === "index.html" || pagePath === "tools/concrete-slab-cost.html") {
        const filename = pagePath === "index.html" ? "playwright-home" : "playwright-calculator";
        await page.screenshot({ path: path.join(artifacts, `${filename}-${viewport.name}.png`), fullPage: false });
      }
      await page.close();
    }
    await context.close();
  }

  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const interactionErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") interactionErrors.push(message.text());
  });
  page.on("pageerror", (error) => interactionErrors.push(error.message));
  await page.goto(`${origin}/tools/concrete-slab-cost.html`, { waitUntil: "networkidle" });
  const initialRange = await page.locator(".estimate-range").innerText();
  await page.locator("#field-length").fill("30");
  await page.locator("#field-width").fill("10");
  await page.locator("#field-thickness").fill("6");
  await page.waitForTimeout(100);
  const changedRange = await page.locator(".estimate-range").innerText();
  if (initialRange === changedRange) failures.push("Calculator interaction: changing dimensions did not update the estimate.");
  await page.evaluate(() => {
    window.__qaAnchorClicks = [];
    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function patchedClick() {
      window.__qaAnchorClicks.push({
        download: this.download,
        hrefPrefix: this.href.slice(0, 12),
        connected: this.isConnected
      });
      return originalClick.call(this);
    };
  });
  try {
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 5000 }),
      page.getByRole("button", { name: "Download estimate" }).click()
    ]);
    const downloadPath = path.join(artifacts, "browser-download.txt");
    await download.saveAs(downloadPath);
    const downloadText = await fs.readFile(downloadPath, "utf8");
    if (!downloadText.includes("Estimated planning range:") || !downloadText.includes("Slab length: 30")) {
      failures.push("Calculator download: generated estimate text is missing expected content.");
    }
  } catch (error) {
    const anchorClicks = await page.evaluate(() => window.__qaAnchorClicks || []);
    failures.push(`Calculator download did not trigger: ${error.message}; anchor clicks: ${JSON.stringify(anchorClicks)}; page errors: ${JSON.stringify(interactionErrors)}`);
  }
  await context.close();
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

if (failures.length) {
  console.error(`Playwright check failed with ${failures.length} issue(s):`);
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log(`Playwright check passed: ${pages.length} pages across desktop and mobile, plus calculator interaction and download.`);
}
