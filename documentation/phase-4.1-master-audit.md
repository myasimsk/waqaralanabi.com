# Phase 4.1 · Independent master audit

19 December 2026 · storefront-preview only. This is a **preview acceptance audit**, not an authorisation to launch. Preserve all previously approved designs, test safeguards, data and experiments. No expansion to a new development phase.

## Baseline and recovery

- Recovered branch head `a4c03af1bd9a857b7b15b8304575f59710151be4`, matching the remote preview branch. Previous passing QA: `0eb7eef`, [Actions 50386971996](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50386971996); hosted API `9e4477c4747e0f2f7eceb4c7c1fb453ce7366fdb`, Render deploy `dep-dcipr2btqb8s73877p20`. Main independently verified unchanged at `ca669b69fd65fa1463122b2a320f314cc2ae7321`.
- Initial hosted checks returned ready, PostgreSQL connected, simulated checkout enabled, commerce disabled, noindex and protected API denial. Independently used the live cloud Chrome browser: inspected Signature Rack in both themes, navigated from polo to full-length trousers, flipped front/back, invoked 3D (the hosted browser had no WebGL and correctly displayed the photo fallback), returned to rail, opened existing authorised synthetic WA Circle membership and order history. Control Room sign-in gate visible; no authorised hosted staff credentials available. No shared hosted records mutated.
- Interrupted execution retained uncommitted changes and results. On resume confirmed remote head, corrected missing required empty `code` in the new onboarding fixture, and resumed the incomplete local WebKit and Firefox runs; no database destructive tests on the hosted service. All local test accounts, products, images, banking data and orders are synthetic.

## Findings fixed and regression evidence

| Finding | Root cause and correction | Retest |
| --- | --- | --- |
| WA-4.1-01 Rack photo failure misleading or silent | A neighbour's failed image could overwrite the selected notice, failed back images were repeatedly requested, front/back intent could be unclear. Selected image owns loading/error message, failed back shows front explicitly, no repeated failed request on animation; details remain reachable. | Signature homepage forced front/back missing, switching and WebGL fallback in three engines. |
| WA-4.1-02 Rack rapid navigation missed input | New next/previous counted from in-flight position, not the already queued destination. Count from pending destination except active drag/wheel. | Two immediate next clicks cycle both slots; single taps, drag reversal, keyboard, touch and colour/size selection. |
| WA-4.1-03 Rack screen reader and hit detection | Shared .sr selector overwrote permanent keyboard help; transparent hit test always used front coordinates, assumed 512px original, and could throw for restricted canvas readback. Dedicated live announcement, preserved help, correct visible face and image dimensions, geometric fallback for blocked readback. | Keyboard, accessibility help, front/back and tapping in Signature suite; real native screen readers pending. |
| WA-4.1-04 Unsaved marketing campaign lost on sign-out | The explicit logout confirmation did not include dirty campaign edits although route changes did. Added guard. | Real authenticated owner browser cancels logout, verifies retained title/session, then accepts logout. |
| WA-4.1-05 Stale stock accepted during advisory quote | Quote previously selected active variants without checking available quantity, PKR or bounded total. Reject stale quantity, duplicates, unsupported currency or total early; order placement retains authoritative row locks, price/discount revalidation and idempotency. | PostgreSQL rejects unavailable, above-stock, duplicate, and newly reserved quantity; valid quote leaves stock unchanged. |
| WA-4.1-06 Four-colour photography could not fit | Six-image cap could not even hold eight front/back views. Saved draft now supports 16 total, individually uploaded and reordered, each still limited to 1 MB. Initial atomic draft still allows six to keep body size bounded. | Isolated create, add to 16, reject 17th, reorder all, delete, replacement derivative ETag and archive privacy; UI copy identifies staged workflow. Check actual storage capacity before bulk real assets. |

No approved monogram, theme palette, garment designs, business policies, experimental URLs, role privileges, real financial configuration, database migration, or infrastructure tier intentionally changed.

