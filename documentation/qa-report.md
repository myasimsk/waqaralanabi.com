# Storefront preview QA

## Scope and environment

Testing used Chromium with emulated viewports of 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. Touch was emulated on phones and tablets. No physical devices or non-Chromium engines were available for this pass. All writes were synthetic and scoped to the preview.

## Findings and fixes

| Severity | Finding | Fix and regression |
| --- | --- | --- |
| High | A cold or unavailable preview API could leave checkout using browser-local orders. | Hosted checkout now waits for an authoritative catalogue, preserves the bag on connection failure, and exposes a retry message. Browser checks cover startup failure and recovery. |
| Medium | An interrupted order request surfaced a generic browser error or could remain pending indefinitely. | Requests time out, show a plain-language retry message, and reuse the same order key when details are unchanged. Browser coverage checks the request key and selected variant. |
| Medium | Repeated form submit events could start multiple requests while checkout was already submitting. | Checkout now checks its in-flight button state. The PostgreSQL tests also verify that concurrent requests with the same key produce one order. |

Checkout fixes were published in commit `360a8dd`. Contrast fixes and privacy regression coverage accompany this report update. Run the browser regression from the repository root with `node qa/checkout-regression.mjs` and a resolvable `playwright-core` installation. Use `WA_PLAYWRIGHT_MODULE` and `CHROMIUM_EXECUTABLE_PATH` for separately installed browser tooling.

## Automated results

- TypeScript type check and production build passed. All eight PostgreSQL tests passed, covering checkout, stock concurrency, payment proofs, roles, preview account and catalogue workflows, tracking, returns, support and finance.
- The checkout browser regression passed at all nine widths with fixture responses. It checked the cold start, required address fields, connection interruption, retry using the original idempotency key, variant selection and document overflow.
- Product/gallery/navigation and admin product/variant editor checks passed at all nine widths with synthetic fixture responses. These are browser tests of the frontend, with separate database coverage.

## Hosted checkout and admin results

| Width | Synthetic order | Result |
| --- | --- | --- |
| 390 px | `WAT-20261128-06AB195A28` | Touch emulation. Dropped the first confirmation after the server recorded it. Retry used the same key and returned the same order. |
| 768 px | `WAT-20261128-90F502AE85` | Touch emulation. Checkout, account creation and customer order history passed. |
| 1440 px | `WAT-20261128-C1D9F9C935` | Desktop input. Checkout, account creation and customer order history passed. |

Hosted admin displayed all three orders with SKU `WA-PREVIEW-POLO-2-L`, Burgundy size L, PKR 6,500, and Pending payment. Inventory showed 10 on hand, three reserved and seven available. The 390 px replay returned an order reference but no new guest account-claim token, so mobile registration from that recovered confirmation remains open.

## Accessibility, privacy and performance smoke checks

- Axe detected low-contrast catalogue metadata, newsletter copy, and admin labels, plus an invalid ARIA label on a decorative ticker. Fixed those findings. The 390 px light-mode storefront and admin entry smoke scans returned zero axe violations under the selected WCAG rules. Run `node qa/accessibility-smoke.mjs` with `axe-core` and `playwright-core`, or point `WA_AXE_SCRIPT` at an installed axe script. This does not cover all page states or dark mode.
- A second synthetic customer was denied access to the first customer's order, saved address and support thread. The same session could not retrieve admin-only payment proofs or return images. The address owner could create, edit and remove their own entry.
- A hosted HTTP sample returned 200 on the storefront, admin, catalogue and readiness routes. Observed end-to-end times were 5.91–7.73 seconds from the test runner. This includes its proxy and network path and is not a browser rendering or Core Web Vitals benchmark.

## Open verification

- Physical-device touch and Safari/Firefox coverage.
- Full responsive audit of every subpage, modal and both themes, including manual contrast and assistive technology.
- Complete accessibility coverage and a throttled performance audit remain open. Core Web Vitals and accessibility conformance are unverified.
- Official email delivery and end-to-end password recovery require email configuration. Real payments, production image storage and the remaining tracker features stay open.
- This report does not certify launch readiness.
