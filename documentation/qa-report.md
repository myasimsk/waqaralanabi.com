# Storefront preview QA

## Scope and environment

Testing used Chromium with emulated viewports of 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. Touch was emulated on phones and tablets. No physical devices or non-Chromium engines were available for this pass. All writes were synthetic and scoped to the preview.

## Findings and fixes

| Severity | Finding | Fix and regression |
| --- | --- | --- |
| High | A cold or unavailable preview API could leave checkout using browser-local orders. | Hosted checkout now waits for an authoritative catalogue, preserves the bag on connection failure, and exposes a retry message. Browser checks cover startup failure and recovery. |
| Medium | An interrupted order request surfaced a generic browser error or could remain pending indefinitely. | Requests time out, show a plain-language retry message, and reuse the same order key when details are unchanged. Browser coverage checks the request key and selected variant. |
| Medium | Repeated form submit events could start multiple requests while checkout was already submitting. | Checkout now checks its in-flight button state. The PostgreSQL tests also verify that concurrent requests with the same key produce one order. |

The fixes and browser regression are in the commit that introduces this report. Run the browser regression from the repository root with `node qa/checkout-regression.mjs` and a resolvable `playwright-core` installation. Use `WA_PLAYWRIGHT_MODULE` and `CHROMIUM_EXECUTABLE_PATH` for separately installed browser tooling.

## Automated results

- TypeScript type check and production build passed. All eight PostgreSQL tests passed, covering checkout, stock concurrency, payment proofs, roles, preview account and catalogue workflows, tracking, returns, support and finance.
- The checkout browser regression passed at all nine widths with fixture responses. It checked the cold start, required address fields, connection interruption, retry using the original idempotency key, variant selection and document overflow.
- Product/gallery/navigation and admin product/variant editor checks used synthetic fixture responses. These are browser tests of the frontend, with separate database coverage.

## Open verification

- Physical-device touch and Safari/Firefox coverage.
- Full responsive audit of every subpage, modal and both themes, including manual contrast and assistive technology.
- Tools for a formal automated accessibility and throttled performance audit were unavailable during this pass. Core Web Vitals and accessibility conformance remain unverified.
- Official email delivery and end-to-end password recovery require email configuration. Real payments, production image storage and the remaining tracker features stay open.
- This report does not certify launch readiness.