## Coverage checklist (scope and evidence)

**Verified** = observed in the stated environment; **Partial** = representative evidence but not exhaustive/hosted/physical; **Blocked** = necessary environment/provider absent; **Assets** = authentic product input needed. Coverage inventory maps all static surfaces, all 16 Control Room workspaces and each route group; this does not claim an individual assertion for every API method, button or arbitrary input combination.

| Surface / controls | Evidence and classification |
| --- | --- |
| Storefront `/` (country selection, PK and upcoming stores, main navigation, collection Men/Women/Unisex, campaign hero, lookbook, FAQs, footer policies, help, newsletter consent) | Local browser regression three engines; representative live Chrome. Verified preview surfaces; approved copy/images and native-device contrast pending. |
| Search suggestions, filters/category/colour/size/price/stock, sorting/reset, back navigation, product query links, detail modal, related pieces, Complete the Look | `storefront-controls.mjs`, `gallery-regression.mjs`; three engines. Verified local. |
| Product photos, front/back, variant choice, size guide, specs, photo zoom/pinch/swipe, unavailable photos | Gallery fixtures, scoped uploads in real database, catalogue query and card derivative. Verified local; authentic photos/colour/size measurements **Assets**. |
| Guest/customer bag, exact variant/size/price, delivery quote, discount usage, COD, simulated transfer, invalid receipt, unavailable/price-change recovery, navigation and double-submit | Storefront/checkout browser regression, real PostgreSQL checkout/concurrency tests, customer browser journey. Verified simulation. No real payment or shipment; real provider sandbox **Blocked**. |
| Homepage Signature Rack: two curated sample slots, hanger/rail geometry, neighbours, visual front/back, palette, sizes, price/availability, swipe & drag, reversal, rapid next clicks, stage tap, mouse/wheel/keyboard, details/return, wishlist/add-to-bag, 3D rotation and fallback, photo load failure, reduced-motion and responsive bounds | Live cloud Chrome visually checked both themes, browsing and flip; 3D fallback observed on hosted browser. Local Signature tests in Chromium/Firefox/Linux WebKit check 36 layouts per engine; actual mesh in Chromium/WebKit, headless Firefox fallback. Native GPU performance and true garment models **Assets / Partial**. |
| `/rack/` original Rack, `/signature/gallery/` photographic room, `/signature/volume/` 3D study, `/lab/orbit/`, `/lab/gallery/`, `/lab/private/` existing experiments | All retained, read-only hosted HTTP 200/noindex. Rack and lab browser suites all three engines; local Signature room suites Chromium and WebKit render photographic and 3D study. Headed Firefox Signature Gallery/Volume mesh and forced fallback passed in CI; see final checkpoint. No experiments deleted. |
| WA Circle authentication/login/logout, preview order-linked registration, reset-code single-use/revocation, sessions, profile/address edit, default/delete, order history/detail and invoices | Real isolated checkout, registration/address, sign-out failure/retry and two-session order/invoice/address isolation in three engines. Recovery code backend test, signed-in hosted synthetic read-only order history. Hosted email verification/recovery **Blocked** pending sender. |
| WA Circle profile, membership Classic/Signature/Privé, points history, wallet, wishlist, updates, communication preferences, support/ticket messages | Browser account tabs, mock populated/empty states, authentic preview synthetic membership, marketing opt-in/unsubscribe and account separation. Verified local; earning, redemption and wallet financial settlement OFF. Tier policy final approval pending. |
| Return/exchange eligibility, individual units, photo evidence, inspection, rider handover, replacement, duplicate prevention, simulated bank refund and timelines | Three-engine customer journey: partial exchange, linked delivered replacement, then partial monetary refund, inspection/authorisation, synthetic bank details, completed state. Backend protections and photo access isolation; seven-day condition and stale/invalid paths covered by regression. Real settlement and physical handover **Blocked**. |
| Control Room Overview and Operations | Browser workspace, database-backed tasks, deadlines, alert counts, rule revisions, failed scan/retry, concurrency, private evidence and management insights; role-gated summary. Verified isolated, hosted authenticated **Blocked**. |
| Control Room Customers and Orders | Search & filters, order detail, notes, customer history, invoice/packing, payment review, stage transitions and status; mock controls and real database journeys. Verified local; hosted records not authorised. |
| Control Room Inventory | Create/edit/duplicate/archive, draft recovery, bulk prices/stocks, SKU, costs, specs, photo assignment/reorder/replacement, draft preview, publication, no stock leakage after archive; new real onboarding test. Verified local. Rack integration still curated. |
| Control Room Warehouse | Supplier, PO, receiving, damage, partial discrepancy, location, movement ledger, picking, packing, dispatch, delivery, failure, retry, RTO, inspection; real PostgreSQL/owner UI. Verified simulated. |
| Control Room Returns and Client Services | Request review, evidence, permissions, replacement delivery, refund and support inbox/notes; separate synthetic users and browser controls. Verified simulated; hosted sign-in unavailable. |
| Control Room WA Circle and Delivery & discounts | Owner-only config, discount eligibility/per-customer limits, expiry, cap and duplicate races, disabled real benefits; backend/fixture. Verified preview settings only. |
| Control Room Marketing and Newsletter | Campaign editor, scheduling/expiry, attribution, consent, segment and retention counts, no actual sends; unsaved sign-out and date filters. Verified simulation; external sending blocked. |
| Control Room Storefront copy | Homepage, hero, Rack opening piece, lookbook, policy/FAQ, SEO/contact and publication; browser editor and isolated CMS round trip. Verified local. Only two curated Signature slots currently; arbitrary new products appear in catalogue, not automatic Signature 3D integration. |
| Control Room Finance | Private invoice/receipt evidence, supplier entries, expenses and void corrections, simulated matching, date reports, CSV accuracy, tax export from recorded values; reports only, no tax assumptions or settlement. Verified isolated; formal accounting and provider reconciliation pending. |
| Control Room Staff access and Activity log | Owner, manager, support and fulfilment separately signed in against real isolated PostgreSQL. 16 workspace/API permission decisions for each role per engine, protected financial responses and owner-only mutation rejection, role deactivation revokes session. Verified local; hosted owner/staff **Blocked**. |
| API authorisation and reliability | Registered route inventory below, Fastify authentication/session scope, no-store sensitive responses, cookie handling, origin protection, rate-limited login, single-use recovery, real two-customer isolation, private return photos, invalid media, transaction constraints/idempotency, duplicate payments/receipts/orders and stock races. Verified targeted tests; independent penetration test, provider key recovery and production configuration **Partial / Blocked**. |
| Accessibility and performance | Reduced-motion, focus/escape, named form/table controls, menu, modal fitting, automated axe results and lab metrics below. Automated checks do not prove screen-reader usability or every contrast ratio; physical review pending. |

