# WAQAR AL ANABI development handover

Updated 19 December 2026 · **Preview only** · [Open the Pakistan preview](https://waqar-al-anabi-preview.pages.dev/?store=pk)

## Resume here

Use only [storefront-preview](https://github.com/myasimsk/waqaralanabi.com/tree/storefront-preview). Start with the branch head, working tree, latest [implementation tracker](implementation-tracker.md) entry, Actions results for the last code change and the deployed Pages revision. Documentation and isolated test commits can move the branch beyond the last runtime code change. Compare the trees before attributing CI results to a newer commit. Update this document and the tracker at each milestone. The owner accepted Warehouse 3.4 and the initial Finance 3.5 release at `abafca8`. Marketing 3.6 was accepted at 491c51c. Phase 3.7 adds the Operations workspace and preview finance preparation. Personal review remains deferred. Phase 4 preview integration/security/performance and regression checks completed at the verified runtime and passing QA checkpoint below. Begin deferred final-review items, without activation of commercial services. See the latest tracker for the precise deployed revision and current evidence.

## Checkpoints and evidence

| Milestone | Evidence |
| --- | --- |
| Core preview and Master QA | [December QA handover](master-qa-handover.md) records the storefront, Circle, Control Room, fulfilment and remaining launch checks. Retain the original QA records. |
| Rack through 2.11 | [1df92de](https://github.com/myasimsk/waqaralanabi.com/commit/1df92de) records Signature integration. See the [Rack tracker](wa-rack-tracker.md) for the experiments and owner review criteria. |
| Accepted shopping milestone 3.1 | [5c23b7e](https://github.com/myasimsk/waqaralanabi.com/commit/5c23b7e) covers discovery, shared product links, collection state and simulated checkout. |
| Circle 3.2 | [7f0a681](https://github.com/myasimsk/waqaralanabi.com/commit/7f0a681) added Circle changes and regression coverage. Initial CI caught contrast and notification navigation defects. [e287730](https://github.com/myasimsk/waqaralanabi.com/commit/e287730) corrects both. [c0bb73e](https://github.com/myasimsk/waqaralanabi.com/commit/c0bb73e) adds rate-limit guidance, account reload, order pagination and the local browser return journey. [e3c710b](https://github.com/myasimsk/waqaralanabi.com/commit/e3c710b) is the verified Circle checkpoint, with seven passing jobs, the permanent handover and final contrast changes. See the tracker for hosted and isolated results. |
| Control Room 3.3 | [1f5c9a3](https://github.com/myasimsk/waqaralanabi.com/commit/1f5c9a3) was the Phase 3.3 API. [e4bfef5](https://github.com/myasimsk/waqaralanabi.com/commit/e4bfef5) adds the interface and integrated browser checks. [e56918c](https://github.com/myasimsk/waqaralanabi.com/commit/e56918c) corrects the logout test fixture. [Verification record](implementation-tracker.md#phase-33--wa-control-room) |
| Warehouse 3.4 | [676ad67](https://github.com/myasimsk/waqaralanabi.com/commit/676ad67) adds migration 038, Warehouse, checked dispatch, failed delivery handling and return classification. [Verification record](implementation-tracker.md#phase-34--inventory-warehouse-and-fulfilment) |
| Finance 3.5 | [b8d8d63](https://github.com/myasimsk/waqaralanabi.com/commit/b8d8d63) adds monthly statements, supplier balances, restricted simulation entries and exports. [Verification record](implementation-tracker.md#phase-35--finance-accounting-and-business-reports) |
| Phase 4 preview integration | [9e4477c](https://github.com/myasimsk/waqaralanabi.com/commit/9e4477c) verified runtime; [Passing QA checkpoint 0eb7eef](https://github.com/myasimsk/waqaralanabi.com/commit/0eb7eef) and [4/4 Actions jobs](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50386971996); [QA evidence](implementation-tracker.md#phase-4-verified-preview-runtime). |
| Operations 3.7 | [38b80ae](https://github.com/myasimsk/waqaralanabi.com/commit/38b80ae) deployed to both Pages and Render; [Phase 3.7 evidence](implementation-tracker.md#phase-37--operational-intelligence-and-business-essentials). |
| Marketing 3.6 | [e0b32c7](https://github.com/myasimsk/waqaralanabi.com/commit/e0b32c7) adds scheduled homepage edits, purchase segments, code attribution and opt-in retention previews. [Verification record](implementation-tracker.md#phase-36--marketing-crm-and-retention) |

## System map

- Cloudflare Pages serves the custom HTML, CSS and JavaScript storefront, Signature Rack, WA Circle and WA Control Room. The official domain stays disconnected. Keep existing experiments, assets and checkpoints.
- The Pages function in `functions/api/[[path]].js` proxies same-origin requests to the Render Fastify / TypeScript API. PostgreSQL persists preview data. The existing free preview API uses manual deployment despite the blueprint default. The accepted Phase 3.6 API was `e0b32c7`. Phase 3.7 adds migration 041, first deployed at 38b80ae. Current verified runtime is 9e4477c (both Pages and Render at rollout); documentation and isolated test commits may advance Pages without changing Render runtime inputs. No additional services or messaging provider were added. Check both revision headers on `/api/ready`. The final four-job CI run passed at 0eb7eef with recovery rehearsal and the added database-backed Operations accessibility runner. Compare the runtime inputs when Pages is ahead; only files inside backend/tests may differ from the verified backend revision.
- WA Circle opens from `account.js`. Styles live in `account.css`, `returns.css` and the shared storefront styles. Bump affected asset versions in `index.html`. Keep the official monogram files, approved light palette, burgundy dark navigation, champagne borders, motion preferences, responsive behaviour and Rack interactions.
- Server routes in `backend/src/routes` enforce customer identity, eligibility, private evidence, staff roles and transactional adjustments. The dashboard reads configured membership benefits and progress. With no tiers configured it shows sample Classic, Signature and Privé cards. A card selection confers no benefits.
- WA Control Room manages catalogue, staff permissions, fulfilment, inspection, finance and membership settings. Keep owner-only financial actions, idempotency, stock locks, private media and audits intact.

## Operating the [Control Room](https://waqar-al-anabi-preview.pages.dev/admin)

- The overview separates simulated lifetime receipts from trading results over 30 Pakistan calendar days. Missing cost data leaves profit unconfirmed. Published active variants determine available stock. Owner and manager notes live in the existing audit log and never appear on the customer order.
- Duplicate starts an unpublished product with zero stock and new SKUs. Review variants and add photos before publishing. Bulk price and cost edits take effect only when the product is saved. Tab recovery covers new product text, base price and options. Save a database draft to retain stock, costs, photos and individual variant edits.
- Review campaign changes before publishing. The editor supports three lookbook frames, published products, validated gallery photographs and the opening sample in the two-piece Rack. Preserve fitted garment geometry. SEO changes apply to the rendered homepage. Legal drafts stay private and preview indexing stays disabled.
- Warehouse uses migration 038. On hand includes reserved pieces. Damaged stock stays separate. Each SKU has one bin reference. Movement history starts when the trigger is installed. Receipt references are per PO and SKU. Record damage during receipt, close shortages with a reason and keep PO valuations separate from actual liabilities.
- Pick and check every line before packing and dispatch. A failed attempt can be retried or sent back. Inspect the returned parcel once. Unpaid COD originals close without payment. Prepaid, credited and replacement exceptions stay in review without automatic settlement.
- Finance uses migration 039. The same Pakistan business dates and historical item costs drive monthly statements and summary CSV. CSV money columns are minor units. Blank profit indicates incomplete costs. Use Print / Save PDF for a statement. Current balances always use all dates.
- Owner and manager can read statements. The owner records simulated invoices and payments per PO and voids entries with a reason. Compare received value and damage before recording an invoice. Correct payments before voiding invoices that would otherwise leave an overpayment. Use a fresh reference for a corrected entry. Voids restate original periods. Stock purchases stay outside the operating expense form.

### Marketing and customer service

- Marketing is available to owner and manager. Only the owner schedules the single homepage banner and manages discount rules. Use Delivery & discounts first for a coded campaign. Choose an enabled code covering the dates. The banner changes on page load using inclusive Pakistan dates. Overlaps are blocked. Ending a banner restores the saved homepage and leaves independent code rules intact. The original lookbook and Rack controls remain in Storefront copy.
- Customer groups use original delivered orders. A prospect has none. New means one delivery and returning means two or more. Inactive overrides both at 90 days since last delivery. These are reporting definitions, independent of membership. Customer value subtracts settled refunds. Marketing sales are delivered merchandise after discounts before refunds, excluding shipping and replacements. See Finance for period results. A campaign sale needs a code link captured at placement.
- The customer directory excludes fulfilment. Support can read service history. Only management can add or read private customer notes and see the newsletter list. WA Circle → Updates → Manage preferences controls news and each optional topic. A public signup can be undone at signup. It never reactivates a suppressed subscription. Existing subscribers manage persistent preferences through Circle. No contact delivery is configured.
- Checkout interest stores one timestamp per consenting account. Withdrawal or a linked order clears it. The existing preview maintenance timer purges expired and ineligible rows on startup and while running. Reports ignore expired rows even after sleep. No guest or bag-content tracking. Client Services flags open threads waiting on staff for over 24 hours.

## Non-negotiable preview boundaries

Use synthetic test orders, example.test addresses, fictitious photos and test details only. Before any hosted simulation verify the exact Pages origin, connected database, `X-WA-Live-Commerce: false`, `previewOrdersEnabled: true` and the test banner. Keep launch readiness false. No paid infrastructure, real payment, shipment, refund, loyalty issuance, redemption or wallet settlement. Never save credentials, session cookies, bank details or claim tokens in project records.

Paid, delivered orders qualify within seven days. Require unused, unwashed pieces with original tags and front and back photos per unit. Use paid proportions after discounts and credits. Staff review precedes handover. Receipt and inspection are separate. Failed inspection blocks settlement. Only an owner can authorise and record a simulated monetary refund after the required checks. Allow 7–10 days after final approval and successful inspection. Confirm replacement stock and shipping on approval. Require delivery and payment confirmation before completing an exchange. Reservation expiry stays off by default.

## Reproduce focused checks

Run `node qa/verify-preview.mjs` on a clean, current `storefront-preview` checkout with the deployed API commit available locally. It performs read-only checks against the Pages preview. It retries temporary readiness failures, verifies the launch guard and database, compares revision trees and frontend bytes, and checks anonymous access denial. If Render reports live but returns 502, inspect the existing service and recent deployment before taking action. Do not provision another service.

Use Node 22+ and an isolated local PostgreSQL test database with TEST_DATABASE_URL set and the base schema and migrations applied as in `.github/workflows/backend-ci.yml`. Never point tests at the hosted database. From the repository root with backend dependencies installed, Playwright Core 1.56.1 and engine binaries available, set `WA_PLAYWRIGHT_MODULE` to the absolute path of its index.mjs and `CHROMIUM_EXECUTABLE_PATH` for a system Chrome binary.

```sh
(cd backend && node --import tsx --test tests/*.test.mjs)
for engine in chromium firefox webkit
do
  WA_BROWSER="$engine" node qa/admin-controls.mjs
  WA_BROWSER="$engine" node qa/circle-experience.mjs
  (cd backend && WA_BROWSER="$engine" node --import tsx tests/browser/customer.mjs)
  (cd backend && WA_BROWSER="$engine" node --import tsx tests/browser/operations.mjs)
done
```

The recovery simulator runs only against loopback in development. The database-backed browser runner sends tickets only to its own local server. The separate hosted acceptance workflow creates persistent preview data. Avoid unnecessary reruns.

## Open items

- Retention reminders are aggregate, simulated drafts. No individual recipient export, sends, impressions, ROI or conversion rates. Category reporting begins with migration 040. Earlier categories display as unrecorded. Restock is a saved style with an available SKU after a stock transition, without colour or size preferences. Next work can cover owner-directed analytics or remaining finance and final-review items. Keep actual marketing activation separate.
- Operations scans are reminder counts, not external delivery or automated settlement. Scan history is hourly UTC, and business reporting uses Pakistan dates. Manual run is available while hosted API is awake. Tasks use internal references; assigned staff can complete them with an audit note.
- Finance is a simulated management report. Supplier entries use their recording date and PKR only. Cash change assumes operating expenses are paid on their expense date. Phase 3.7 adds owner-uploaded private evidence, exact synthetic bank matching and recorded tax export. Formal books, tax policy/calculation, live reconciliation, evidence retention/corrections and actual settlement remain outside this release. Prepaid, credited and replacement returns to origin require a management decision. Keep automatic settlement off.
- The hosted admin gate and signed-out access checks passed. Signed-in administrative workflows used synthetic accounts in isolated PostgreSQL schemas. A hosted staff session was unavailable. Phase 4 used an existing synthetic customer session to verify membership, order history, completed exchange and in-app updates directly on the hosted preview. If a dedicated preview staff session is provided later, confirm the protected dashboard and workspace navigation there without publishing test content over the shared preview.
- Hosted password reset and standard email verification need a delivery provider. Preview registration uses the secure test order claim in the checkout tab. Preserve this boundary.
- The owner must approve tier thresholds, actual benefits and any future financial activation. No live issuance or settlement was tested. Carrier handover and physical inspection are represented by simulated staff actions.
- Physical iPhone Safari, real device motion, assistive technology, final fashion photography and visual sign-off remain open. WebKit on Linux is browser coverage only.
- Keep [launch readiness](launch-readiness.md) separate from acceptance of a development milestone. Visual review is deferred. Commercial activation still needs separate approval.

## Phase 4.1 independent master audit

[Master audit and API coverage inventory](phase-4.1-master-audit.md) retains the baseline, findings, regression results, known limitations, real-product onboarding/cleanup instructions and final verification record. The resumed audit strengthened Rack photo failure handling, rapid navigation, accessibility and hit-testing; protected unsaved campaign edits; added pre-order advisory stock/total validation and extended saved draft photos to 16 while retaining the bounded six-photo initial request. Expanded exact-width tests and real customer/staff isolation regressions. No migration, paid service, real commerce or official domain change. Stop expansion after the verified checkpoint; the next step is owner personal acceptance and later approved authentic product assets / production configuration, not live activation.
