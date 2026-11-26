(function () {
  "use strict";

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function groupFields(fields) {
    return fields.reduce((groups, item) => {
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group).push(item);
      return groups;
    }, new Map());
  }

  function renderField(item, value) {
    const id = `field-${item.id}`;
    const label = `<label class="field-label" for="${id}">${escapeHtml(item.label)}</label>`;
    const help = item.help ? `<small class="field-help">${escapeHtml(item.help)}</small>` : "";
    const classes = item.span === "full" ? "field field--full" : "field";
    if (item.type === "select") {
      const options = item.options
        .map((option) => `<option value="${escapeHtml(option.value)}"${String(option.value) === String(value) ? " selected" : ""}>${escapeHtml(option.label)}</option>`)
        .join("");
      return `<div class="${classes}">${label}<div class="input-wrap"><select id="${id}" name="${item.id}">${options}</select></div>${help}</div>`;
    }

    const min = item.min === undefined ? "" : ` min="${item.min}"`;
    const max = item.max === undefined ? "" : ` max="${item.max}"`;
    const suffix = item.suffix ? `<span class="input-suffix">${escapeHtml(item.suffix)}</span>` : "";
    return `<div class="${classes}">${label}<div class="input-wrap"><input id="${id}" name="${item.id}" type="number" inputmode="decimal" value="${escapeHtml(value)}" step="${item.step}"${min}${max}>${suffix}</div>${help}</div>`;
  }

  function saveValues(key, values) {
    try {
      localStorage.setItem(`ppl-values:${key}`, JSON.stringify(values));
    } catch (error) {
      // Storage can be unavailable in private browsing; the estimate still works.
    }
  }

  function restoreValues(key, definition) {
    let saved = {};
    try {
      const parsed = JSON.parse(localStorage.getItem(`ppl-values:${key}`) || "{}");
      saved = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      saved = {};
    }
    return definition.fields.reduce((values, item) => {
      values[item.id] = saved[item.id] ?? item.defaultValue;
      return values;
    }, {});
  }

  function readValues(root, definition) {
    return definition.fields.reduce((values, item) => {
      const input = root.querySelector(`[name="${item.id}"]`);
      values[item.id] = input ? input.value : item.defaultValue;
      return values;
    }, {});
  }

  function renderEstimate(estimate) {
    const metrics = estimate.metrics
      .map((item) => `<div class="metric"><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(item.value)}</strong></div>`)
      .join("");
    const assumptions = estimate.assumptions
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join("");
    const formula = estimate.formula
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join("");
    return `
      <section class="estimate-card" aria-live="polite">
        <div class="estimate-card__top">
          <div>
            <span class="result-kicker">Planning range</span>
            <div class="estimate-range">${escapeHtml(estimate.range)}</div>
          </div>
          <span class="privacy-pill">Private · no upload</span>
        </div>
        <div class="metric-grid">${metrics}</div>
        <div class="estimate-actions">
          <button class="button button--dark" type="button" data-copy>Copy summary</button>
          <button class="button button--line" type="button" data-download>Download estimate</button>
          <span class="copy-status" data-copy-status aria-live="polite"></span>
        </div>
        <details class="calculation-notes">
          <summary>What is included and how it is calculated</summary>
          <div class="notes-grid">
            <div><h3>Assumptions</h3><ul>${assumptions}</ul></div>
            <div><h3>Formula</h3><ul>${formula}</ul></div>
          </div>
        </details>
        <p class="estimate-disclaimer">Planning estimate only. Get a local, itemized quote before committing to a project.</p>
      </section>`;
  }

  function plainEstimate(definition, estimate, values) {
    const lines = [
      `${definition.name} — ${window.PPL_SITE?.name || "Project Pricing Lab"}`,
      `Estimated planning range: ${estimate.range}`,
      "",
      "Inputs:",
      ...definition.fields.map((item) => {
        if (item.type === "select") {
          const selected = item.options.find((option) => String(option.value) === String(values[item.id]));
          return `- ${item.label}: ${selected ? selected.label : values[item.id]}`;
        }
        return `- ${item.label}: ${values[item.id]} ${item.suffix}`.trim();
      }),
      "",
      "Key numbers:",
      ...estimate.metrics.map((item) => `- ${item.label}: ${item.value}`),
      "",
      "Assumptions:",
      ...estimate.assumptions.map((item) => `- ${item}`),
      "",
      "Planning estimate only. Obtain a local, itemized quote before committing."
    ];
    return lines.join("\n");
  }

  async function copyText(text, button, status) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    status.textContent = "Copied";
    window.setTimeout(() => {
      status.textContent = "";
      button.blur();
    }, 1800);
  }

  function downloadText(filename, text) {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function initCalculator(root, key, definition) {
    let values = restoreValues(key, definition);
    const groups = groupFields(definition.fields);
    const fields = [...groups.entries()]
      .map(([group, items]) => `
        <fieldset class="field-group">
          <legend>${escapeHtml(group)}</legend>
          <div class="field-grid">${items.map((item) => renderField(item, values[item.id])).join("")}</div>
        </fieldset>`)
      .join("");
    root.innerHTML = `
      <div class="calculator-shell">
        <div class="calculator-panel">
          <div class="panel-heading">
            <span class="step-label">01 · Your project</span>
            <p>Use planning numbers. You can revise every field.</p>
          </div>
          <form class="calculator-form" novalidate>${fields}</form>
        </div>
        <div class="result-panel" data-results></div>
      </div>`;

    const form = root.querySelector("form");
    const results = root.querySelector("[data-results]");
    let estimate;
    let lastSignature = "";

    function update() {
      const nextValues = readValues(root, definition);
      const signature = JSON.stringify(nextValues);
      if (signature === lastSignature) return;
      values = nextValues;
      lastSignature = signature;
      estimate = definition.calculate(values);
      saveValues(key, values);
      results.innerHTML = renderEstimate(estimate);
      const copy = results.querySelector("[data-copy]");
      const download = results.querySelector("[data-download]");
      copy.addEventListener("click", () => {
        copyText(plainEstimate(definition, estimate, values), copy, results.querySelector("[data-copy-status]"));
      });
      download.addEventListener("click", () => {
        downloadText(`${key}-planning-estimate.txt`, plainEstimate(definition, estimate, values));
      });
    }

    form.addEventListener("input", update);
    form.addEventListener("change", update);
    form.addEventListener("submit", (event) => event.preventDefault());
    update();
  }

  function initShareButtons() {
    document.querySelectorAll("[data-share]").forEach((button) => {
      if (!navigator.share) {
        button.hidden = true;
        return;
      }
      button.addEventListener("click", async () => {
        try {
          await navigator.share({
            title: document.title,
            text: document.querySelector("meta[name='description']")?.content || "",
            url: window.location.href
          });
        } catch (error) {
          // Closing the native share sheet is not an error the visitor needs to see.
        }
      });
    });
  }

  function initRelatedTools() {
    document.querySelectorAll("[data-related-tools]").forEach((container) => {
      const current = window.PPL_CALCULATORS?.[container.dataset.relatedTools];
      if (!current) return;
      container.innerHTML = current.related
        .map((key) => ({ key, item: window.PPL_CALCULATORS?.[key] }))
        .filter(({ item }) => item)
        .map(({ key, item }) => `
          <a class="related-card" href="${escapeHtml(key)}.html">
            <span>${escapeHtml(item.eyebrow)}</span>
            <strong>${escapeHtml(item.name)}</strong>
            <i aria-hidden="true">→</i>
          </a>`)
        .join("");
    });
  }

  function initYear() {
    document.querySelectorAll("[data-year]").forEach((node) => {
      node.textContent = new Date().getFullYear();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-tool]").forEach((root) => {
      const key = root.dataset.tool;
      const definition = window.PPL_CALCULATORS?.[key];
      if (definition) initCalculator(root, key, definition);
    });
    initRelatedTools();
    initShareButtons();
    initYear();
  });
})();