## Exact local results and limitations

- 14/14 PostgreSQL/backend tests passed after the new onboarding test and quote/photo improvements; TypeScript typecheck and production build passed. Prior supplemental measured-data test 1/1. Three real browser engine journeys (guest order, registration, account, customer isolation, return/exchange and owner operations) passed. Owner/manager/support/fulfilment authentication, 64 workspace/API decisions per engine and owner-only mutation/session revocation passed. Guest/customer journeys used real HTTP session cookies against isolated PostgreSQL, not mocked authentication; separate static usability tests used fixtures.
- Signature homepage: 36 responsive/theme configurations per engine = 108 (16 requested widths plus 844×390 and 915×412 landscape). Real software WebGL mesh in Linux Chromium and Linux WebKit, unsupported fallback explicitly forced; local headless Firefox had photo fallback. Chrome and WebKit standalone Signature gallery/volume/fallback tested real mesh. Do not infer native GPU or physical device performance.
- Workspace matrix: 320, 360, 375, 390, 393, 414, 430, 480, 600, 768, 820, 1024, 1280, 1440, 1536, 1920 plus 844×390, 915×412, 1024×768. Chromium both themes 38/38; WebKit both themes 38/38; Firefox both themes 38/38 (the last interrupted light 1024×768 configuration passed on focused resume). Total 114 configurations across the three engines. Separate admin controls 390/768/1440 both themes and three engines, all passed. CI reran the full matrix successfully. Device emulation includes touch, reduced-motion, keyboard and portrait/landscape; not native Windows/macOS/iOS/Android, Edge branded, Samsung Internet, real trackpad/toolbar/keyboard/safe-area or real VoiceOver/TalkBack. Native browser acceptance remains.
- npm audit --omit=dev: zero reported dependencies with advisories in the retrieved result. Not a guarantee against all vulnerabilities. No live data, secrets or credentials recorded.
- Controlled local lab samples (390px, browser-fixture API, nominal 150ms/200KB/s/CPU 4×): storefront LCP 596ms, CLS 0, cumulative long tasks 2708ms; Control Room order LCP 172ms, CLS 0.054, cumulative long tasks 264ms. The Rack local first-photo mark was 422ms Chromium, 497ms Firefox, 1300ms WebKit with about 123KB transfer and seven Rack resources. These are single-run measurements under lab conditions, not field Core Web Vitals, real-network performance, memory profiling or a proven before/after improvement. Actual hosted cold start, physical animation smoothness, large reports and slow network under load remain partial, not load-tested on the shared preview.
- Synthetic photo limit: six initial uploads, saved draft up to 16; 1 MiB each. Generated pixel fixtures only, not actual WA garments. Variant-specific photos override colour-wide gallery by intentional scoping; provide all intended views for that specific option or use colour-wide photos for all sizes.
- Independently achievable tests passed as recorded above; no known reproducible critical/high defect in covered preview checks. This is not an assertion that every edge case has been proven. Hosted staff authentication, physical devices, approved media and production dependencies remain open.

