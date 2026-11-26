# Experiment log

Record one material change per entry. Keep unsuccessful tests so later work does not repeat them.

## 2026-11-26 — Initial build

- Built six browser-only construction cost calculators.
- Added copy and text-download actions.
- Added methodology, privacy, and terms pages.
- Added local link/calculator validation and GitHub Pages deployment.
- Set monetization to disabled until legitimate accounts and disclosures exist.
- Removed an inconsistent sample estimate from the home page and aligned it with the concrete calculator defaults.

### Hypothesis

High-intent construction calculators with transparent assumptions will produce more completed estimates and downloads than generic cost articles.

### Next measurements

- Calculator-page views
- Completed estimates
- Copy actions
- Download actions
- Related-tool click-through

## 2026-11-26 — Browser and accessibility pass

- Added real-browser smoke tests for all public pages.
- Added Playwright checks at desktop and mobile widths.
- Verified calculator input updates and generated estimate downloads.
- Ran automated accessibility scans on every page at both widths.
- Fixed mobile navigation and overflow behavior.
- Fixed a click-loss bug caused by the result panel re-rendering when an input lost focus.
- Improved color contrast for primary actions, accent headings, and input units.
- Removed inconsistent screen-reader labels from brand links.
- Added browser checks to deployment and weekly quality workflows.

### Verification

- 6 calculators and 11 HTML pages passed static checks.
- 10 public pages loaded and executed successfully in a Chromium browser.
- Desktop and mobile layouts passed horizontal-overflow checks.
- No serious or critical accessibility violations were reported.
- Calculator interaction and text-download behavior passed.
- Production dependencies reported 0 known vulnerabilities.
