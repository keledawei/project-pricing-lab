import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const root = path.resolve(import.meta.dirname, "..");
const execFileAsync = promisify(execFile);
const capture = process.argv.includes("--capture");
const chromeCandidates = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
];

let chrome;
for (const candidate of chromeCandidates) {
  try {
    await fs.access(candidate);
    chrome = candidate;
    break;
  } catch {
    // Try the next installed Chromium browser.
  }
}

if (!chrome) {
  throw new Error("No Chromium browser was found for the smoke test.");
}

const profile = await fs.mkdtemp(path.join(os.tmpdir(), "ppl-browser-check-"));
const pages = [
  { path: "index.html", markers: ["Know the range before you", "tools/concrete-slab-cost.html", "No signup. No estimate data uploaded."] },
  { path: "tools/concrete-slab-cost.html", markers: ["name=\"length\"", "estimate-range", "Download estimate"] },
  { path: "tools/deck-cost.html", markers: ["name=\"material\"", "estimate-range", "Download estimate"] },
  { path: "tools/roof-replacement-cost.html", markers: ["name=\"footprint\"", "estimate-range", "Download estimate"] },
  { path: "tools/interior-paint-cost.html", markers: ["name=\"coverage\"", "estimate-range", "Download estimate"] },
  { path: "tools/fence-installation-cost.html", markers: ["name=\"gates\"", "estimate-range", "Download estimate"] },
  { path: "tools/tile-installation-cost.html", markers: ["name=\"underlayment\"", "estimate-range", "Download estimate"] },
  { path: "methodology.html", markers: ["How these estimates are built", "Quantities come first"] },
  { path: "privacy.html", markers: ["Your estimate stays in your browser", "Local browser storage"] },
  { path: "terms.html", markers: ["Planning tools, not professional advice", "No warranty"] }
];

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
const address = server.address();
const origin = `http://127.0.0.1:${address.port}`;

async function loadPage(relativePath) {
  const url = `${origin}/${relativePath}`;
  const result = await execFileAsync(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--disable-background-networking",
      "--disable-default-apps",
      "--disable-extensions",
      "--no-first-run",
      "--no-default-browser-check",
      "--virtual-time-budget=3000",
      `--user-data-dir=${profile}`,
      "--dump-dom",
      url
    ],
    { encoding: "utf8", timeout: 20000, windowsHide: true, maxBuffer: 20 * 1024 * 1024 }
  );
  return result.stdout;
}

async function capturePage(relativePath, outputPath, width, height) {
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await execFileAsync(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--disable-background-networking",
      "--disable-default-apps",
      "--disable-extensions",
      "--hide-scrollbars",
      "--no-first-run",
      "--no-default-browser-check",
      "--virtual-time-budget=3000",
      `--window-size=${width},${height}`,
      `--screenshot=${outputPath}`,
      `${origin}/${relativePath}`
    ],
    { encoding: "utf8", timeout: 20000, windowsHide: true, maxBuffer: 5 * 1024 * 1024 }
  );
}

const failures = [];
try {
  for (const page of pages) {
    const html = await loadPage(page.path);
    if (html.length < 1000) {
      failures.push(`${page.path}: rendered DOM was unexpectedly small (${html.length} bytes).`);
      continue;
    }
    for (const marker of page.markers) {
      if (!html.includes(marker)) failures.push(`${page.path}: missing rendered marker "${marker}".`);
    }
    if (html.includes("NaN")) failures.push(`${page.path}: rendered DOM contains NaN.`);
  }

  if (capture) {
    const outputDirectory = path.join(root, "qa-artifacts");
    await capturePage("index.html", path.join(outputDirectory, "home-desktop.png"), 1440, 1100);
    await capturePage("index.html", path.join(outputDirectory, "home-mobile.png"), 390, 1200);
    await capturePage("tools/concrete-slab-cost.html", path.join(outputDirectory, "calculator-desktop.png"), 1440, 1100);
    await capturePage("tools/concrete-slab-cost.html", path.join(outputDirectory, "calculator-mobile.png"), 390, 1200);
    console.log(`Screenshots written to ${outputDirectory}.`);
  }
} finally {
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(profile, { recursive: true, force: true });
}

if (failures.length) {
  console.error(`Browser smoke test failed with ${failures.length} issue(s):`);
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log(`Browser smoke test passed: ${pages.length} pages rendered and executed successfully.`);
}