## Product onboarding and cleanup — do not delete shared records

1. Use Inventory to create a **private draft** first. Determine approved SKU, name, category, collection, colours and sizes, prices, unit costs, actual stock counts, fabric/GSM, fit, care, measurements, product copy and recommendations. Upload genuine front/back and details for each colour, with scope/alt text and order. Save up to six initially; upload the rest on the saved draft (16 total, 1 MB each). Preview at phone and computer sizes; verify unavailable variants and exact photos. Use existing gallery/photo generation sizes, not invented product photos.
2. Catalogue publication can be tested in isolated environments. New real catalogue products will work in collection/search/bag after publishing; the Signature Rack is intentionally curated to the `polo` and `pleated-trousers` sample slots with prototype meshes and per-view hanger anchors. Adding arbitrary product models/photographic Rack slots needs approved transparent hanger-aligned photographs/mesh assets, media mapping and separate owner review. Do not imply placeholder models are production assets.
3. Before onboarding real data, make an approved, restorable backup of preview records and original media. Inventory exact synthetic record IDs and relationships read-only: explicit TEST/QA slugs/SKUs and test-only domains, simulation order identifiers, linked receipts/payments/returns, stock movements, purchase/expense records, campaign/audit entries, uploaded photos. Prefixes alone are not sufficient; do not delete all WAT orders or sample/product references blindly.
4. Generate and review a candidate manifest with counts, dependencies and hashes; archive unneeded test listings instead of deleting; hold audit/financial and stock histories. Rehearse cleanup on a **restored isolated copy**, recheck totals, foreign keys, privacy, media and stock. Prefer fresh isolated production configuration populated only from approved real data; do not reuse test secrets/history. Obtain explicit owner approval if destructive cleanup is required. This audit executed no cleanup against shared preview.
5. Confirm media capacity, retention, provider backup, lawful policies, tax/accounting, payment/courier/email provider sandbox and separate commercial switch before any launch; do not change domain, tiers, live commerce or send messages.

