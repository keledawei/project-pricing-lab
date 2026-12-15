# Project Pricing Lab

Project Pricing Lab is a static-first collection of home-improvement cost calculators. Every estimate runs in the browser, so the site needs no database, API keys, or customer-support workflow.

## Live site

https://keledawei.github.io/project-pricing-lab/

The site deploys to GitHub Pages through `.github/workflows/pages.yml` on every push to `main`.

## Revenue model

The first release is intentionally free and useful. Monetization is layered on after traffic exists:

1. Apply to relevant affiliate programs for contractor software, tools, and building materials.
2. Add advertising after the site meets the network's traffic requirements.
3. Offer a paid, branded project brief as an optional upgrade.

Do not publish placeholder affiliate links or ads. Add real, approved links only in `assets/site-config.js`.

## Local preview

Any static file server works. From this directory:

```powershell
python -m http.server 4173
```

Then open `http://localhost:4173`.

## Quality checks

```powershell
npm run check
```

The check script validates calculator definitions and confirms that internal links and required site files exist.

Run the full browser suite with:

```powershell
npm install
npm run check:all
```

The browser suite loads every page, checks desktop and mobile layout, runs accessibility rules, changes calculator inputs, and verifies the generated estimate download.

## Deployment

The included GitHub Actions workflow publishes the repository to GitHub Pages on every push to `main`.

Before launch:

1. Create or connect the desired GitHub repository.
2. Enable **Settings → Pages → Source → GitHub Actions**.
3. Push to `main`.
4. Add the final domain to `assets/site-config.js`. The build generates `sitemap.xml` and the sitemap reference in `robots.txt`.

## Operating cadence

- Weekly: review calculator errors, mobile usability, and field feedback.
- Monthly: update plausible default rate assumptions and add one search-intent page.
- Quarterly: remove underperforming pages, improve high-intent pages, and review monetization partners.

The calculators are planning tools, not binding quotes. Keep the disclaimers visible and never imply local, live, or guaranteed pricing.
