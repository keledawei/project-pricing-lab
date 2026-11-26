import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

async function read(relativePath) {
  return fs.readFile(path.join(root, relativePath), "utf8");
}

async function exists(relativePath) {
  try {
    await fs.access(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}

function assert(condition, message) {
  if (!condition) failures.push(message);
}

const calculatorSource = await read("assets/calculators.js");
const sandbox = { window: {}, Intl, console };
vm.createContext(sandbox);
vm.runInContext(calculatorSource, sandbox, { filename: "assets/calculators.js" });
const calculators = sandbox.window.PPL_CALCULATORS;

assert(calculators && typeof calculators === "object", "Calculator registry did not load.");
const keys = Object.keys(calculators || {});
assert(keys.length >= 6, `Expected at least 6 calculators, found ${keys.length}.`);

for (const [key, definition] of Object.entries(calculators || {})) {
  assert(typeof definition.name === "string" && definition.name.length > 5, `${key}: missing name.`);
  assert(typeof definition.summary === "string", `${key}: missing summary.`);
  assert(Array.isArray(definition.fields) && definition.fields.length >= 3, `${key}: too few fields.`);
  const fieldIds = (definition.fields || []).map((item) => item.id);
  assert(new Set(fieldIds).size === fieldIds.length, `${key}: duplicate field IDs.`);
  assert(!(definition.fields || []).some((item) => !item.id || !item.label), `${key}: invalid field metadata.`);
  assert(typeof definition.calculate === "function", `${key}: missing calculate function.`);
  assert(Array.isArray(definition.faq) && definition.faq.length >= 2, `${key}: too few FAQ entries.`);
  assert(Array.isArray(definition.related) && definition.related.length >= 2, `${key}: too few related tools.`);
  assert(await exists(`tools/${key}.html`), `${key}: missing tool page.`);

  const defaults = Object.fromEntries((definition.fields || []).map((item) => [item.id, item.defaultValue]));
  try {
    const output = definition.calculate(defaults);
    assert(typeof output.range === "string" && output.range.includes("$"), `${key}: result range is invalid.`);
    assert(!output.range.includes("NaN"), `${key}: result range contains NaN.`);
    assert(Array.isArray(output.metrics) && output.metrics.length >= 2, `${key}: result metrics are missing.`);
    assert(!output.metrics.some((item) => String(item.value).includes("NaN")), `${key}: metric contains NaN.`);
    assert(Array.isArray(output.assumptions) && output.assumptions.length >= 2, `${key}: assumptions are missing.`);
    assert(Array.isArray(output.formula) && output.formula.length >= 2, `${key}: formulas are missing.`);
  } catch (error) {
    failures.push(`${key}: calculation failed: ${error.message}`);
  }

  for (const related of definition.related || []) {
    assert(Boolean(calculators[related]), `${key}: unknown related calculator "${related}".`);
  }
}

const htmlFiles = ["index.html", "methodology.html", "privacy.html", "terms.html", "404.html", ...keys.map((key) => `tools/${key}.html`)];
for (const file of htmlFiles) {
  if (!(await exists(file))) continue;
  const html = await read(file);
  assert(html.includes("<!doctype html>"), `${file}: missing doctype.`);
  assert(/<meta name="viewport"/.test(html), `${file}: missing viewport metadata.`);
  assert(/<title>[^<]+<\/title>/.test(html), `${file}: missing title.`);
  assert(/<main\b/.test(html), `${file}: missing main landmark.`);

  const links = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  for (const link of links) {
    if (/^(?:https?:|mailto:|tel:)/.test(link) || link.startsWith("#") || link.startsWith("data:")) continue;
    const clean = link.split(/[?#]/)[0];
    if (!clean) continue;
    const target = clean.startsWith("/")
      ? clean.slice(1)
      : path.posix.normalize(path.posix.join(path.posix.dirname(file), clean));
    assert(await exists(target), `${file}: broken local link "${link}" -> "${target}".`);
  }
}

for (const key of keys) {
  const html = await read(`tools/${key}.html`);
  assert(html.includes(`data-tool="${key}"`), `${key}: page does not mount the calculator.`);
  assert(html.includes(`data-related-tools="${key}"`), `${key}: related-tool mount is missing.`);
}

if (failures.length) {
  console.error(`Site checks failed with ${failures.length} issue(s):`);
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log(`Site checks passed: ${keys.length} calculators and ${htmlFiles.length} HTML pages.`);
}