## Owner review and residual gates

See [owner acceptance checklist](owner-acceptance-checklist.md) and [launch readiness](launch-readiness.md). Development expansion ends after verified checkpoint. Owner personal acceptance, authentic photos/3D mapping, physical browser/device review, authenticated hosted Control Room and authorised multi-account hosted checks remain separately labelled. Commercial launch is blocked pending all external/policy/production gates.

## Fastify registered API inventory (preview route tree)

Generated from the running application with preview checkout enabled; HEAD/OPTIONS and trailing-slash aliases are included. Group coverage above is representative, not a statement that every method has exhaustive test permutations. Pages exposes these under /api.

```text
├── /health (GET, HEAD)
├── /ready (GET, HEAD)
├── /auth/register/preview (POST)
├── /auth/register/request-code (POST)
├── /auth/register/complete (POST)
├── /auth/login (POST)
├── /auth/logout (POST)
├── /auth/me (GET, HEAD)
├── /auth/password/request-reset-code (POST)
├── /auth/password/complete-reset (POST)
├── /account/profile (GET, HEAD, PATCH)
├── /account/preferences (GET, HEAD, PUT)
├── /account/orders (GET, HEAD)
│   └── /:orderNumber|:number (GET, HEAD)
│       └── /invoice (GET, HEAD)
├── /account/loyalty (GET, HEAD)
│   └── /transactions (GET, HEAD)
├── /account/addresses (GET, HEAD, POST)
│   └── / (GET, HEAD, POST)
│       └── :addressId (PATCH, DELETE)
│           └── /default (POST)
├── /account/checkout-interest (POST)
├── /account/store-credit (GET, HEAD)
├── /account/support (GET, HEAD, POST)
│   └── / (GET, HEAD, POST)
│       └── :id (GET, HEAD)
│           ├── /read (POST)
│           └── /messages (POST)
├── /account/notifications (GET, HEAD)
│   └── / (GET, HEAD)
│       └── :id (PATCH)
├── /account/wishlist (GET, HEAD)
│   └── / (GET, HEAD)
│       └── :id (POST, DELETE)
├── /account/returns (GET, HEAD, POST)
│   └── / (GET, HEAD, POST)
│       └── :id/bank-details (PUT, DELETE)
├── /admin/staff (GET, HEAD, POST)
│   └── /:id (PATCH)
├── /admin/storefront/content (GET, HEAD, PATCH)
├── /admin/support (GET, HEAD)
│   └── / (GET, HEAD)
│       └── :id (GET, HEAD, PATCH)
│           └── /messages (POST)
├── /admin/login (POST)
├── /admin/logout (POST)
├── /admin/me (GET, HEAD)
├── /admin/marketing (GET, HEAD)
│   └── /campaign (PUT)
├── /admin/overview (GET, HEAD)
├── /admin/orders (GET, HEAD)
│   └── /:orderNumber|:number (GET, HEAD)
│       ├── /notes (POST)
│       ├── /bank-transfer-proof (GET, HEAD)
│       ├── /bank-transfer-review (PATCH)
│       ├── /status (PATCH)
│       └── /documents/:document (GET, HEAD)
├── /admin/operations (GET, HEAD)
│   ├── /rule (PATCH)
│   ├── /scan (POST)
│   ├── /task (POST)
│   │   └── /:id (PATCH)
│   ├── /finance (GET, HEAD)
│   ├── /document (POST)
│   │   └── /:id (GET, HEAD)
│   ├── /match (POST)
│   └── /insights (GET, HEAD)
├── /admin/customers (GET, HEAD)
│   └── /:customerId|:id (GET, HEAD)
│       ├── /status (PATCH)
│       ├── /store-credit (GET, HEAD, POST)
│       └── /notes (POST)
├── /admin/circle (GET, HEAD, PATCH)
│   └── / (GET, HEAD, PATCH)
├── /admin/commercial (GET, HEAD)
│   └── /:type (PUT)
├── /admin/audit-logs (GET, HEAD)
├── /admin/inventory (GET, HEAD)
│   └── / (GET, HEAD)
│       ├── products (POST)
│       │   └── /:productId (PATCH)
│       │       ├── /photos (POST, PATCH)
│       │       │   └── /:photoId (GET, HEAD, PUT, DELETE)
│       │       ├── /variants (POST)
│       │       └── /status (PATCH)
│       ├── variants/bulk-stock (PATCH)
│       └── variants/:variantId (PATCH)
│           └── /stock (PATCH)
├── /admin/newsletter (GET, HEAD)
├── /admin/warehouse (POST, GET, HEAD)
│   └── / (POST, GET, HEAD)
│       └── movements (GET, HEAD)
├── /admin/replacement-expiry (GET, HEAD, PATCH)
│   └── / (GET, HEAD, PATCH)
├── /admin/returns (GET, HEAD)
│   └── / (GET, HEAD)
│       └── :id (PATCH)
│           ├── /bank-details (POST)
│           ├── /photos/:photoId (GET, HEAD)
│           └── /original-parcel (POST)
├── /admin/finance (GET, HEAD)
│   └── / (GET, HEAD)
│       ├── supplier-entries (POST)
│       ├── summary.csv (GET, HEAD)
│       ├── monthly.csv (GET, HEAD)
│       └── expenses (POST)
│           └── /:id (PATCH)
├── /catalog (GET, HEAD)
│   ├── /photos/:photoId (GET, HEAD)
│   └── /:slug (GET, HEAD)
├── /checkout/config (GET, HEAD)
├── /checkout/orders (POST)
│   └── /:orderNumber/bank-transfer-proof (POST)
├── /checkout/quote (POST)
├── /newsletter (POST)
│   └── /unsubscribe (POST)
├── /storefront/content (GET, HEAD)
└── * (OPTIONS)

```

