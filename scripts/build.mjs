import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteConfigSource = await fs.readFile(path.join(root, "assets/site-config.js"), "utf8");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(siteConfigSource, sandbox, { filename: "assets/site-config.js" });
const siteUrl = String(sandbox.window.PPL_SITE?.siteUrl || "").replace(/\/+$/, "");

if (!siteUrl) {
  console.log("No public site URL configured; sitemap generation skipped.");
  process.exit(0);
}

const calculatorSource = await fs.readFile(path.join(root, "assets/calculators.js"), "utf8");
const calculatorSandbox = { window: {}, Intl };
vm.createContext(calculatorSandbox);
vm.runInContext(calculatorSource, calculatorSandbox, { filename: "assets/calculators.js" });
const calculatorKeys = Object.keys(calculatorSandbox.window.PPL_CALCULATORS || {});

const paths = [
  "",
  "methodology.html",
  "privacy.html",
  "terms.html",
  ...calculatorKeys.map((key) => `tools/${key}.html`)
];
const lastmod = new Date().toISOString().slice(0, 10);
const entries = paths
  .map((item) => {
    const location = item ? `${siteUrl}/${item}` : `${siteUrl}/`;
    const priority = item ? item.startsWith("tools/") ? "0.9" : "0.5" : "1.0";
    return `  <url><loc>${location}</loc><lastmod>${lastmod}</lastmod><priority>${priority}</priority></url>`;
  })
  .join("\n");
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
await fs.writeFile(path.join(root, "sitemap.xml"), sitemap, "utf8");
await fs.writeFile(
  path.join(root, "robots.txt"),
  `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
  "utf8"
);
console.log(`Generated sitemap with ${paths.length} public pages for ${siteUrl}.`);
