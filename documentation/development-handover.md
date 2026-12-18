# WAQAR AL ANABI development handover

Updated 18 December 2026 · **Preview only** · [Open the Pakistan preview](https://waqar-al-anabi-preview.pages.dev/?store=pk)

## Resume here

Use only [storefront-preview](https://github.com/myasimsk/waqaralanabi.com/tree/storefront-preview). Start with the branch head, working tree, latest [implementation tracker](implementation-tracker.md) entry, Actions results for the last code change and the deployed Pages revision. Documentation commits can move the branch beyond the last code change. Compare the trees before attributing CI results to a newer commit. Update this document and the tracker at each milestone. Phase 3.3 requires the owner’s explicit approval. Its scope is still open.

## Checkpoints and evidence

| Milestone | Evidence |
| --- | --- |
| Core preview and Master QA | [December QA handover](master-qa-handover.md) records the storefront, Circle, Control Room, fulfilment and remaining launch checks. Retain the original QA records. |
| Rack through 2.11 | [1df92de](https://github.com/myasimsk/waqaralanabi.com/commit/1df92de) records Signature integration. See the [Rack tracker](wa-rack-tracker.md) for the experiments and owner review criteria. |
| Accepted shopping milestone 3.1 | [5c23b7e](https://github.com/myasimsk/waqaralanabi.com/commit/5c23b7e) covers discovery, shared product links, collection state and simulated checkout. |
| Circle 3.2 | [7f0a681](https://github.com/myasimsk/waqaralanabi.com/commit/7f0a681) added Circle changes and regression coverage. Initial CI caught contrast and notification navigation defects. [e287730](https://github.com/myasimsk/waqaralanabi.com/commit/e287730) corrects both. [c0bb73e](https://github.com/myasimsk/waqaralanabi.com/commit/c0bb73e) adds rate-limit guidance, account reload, order pagination and the local browser return journey. The release commit adding this handover adjusts dark-mode contrast. See the tracker for hosted and isolated results. |

## System map

- Cloudflare Pages serves the custom HTML, CSS and JavaScript storefront, Signature Rack, WA Circle and WA Control Room. The official domain stays disconnected. Keep existing experiments, assets and checkpoints.
- The Pages function in `functions/api/[[path]].js` proxies same-origin requests to the Render Fastify / TypeScript API. PostgreSQL persists preview data. The deployed API revision observed during 3.2 was `475fb1e`. This phase required no server, schema or hosting changes.
- WA Circle opens from `account.js`. Styles live in `account.css`, `returns.css` and the shared storefront styles. Bump affected asset versions in `index.html`. Keep the official monogram files, approved light palette, burgundy dark navigation, champagne borders, motion preferences, responsive behaviour and Rack interactions.
- Server routes in `backend/src/routes` enforce customer identity, eligibility, private evidence, staff roles and transactional adjustments. The dashboard reads configured membership benefits and progress. With no tiers configured it shows sample Classic, Signature and Privé cards. A card selection confers no benefits.
- WA Control Room manages catalogue, staff permissions, fulfilment, inspection, finance and membership settings. Keep owner-only financial actions, idempotency, stock locks, private media and audits intact.

## Non-negotiable preview boundaries

Use synthetic test orders, example.test addresses, fictitious photos and test details only. Before any hosted simulation verify the exact Pages origin, connected database, `X-WA-Live-Commerce: false`, `previewOrdersEnabled: true` and the test banner. Keep launch readiness false. No paid infrastructure, real payment, shipment, refund, loyalty issuance, redemption or wallet settlement. Never save credentials, session cookies, bank details or claim tokens in project records.

Paid, delivered orders qualify within seven days. Require unused, unwashed pieces with original tags and front and back photos per unit. Use paid proportions after discounts and credits. Staff review precedes handover. Receipt and inspection are separate. Failed inspection blocks settlement. Only an owner can authorise and record a simulated monetary refund after the required checks. Allow 7–10 days after final approval and successful inspection. Confirm replacement stock and shipping on approval. Require delivery and payment confirmation before completing an exchange. Reservation expiry stays off by default.

## Reproduce focused checks

Use Node 22+ and an isolated local PostgreSQL test database with TEST_DATABASE_URL set and the base schema and migrations applied as in `.github/workflows/backend-ci.yml`. Never point tests at the hosted database. From the repository root with backend dependencies installed, Playwright Core 1.56.1 and engine binaries available, set `WA_PLAYWRIGHT_MODULE` to the absolute path of its index.mjs and `CHROMIUM_EXECUTABLE_PATH` for a system Chrome binary.

```sh
(cd backend && node --import tsx --test tests/circle-recovery.test.mjs tests/preview-checkout.test.mjs tests/admin-permissions.test.mjs tests/preview-environment.test.mjs)
for engine in chromium firefox webkit
do
  WA_BROWSER="$engine" node qa/circle-experience.mjs
  (cd backend && WA_BROWSER="$engine" node --import tsx tests/browser/customer.mjs)
done
```

The recovery simulator runs only against loopback in development. The database-backed browser runner sends tickets only to its own local server. The separate hosted acceptance workflow creates persistent preview data. Avoid unnecessary reruns.

## Open items

- Hosted password reset and standard email verification need a delivery provider. Preview registration uses the secure test order claim in the checkout tab. Preserve this boundary.
- The owner must approve tier thresholds, actual benefits and any future financial activation. No live issuance or settlement was tested. Carrier handover and physical inspection are represented by simulated staff actions.
- Physical iPhone Safari, real device motion, assistive technology, final fashion photography and visual sign-off remain open. WebKit on Linux is browser coverage only.
- Keep [launch readiness](launch-readiness.md) separate from acceptance of a development milestone. Stay on Phase 3.2 until owner approval.