## Final deployment record

**Verified runtime / QA checkpoint:** [aef27d787ce29d87b12b7c0c949ef49dac59d975](https://github.com/myasimsk/waqaralanabi.com/commit/aef27d787ce29d87b12b7c0c949ef49dac59d975) on `storefront-preview`, 19 December 2026.
- [Backend checks 50460742489](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50460742489) — 4/4 jobs successful (typecheck/build, 14 PostgreSQL regressions and synthetic restore rehearsal, Operations browser accessibility, Chromium guest and full matrix, Firefox and WebKit compatibility).
- [Signature Gallery and 3D 50460742462](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50460742462) — 3/3 jobs successful (Chromium, Firefox and Linux WebKit, actual software mesh in headed Gallery/Volume, fallback and 108 homepage layouts). Total 7/7 executed CI jobs passed. The [separate hosted mutating acceptance workflow](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50460742511) was intentionally skipped; no authenticated hosted staff account was available.
- Existing free Render deploy `dep-dcj38fuq1p3s73f4ov70` reported live at the exact runtime commit. Cloudflare Pages and API revision headers matched it, readiness reported PostgreSQL connected, `X-WA-Live-Commerce: false`, simulated checkout enabled. The read-only `qa/verify-preview.mjs` passed 8 HTML entry points, 23 assets (byte hashes matched), 23 anonymous protected-route checks (401, no-store). An initial HTTP 429 readiness sample recovered without changing rate limits.
- Independently reloaded the deployed storefront in cloud Chrome, confirmed the master-41 script, front/back polo and full-length trousers, 3D unsupported fallback with front/back still usable, return to rail and both themes. Reopened the deployed admin sign-in gate and verified its master-41 script and preview-only warning. No real or shared synthetic mutation as part of hosted verification. Actual native device/GPU, signed-in hosted staff and full production/provider checks remain open.
- The following documentation-only checkpoint records this evidence; it need not trigger another backend deploy. A Pages revision change with identical backend runtime inputs is expected. The verified runtime remains the commit above. Do not proceed to commercial activation or further development expansion without the owner’s acceptance.
