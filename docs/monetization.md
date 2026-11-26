# Monetization plan

The site should earn trust before it tries to extract revenue. Keep the calculators useful without requiring an account or hiding the result.

## Phase 1: useful free traffic

- Publish the six calculators and review them on mobile.
- Connect Search Console and a privacy-friendly analytics provider after the production domain exists.
- Track tool starts, completed estimates, downloads, related-tool clicks, and outbound clicks.
- Do not add display advertising until page experience and traffic are established.

## Phase 2: aligned affiliate placements

Prioritize products that genuinely help the visitor complete the project:

- contractor estimating and invoicing software;
- project-planning templates;
- safety equipment;
- material or tool retailers with approved affiliate programs.

Placement rules:

1. Never imply an affiliate product provides the estimate.
2. Disclose affiliate relationships next to the link or in a visible disclosure.
3. Use one relevant offer per page at most.
4. Never insert an offer above the calculator result.
5. Track outbound clicks before expanding placements.

Implementation lives in `assets/site-config.js`. Approved URLs can be added without changing calculator logic. The disabled configuration must remain empty until an approved account exists.

## Phase 3: paid project brief

A paid brief could include saved assumptions, a material schedule, contractor questions, and a scope comparison. It should be added only after free users repeatedly download the plain-text estimate.

- Required: tax and payment onboarding handled by the user.
- Suggested provider: a merchant-of-record service to reduce tax and payment complexity.
- Required: clear digital-product terms, refund policy, and privacy updates.
- Goal: modest one-time price, no subscription unless repeated use is proven.

## Advertising gate

Do not enable advertising until:

- the site has an accountable owner and a public support contact;
- the privacy policy names the ad provider and explains cookies and consent;
- consent behavior works for the jurisdictions where the site is available;
- the layout remains usable with ads disabled or blocked.

## Success measures

- First meaningful signal: a rising completion rate from tool view to estimate download.
- First commercial signal: approved affiliate outbound clicks with a non-trivial conversion rate.
- Do not use raw pageviews as the only success measure.
