# Storefront preview QA

## Prompt 18 current evidence

5 December 2026 · Owner acceptance pending. This register supersedes earlier pending lists. The historical entries below retain individual test scopes and dates.

[CI on 475fb1e](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47494758671) passed all four jobs. Nine backend tests ran with zero skips. The restore drill, typecheck, build, Chromium, Firefox and Linux WebKit checks passed. [Automated hosted purchase](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47494758685) was deliberately skipped. No hosted orders, changes to historical records or financial policy updates were required.

Cloudflare Pages reported 475fb1e. Both HTML pages and all 15 sampled local asset URLs matched the tested files byte for byte. Static fragment targets resolved in both pages. The storefront returned noindex and the framing policy. Readiness through Pages and directly through Render returned 200 with a connected database. Checkout configuration advertised preview orders. Anonymous requests for orders, staff, Finance CSV, an existing invoice and the receipt route returned 401. Main was ca669b6. Domain configuration was outside this review.

| Area | Verified evidence | Outstanding acceptance |
|---|---|---|
| Identity and staff | Fixture switches customer in the same tab and clears checkout fields and receipt. PostgreSQL rejects revoked staff and denies active support access to a populated refund. Earlier hosted owner and customer sessions worked. | Repeat using existing signed-in preview accounts. Verify role boundaries and logout on the deployed build. |
| Product photos | Hosted draft retained the main Burgundy image and eight variants after reload. Current fixture verifies immediate removal of a secondary assignment while preserving an unsaved cost. | Verify before reload on a disposable hosted draft. |
| Replacement | Earlier hosted WAT-20261204-20A13D58E5 reconciled as PKR 8,900 less 6,500 plus 250 exchange delivery = 2,650. Tracking was entered in a note. API and browser fixtures cover dedicated tracking. | Compare both signed-in views for a replacement with saved courier and tracking. Preserve the historical record. |
| Stock and Finance | Earlier hosted reports showed PKR 13,000 simulated monetary refunds for 1–4 December. Isolated tests reconcile one-time restock, collection and split settlements. | Provider read-only evidence for historical row counts, stock movements and order-level settlement uniqueness is unavailable. Period totals alone cannot establish these. |
| Performance and images | One concurrent batch measured first byte at 6.53 s for store HTML, 6.32 s for admin HTML and 3.43 s for proxied readiness. HTML and assets required revalidation. Seven public products had zero uploaded photos. | Real WebP transfers and cache revalidation, provider cold/warm profiling and field Core Web Vitals remain open. This sample cannot establish a speed change. |
| Interface | Static links and sampled assets resolved. Prior automated checkout, gallery, alert and theme checks passed. Missing photographs and draft policy copy require owner content. | Physical gestures, VoiceOver, text contrast over real assets, external links and signed-in controls need owner review. |

**Render deployment verified on 5 December 2026.** A one-time manual deployment replaced `e83e66b` with tested commit `475fb1efa79b57327f8d57ff539e8fcbd43d17aa` on the existing preview service. Render reported the service live using Node.js 26.14.0. Direct readiness returned HTTP 200, database connected, the exact SHA in `X-WA-API-Revision` and `X-WA-Live-Commerce=false`. The preflight dashboard showed `COMMERCE_LAUNCH_READY=false`, `PREVIEW_CHECKOUT_ENABLED=true` and Auto-Deploy Off. No configuration edits or database resets were made. Checkout configuration returned HTTP 200 and anonymous order access returned 401. The admin login screen prevented verification of existing synthetic records from this session. That signed-in check remains open. [Render deployment](https://dashboard.render.com/web/srv-dc5bjavf3r2c73e9492g/deploys/dep-dca0qsojo6nc739rh8hg)

<details>
<summary>Historical evidence through Prompt 17</summary>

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

Hosted admin displayed all three orders with SKU `WA-PREVIEW-POLO-2-L`, Burgundy size L, PKR 6,500, and Pending payment. Inventory showed 10 on hand, three reserved and seven available. The original 390 px checkout exposed a registration gap. The recovered-checkout regression below covers the fix.

## Accessibility, privacy and performance smoke checks

- Axe detected low-contrast catalogue metadata, newsletter copy, and admin labels, plus an invalid ARIA label on a decorative ticker. Fixed those findings. The 390 px light-mode storefront and admin entry smoke scans returned zero axe violations under the selected WCAG rules. Run `node qa/accessibility-smoke.mjs` with `axe-core` and `playwright-core`, or point `WA_AXE_SCRIPT` at an installed axe script. This does not cover all page states or dark mode.
- A second synthetic customer was denied access to the first customer's order, saved address and support thread. The same session could not retrieve admin-only payment proofs or return images. The address owner could create, edit and remove their own entry.
- A hosted HTTP sample returned 200 on the storefront, admin, catalogue and readiness routes. Observed end-to-end times were 5.91–7.73 seconds from the test runner. This includes its proxy and network path and is not a browser rendering or Core Web Vitals benchmark.

## Recovered checkout registration and dark mode

- A new preview checkout holds a random claim secret in browser memory. The API stores its hash and acknowledges a matching replay without returning the secret. PostgreSQL tests verified that a changed secret produces a conflict without order details, the original order is reused and accounted for once, and the original secret can complete signup and sign-in after replay.
- The checkout browser regression passed at all nine widths and confirmed that account creation is offered after the recovered response. On hosted Chromium with 390 px phone and touch emulation, the test dropped the first successful server response, retried with the same idempotency key, verified that the replay returned no access token, and registered a synthetic account. The original order `WAT-20261128-589F7CA795` appeared in account history with the selected Burgundy L variant and pending payment in the checkout response. The fix is deployed from `9c8a7a8`.
- Fixed dark-mode contrast for the collection count and footer brand text. The sampled 390 px storefront passed axe in both light and dark modes, and the sampled admin entry view also passed.
- Email-based password reset still needs official email configuration for a hosted end-to-end run.

## Open verification

- Physical-device touch and Safari/Firefox coverage.
- Full responsive audit of every subpage, modal and both themes, including manual contrast and assistive technology.
- Complete accessibility coverage and a throttled performance audit remain open. Core Web Vitals and accessibility conformance are unverified.
- Official email delivery and end-to-end password recovery require email configuration. Real payments, production image storage and the remaining tracker features stay open.
- This report does not certify launch readiness.

## WA Circle membership settings

The PostgreSQL suite passed all eight tests with the new migration. It verified owner updates, rejection of customer access, validation of out-of-order thresholds, stale-edit protection and the tier displayed for a synthetic customer after delivery. Frontend scripts passed syntax checks. On the hosted preview at `60354b4`, the owner saved a synthetic tier, reopened the panel and confirmed it persisted, then restored the original empty configuration. Membership configuration starts empty and does not apply benefits or credit at checkout.

## Draft rewards and failed replacement inspection

- The owner can save draft earning and redemption rates. Draft saves cannot enable earning, and the previous fixed synthetic earning rate is disabled. Points already recorded remain visible.
- Replacement orders require a passed physical inspection before preparation or shipment. Failed inspection cancels an unshipped replacement, releases inventory and closes the pending simulated payment atomically. Failed requests cannot authorize a refund, and the decision is audited and appears in customer notifications.
- The PostgreSQL regression covers partial claims against multiple purchased units, over-claim prevention, inspection gating, failed inspection, duplicate requests, stock release, the payment transition and notification.

- Release `e0c8394` was verified on Render and Cloudflare Pages. The hosted owner saved and reopened two synthetic draft rates, then restored both fields to empty. The full failed-exchange flow ran against isolated PostgreSQL with synthetic orders.
- The fixture-backed checkout keyboard regression passed all nine widths in Chromium and Firefox. The 390 px Chromium axe smoke checks passed for storefront light and dark mode and the admin entry screen. These checks used emulation. WebKit downloaded but could not start because the Linux runner lacks GTK and related libraries. At 1440 px, hosted Firefox placed synthetic order `WAT-20261128-711394FE55` for Burgundy L, verified the variant price and pending payment, created a preview account and found the original order in its history. Hosted Firefox touch, physical devices and Core Web Vitals remain open. Render reported release `12a0589` live, and Cloudflare served its updated frontend and returned database readiness.

## WA Circle wallet and checkout

The backend build and all eight PostgreSQL integration tests passed. The wallet scenario covers ownership checks, duplicate adjustments, a rejected negative balance, concurrent spending, checkout replay, customer and admin order records, cancellation reversal, refund-to-credit approval and finance separation, zero remaining payment and restoration on return. Chromium ran checkout regressions at all nine widths with credit enabled and disabled in browser fixtures. Three axe smoke checks passed. The preview environment switch defaults to off. No expiry policy is configured.

Hosted release `aeca5af`: opened an existing synthetic customer in WA Control Room and verified the wallet displayed PKR 0 and the disabled issuance/redemption notice. The refund and exchange settlement switches were unchecked. The full spending and cancellation workflow was exercised against isolated PostgreSQL with simulated credit enabled. Hosted issuance and redemption remain gated pending owner approval.

## Replacement reservation expiry

PostgreSQL integration covers the disabled default, owner settings, invalid windows, deadline assignment, disabled enforcement, dispatched-order protection, a race between simultaneous sweeps and late receipt, single stock release, payment closure, customer history, one notification, and one audit entry. The hosted policy stays disabled pending owner approval.

## Checkout and order-document release after 7b418f2

TypeScript checking and the backend build passed. All eight PostgreSQL integration cases passed, including rejection of a stale merchandise subtotal, printable order snapshots, customer ownership checks and curated recommendation persistence. The checkout regression passed at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels in Chromium and Firefox using fixture responses. Chromium used an alternate preview origin. The 390 px Chromium axe smoke tests passed for the light and dark storefront and light admin entry. These tests used browser emulation. They do not establish physical-device or hosted visual coverage.

## Original-parcel dispatch and gallery regression

After commit b8ba2dc, the eight PostgreSQL integration cases passed with migration 027. Two simultaneous dispatch attempts produced one success and one conflict. A previously settled return rejected dispatch, and the failed-inspection customer history exposed the correct synthetic tracking reference. Chromium gallery checks at 320, 768 and 1440 px covered colour changes, zoom, absent photos and the bag image. The fixture exposed ambiguous matching when a variant lacked an ID. Gallery selection now requires an actual variant ID for an exact match.

## Hosted acceptance evidence for 787be58

Render reported a successful rollout. Cloudflare served the updated gallery script. The same-origin readiness endpoint returned a connected database and checkout configuration enabled preview orders. The following hosted purchases used synthetic identities. All three confirmed the selected Burgundy L SKU WA-PREVIEW-POLO-2-L, PKR 6,500, pending payment, customer order history and an authenticated invoice download containing the original order number.

| Browser and viewport | Order | Result |
| --- | --- | --- |
| Chromium, 390 px emulated touch | WAT-20261128-9AFADA79B9 | Dropped the first response after the server accepted the order. Two submissions used the same key and returned one order. Registration and invoice download passed. |
| Chromium, 768 px emulated touch | WAT-20261128-3B9D0F6C01 | One submission, registration, order history and invoice download passed. |
| Firefox, 1440 px desktop viewport | WAT-20261128-E28E86A915 | One submission, registration, order history and invoice download passed. |

During deployment, a readiness probe returned 502 before the new instance was live. It returned 200 after deployment. Hosted packing-slip download, failed-inspection dispatch, full cross-browser admin review and physical-device acceptance remain outstanding for this release.

## Recovery and pricing verification, 29 November 2026

The recovered draft photo change (9cf3d1f) deployed on Render. The hosted Control Room loaded four 720-pixel private photos for an unpublished synthetic product and identified its main photo. The owner downloaded the packing slip for WAT-20261128-9AFADA79B9. The order detail showed Burgundy L, the original SKU and PKR 6,500.

A real PostgreSQL 16 logical backup was restored to a new, isolated database. The test compared the original order lines, address snapshot, stock on hand and reserved, payment status and amount, original photo bytes and the disabled expiry policy. All eight existing database integration tests passed. The restore used synthetic data only.

Chromium checkout fixtures at all nine target widths displayed PKR 6,250.49 and submitted exactly 625049 minor units, including after an interrupted response. The simulated wallet fixture also passed. At 390 px the tenth unit disabled the increase button and decreasing quantity enabled it again.

## Product media and recovery tooling

PostgreSQL integration tests verified a WebP rendition, conditional 304 response, invalidation on replacement and loss of access after deletion. The draft creation test assigned the Cream photo directly to the M variant. Truncated uploads with a valid PNG signature were rejected. The backend typecheck, build and eight database tests passed locally.

The first CI recovery run used a newer pg_restore than PostgreSQL 16 and failed on transaction_timeout. The recovery step now runs the client tools from the PostgreSQL service container so its client and server major versions match.

## Catalogue storage and bulk inventory

All eight PostgreSQL integration cases passed with migration 029 locally. The synthetic product case verifies gallery publication, draft privacy, thumbnail generation, reordering, replacement and deletion. It also checks successful batch edits, rejection of stale inventory and rollback when one row conflicts. TypeScript and the backend build passed. R2 activation and Neon provider recovery are pending account configuration.

## Checkout and account acceptance · 30 November 2026

On hosted release ec4a0f9 the storefront confirmed synthetic order WAT-20261129-C8EA491789 for a Burgundy M Signature Polo Shirt, PKR 6,500, free delivery and simulated COD marked not collected.

In isolated Chromium sessions with reduced motion at 390, 768 and 1440 px, the storefront placed an order against Fastify and PostgreSQL 16. The customer registered from confirmation, saw the persisted order, edited profile and address, opened points history, wallet, returns, wishlist and notifications, and submitted a support ticket. Empty-state checks do not exercise an approved return or a funded wallet. Run backend/tests/browser/customer.mjs from backend with a local TEST_DATABASE_URL, WA_PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE_PATH.

Checkout failure and retry fixtures passed at all nine requested widths. Eight database integration tests passed. TypeScript and production build passed. Browser sizes are emulated. This run does not establish physical-device, Firefox, Safari or hosted signed-in coverage.

## Firefox and WebKit acceptance · 30 November 2026

Firefox 144 and Linux WebKit 26 completed the nine-width cold-start, validation and lost-confirmation retry fixture. Both engines passed the storefront, signed-in WA Circle tabs and six Control Room workspaces at 320, 768 and 1440 px in light and dark. Workspace tests used fixture API responses.

Both engines also ran checkout, receipt registration, profile, address, wishlist, support and sign-out against isolated PostgreSQL and a real loopback HTTP server at 390, 768 and 1440 px. The invoice contained the original order identifier and required authentication after sign-out. The available/unavailable wallet and returns screens reflect the synthetic account's actual state. The PostgreSQL commercial integration case exercised rate configuration, discount contention, fees, finance totals, inspection and settlement. No hosted financial rule was enabled.

This is Linux browser emulation. Actual iOS Safari, Windows software, hosted authenticated actions and field performance measurements require separate evidence. The checklist for owner testing is owner-acceptance-checklist.md.


### Hosted post-delivery checkpoint, 3 December

Synthetic order `WAT-20261203-48D8E98A44` is linked to a signed-in QA customer. Staff and customer sessions remained open in separate tabs. Before dispatch the Burgundy M polo showed 9 on hand, 4 reserved and 5 available. Staff advanced the order through simulated delivery. WA Circle showed Delivered, Paid, the synthetic courier and tracking reference `QA-48D8E98A44` after a page refresh. Switching back to Orders without reloading had shown the previous Confirmed/Pending state. The Returns & Exchanges tab loaded the eligible order and offered refund and exchange for its one item.

Resume by submitting the two synthetic photos for the refund, then verify inspection, settlement and inventory and finance deltas. Customer support reply and notification, a separate exchange order, the order-history refresh fix, focused regression tests and viewport/theme coverage remain open.


### Hosted refund settlement

For `WAT-20261203-48D8E98A44`, WA Circle accepted both synthetic product images and Control Room displayed both full thumbnails. Staff approved the return, recorded simulated receipt, passed inspection with sellable restocking, authorized and recorded PKR 6,500 in simulated refund. WA Circle displayed the completed refund and the corresponding stage notifications. The completed staff record removed the review action. Inventory changed from 9 on hand, 4 reserved, 5 available before dispatch to 9 on hand, 3 reserved, 6 available after settlement. Order summaries retain Delivered and Paid while the return record shows the separate simulated refund. Dedicated finance export reconciliation and server-side duplicate replay verification remain open.

Order History refresh on tab entry is committed at `eeffe37`. JavaScript syntax passed. Hosted verification of that commit, separate staff support reply, and mobile/desktop light and dark regression coverage remain open. Both test sessions were retained.


### Delivery details and refund display checkpoint

Commit `472449e` completes the source changes for saved checkout delivery details, guest versus WA Circle linkage, courier copy actions, packing-slip contact and tracking details, and settlement amounts beside original order payment history. Both changed browser scripts passed Node syntax validation. Hosted guest and document checks, the hosted Order History refresh regression, duplicate refund and inventory checks, Finance export reconciliation, staff reply and notification, and device/theme coverage remain open. The previously completed hosted refund is the fixture for settlement display verification.


### Hosted delivery follow-up

Backend checks passed on feature head `472449e` in [run 47113570828](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47113570828). The hosted customer workflow skipped ordinary pushes because its job is gated on manual dispatch or the explicit commit marker. The documentation checkpoint did not match the backend workflow's paths.

The hosted Control Room showed the new delivery section for WAT-20261203-48D8E98A44, including the saved synthetic recipient, address, WA Circle linkage and original line and payment details. Both copy buttons wrote the expected synthetic values to the clipboard. The expected PKR 6,500 refund summary was absent in the hosted staff detail and retained customer view. Confirm the Render deployment and refresh the customer frontend before attributing the difference to application code. Guest checkout, packing slip, Finance, duplicate refund/restock, rapid navigation, support and viewport/theme checks remain open.


### Refund choice checkpoint

`c1512b4` adds an explicit customer settlement choice and preserves existing claims. The existing owner and environment credit controls gate the credit option. Staff cannot switch an explicitly monetary request to credit. Browser JavaScript syntax passed. Backend migration, end-to-end settlement, Finance exports, and hosted deployment remain unverified. Outstanding work includes the separately accounted opt-in reward, restricted bank details, mixed-tender reconciliation and the missing hosted PKR 6,500 order summary.

Draft policy for owner review. Eligible customers may choose a standard monetary refund or WA Circle Credit where offered. Monetary refunds are processed within 7–10 days after final approval and successful inspection. Any optional promotional credit is shown before selection. Applicable consumer rights continue to apply.


### Refund migration regression

The PostgreSQL suite in run 47181650917 reproduced an exchange submission failure because migration 033 rejected an exchange with a null refund method. Migration 034 in `ca374a5` replaces that constraint and preserves existing claims. [Backend run 47182407200](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47182407200) passed the migrations, PostgreSQL integration and concurrency suite, recovery rehearsal, typecheck and production build. The opt-in reward, separate ledger accounting, hosted deployment and PKR 6,500 reconciliation still require verification.


### WA Circle refund reward

The owner can configure the refund reward in WA Control Room. It defaults to 5% with activation off. Only an explicit customer choice of WA Circle Credit qualifies, and the reward is calculated on the refundable monetary amount rounded to the nearest minor unit. Restored checkout credit follows the existing reversal path. The refund principal and promotion have distinct ledger entries. Wallet credits use the existing non-expiring balance model. Finance shows promotional refund rewards and the current outstanding wallet balance, including in the summary CSV.

[Backend run 47183348830](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47183348830) passed on `659bf86`, including migrations, the concurrent settlement regression, ledger and Finance assertions, typecheck and build. Hosted deployment, explicit fractional rounding and mixed-tender reward scenarios, and the historical PKR 6,500 fixture reconciliation remain to verify.


### Refund reward rate and mixed tender

New claims preserve the reward rate at submission, and older claims receive a zero snapshot because no historical rate was recorded. The PostgreSQL regression changes the rate and disables rewards between submission and settlement, then verifies the original rate is applied. It also covers fractional rounding on a synthetic mixed-tender order, separate principal, promotion and wallet restoration entries, and a rejected repeated completion on a fully credit-funded refund. The initial mixed-tender test had a duplicate variable declaration, corrected in `ef6d8d0`. [Backend run 47184926177](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47184926177) passed. Hosted revision and the historical PKR 6,500 reconciliation remain open.


### Successive partial refunds and restocking

The PostgreSQL regression at `9b63e4a` uses a synthetic discounted order containing two products with two units each, paid with both money and existing WA Circle Credit. Two successive claims include one multi-unit, multi-product claim. Excess claims are rejected. Concurrent inspection and settlement attempts each produce one success and one conflict. After each settlement the test reconciles variant stock, refund principal, restored checkout credit, promotional reward, wallet balance and Finance summary. The final totals equal the original eligible monetary and credit payments, with no items left eligible. [Backend run 47186253791](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47186253791) passed. Hosted refund reconciliation remains outside this regression milestone.

### Bank details for authorised monetary refunds

On storefront-preview, the PostgreSQL integration suite exercises customer authentication and ownership, support-role denial, pre-authorisation and credit-claim exclusion, invalid IBAN and mismatched confirmation, masked confirmation, encrypted storage, owner-only reveal, stale destination rejection, withdrawal, expiry, atomic deletion on simulated settlement and duplicate settlement rejection. The audit assertions use event names and IDs. Browser fixtures exercise customer submission and masked confirmation and the owner's reveal/hide actions at 390 and 1440 CSS pixels in both themes. These browser tests use synthetic API fixtures, while the database tests call the application routes against isolated PostgreSQL.

The initial run caught a duplicate variable name in the regression fixture. After correction, [run 47188255691](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47188255691) passed the database tests, restore rehearsal, four Chrome viewport/theme combinations, TypeScript and build. The separate hosted checkout workflow is opt-in and was skipped. No hosted signed-in bank submission or physical-device test is recorded here.

[Final run 47188636596](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47188636596) passed on `d80c226`. It also verified that modified ciphertext cannot be decrypted or revealed, and repeated the responsive checks and production build.

### Hosted historical refund verification

On preview backend `8bacfd4`, WA Circle Orders and WA Control Room order details both show PKR 6,500 recorded for WAT-20261203-48D8E98A44. The 1–4 December Finance CSV reports 650000 minor units refunded in simulated mode as a period total. The check created no settlement. The runtime bank encryption key, synthetic bank refund walkthrough, and exact Pages revision remain open. Render Shell is unavailable on the free plan.

Hosted follow-up: the signed-in synthetic account had no eligible delivered, paid orders for a new return. Updates showed the historical delivery notification. Returning to Orders displayed the existing recorded refund without a page reload. A newly changed order was not exercised. A fresh synthetic delivered order and authorised monetary claim are needed to exercise bank submission, runtime key validation and settlement. The encryption configuration was not changed and the encrypted-row count was not verified.

Hosted test order WAT-20261204-FC4F77DB72 reached delivered and paid in simulated COD. Checkout reused a different synthetic email than the signed-in WA Circle account and offered Create preview account. Association with the intended QA account, Order History status refresh, and end-to-end refund remain open. No bank submission or settlement was attempted for this order.

WAT-20261204-FC4F77DB72 was recovered using Create preview account with the original checkout claim. Checkout had retained a different synthetic email, and the preview backend associates orders only when the session and submitted email match. WA Circle showed the recovered order delivered and paid. The monetary claim accepted synthetic front and back images and completed approval, receipt, inspection and owner authorisation. Synthetic bank submission returned “Secure bank collection is temporarily unavailable.” The application emits this before database writes when its encryption secret is absent or shorter than 32 characters. Existing encrypted rows were not counted and no key or settlement was changed. Verify the encrypted-row count via authorised read-only access before provisioning a replacement or new key.

Hosted monetary refund acceptance passed for WAT-20261204-FC4F77DB72 on Render revision `e83e66b`. Neon preview `neondb` returned zero encrypted rows before key provisioning. A Render-generated server-only key took effect after deployment. Synthetic bank submission succeeded, customer and owner views masked the account, and the signed-in owner review resolved the synthetic holder. The PKR 6,500 simulated settlement completed and the count-only query again returned zero, confirming deletion. WA Circle Orders displayed the refund after switching tabs without a page reload, and Updates listed authorisation and completion. Finance showed PKR 13,000 in simulated cash refunds for December 1–4, up from PKR 6,500. This run did not exercise non-owner reveal denial, credit rewards, the exact Cloudflare revision, or responsive coverage.

Hosted guest COD order `WAT-20261204-95E3ADD573` confirmed after signing out of the QA customer and reloading. Checkout contact and delivery fields were empty before entry. No WA Circle account was created. Control Room showed Guest order, the submitted synthetic email, the saved delivery snapshot and one Black M Signature Polo Shirt at PKR 6,500. Both copy controls returned the saved phone and address. Simulated processing, dispatch and delivery completed, with the order delivered and paid. The downloaded HTML invoice and packing slip contained the order reference, product, saved address, courier and tracking. Preview checkout deliberately saves a fixed recipient, phone and address fixture, dropping the submitted second address line, province and postcode. End-to-end fidelity for submitted delivery fields therefore remains unverified. Guest sign-out without reload, optional claim for this order, mobile and theme coverage and a new CI run were not exercised.

Guest acceptance follow-up: checkout now clears contact and delivery fields and the receipt file when WA Circle observes a customer identity change. The isolated production-commerce HTTP fixture now asserts the exact persisted guest email and shipping snapshot, including the second address line and postcode. Hosted preview continues to use its fixed synthetic delivery snapshot. The new regression result, hosted no-reload and account-switch checks, original claim availability, and the mobile and colour-mode matrix remain to be verified.

The retained preview confirmation for WAT-20261204-95E3ADD573 successfully opened optional account creation using its original checkout claim. After synthetic registration, WA Circle displayed the existing order, courier tracking and invoice link. No replacement order or settlement was created. Hosted asset inspection was blocked by the browser and the sign-out check did not reach the sign-out control. Deployment, checkout field and receipt clearing on sign-out/account switch, production-mode document and copy fidelity, and the responsive theme matrix remain open.

Guest acceptance follow-up: Actions run 47301791680 reached the production-mode document regression and returned HTTP 404. The document routes were registered only when preview checkout was enabled. The application now registers those authenticated routes in either checkout mode and labels documents as simulated only in preview mode. The corrected run, isolated Control Room/copy and session-transition checks, 390px and 1440px theme coverage, and Cloudflare deployment confirmation remain open.

Guest document regression verified in [Backend checks run 47306618716](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47306618716) on `4334e6d`. The isolated PostgreSQL HTTP test checks the submitted synthetic guest delivery fields in both authenticated document downloads. The document route now accepts production `WAA-` and preview `WAT-` order numbers. This result does not verify the hosted Cloudflare identity change, browser account transitions and receipt clearing, production-mode Control Room clipboard fidelity, or the 390px and 1440px light/dark matrix. The local Chromium launcher has no installed browser executable.

The guest browser job in [run 47336333443](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47336333443) passed at 390px and 1440px in light and dark themes. Chrome used fixture API responses to verify sign-out and sign-in as a second synthetic customer in the same page, clearing contact and delivery fields and selected receipts at both transitions. It opened checkout and a production-format guest order in Control Room, checked layout bounds and delivery fields, and verified both values passed to a clipboard stub. The separate database-backed delivery snapshot and document regression passed previously in run 47306618716. The hosted workflow was skipped and the Cloudflare identity-change deployment remains unconfirmed.


## Hosted exchange acceptance — 4 December 2026

- In hosted Chromium, WA Circle submitted one Black M Signature Polo Shirt from synthetic order `WAT-20261204-95E3ADD573`, with front and back photos, for one Beige M Relaxed Pleated Trousers. The PKR 8,900 replacement less PKR 6,500 item credit yielded PKR 2,400 before shipping. A request-specific synthetic PKR 250 charge brought replacement `WAT-20261204-20A13D58E5` to PKR 2,650 COD.
- Before inspection, Control Room offered no dispatch action and the attempted processing transition left the order confirmed. After parcel receipt and passing inspection with the sellable restock option checked, processing, simulated shipment and delivery succeeded. The replacement showed paid and both portals showed the exchange complete. WA Circle Order History showed delivery and payment. Updates showed placement, preparation, shipment, payment, delivery and the original order's inspection result.
- Finance for 1–4 December showed PKR 250 shipping income. This was a period total. Order-level Finance attribution, exact before/after variant inventory counts and replacement courier/tracking display remain unverified. Prior isolated failed-inspection and reservation-expiry evidence was retained. No application code changed in this pass and no new test run was verified.


### Replacement reconciliation follow-up

- Hosted Control Room and WA Circle both show replacement `WAT-20261204-20A13D58E5` paid in simulation at PKR 2,650. The PKR 8,900 replacement less the PKR 6,500 merchandise credit from `WAT-20261204-95E3ADD573`, plus the request-specific PKR 250 test delivery charge, reconciles to that amount. The Finance period aggregate does not prove a single order-level payment or settlement entry.
- Neither hosted replacement view displayed courier or tracking. The tracking reference in WA Circle belongs to the original order. Whether replacement tracking was saved or omitted during simulated fulfilment remains open.
- Exact Black M restock and Beige M reservation/stock deduction counts, and uniqueness of payment and settlement rows, remain unverified. The hosted views show the final state but do not expose the historical movement counts or transaction cardinality. No inventory figures were inferred. Retain the existing isolated failed-inspection and reservation-expiry evidence. Use read-only preview ledger evidence or a focused isolated exchange regression to close the remaining gaps.
- Hosted acceptance Actions run 47378219513 on checkpoint 01f2e27 was skipped. No new regression pass is claimed. This follow-up made documentation changes only.


### Exchange regression follow-up

- Backend Actions run 47379707205 for `036b146` executed the PostgreSQL suite (8 passed, 0 failed), including replacement reservation and deduction, one-time returned-item restock, and replacement courier/tracking persistence and both authenticated order-detail API responses.
- The hosted dispatch reference was entered in the operational-note prompt. The dispatch handler sends tracking only from the separate courier and tracking fields. This explains why that input did not populate replacement tracking. The original order's tracking remains separate. No hosted records were edited.
- `0e6916a` adds assertions for repeat delivery rejection, one collected payment of the expected amount, single inspection and completion audit events, and Finance deltas for replacement merchandise, delivery, returned merchandise, collected payment and net revenue. The first run failed because the assertions ran before the replacement order number was initialised. The corrected PostgreSQL test step passed in Actions run 47380506459 for `d35fed5`. The Finance comparison isolates the replacement workflow's contribution to the summary through before/after deltas.
- Hosted Neon row-level reconciliation and historical stock counts remain unverified. The tracking integration checks cover API responses. Dedicated browser-fixture verification of replacement rendering remains open.


### Hosted product media deletion

With owner approval, Control Room removed only the non-primary Cream photo from the Synthetic Media Acceptance Tee draft. The hosted editor reported “Photo removed”, the photo list retained the Burgundy M primary, and the eight visible variant inventory rows matched their pre-deletion values. The edit form still showed the removed Cream assignment after deletion. Commit `49ab98a` removes the obsolete assignment without resetting pending variant edits. Deployment and CI verification of the fix remain open. Original file response and order history were not independently checked during this deletion. Mobile media editing, gallery gestures and public/private media isolation remain open for this acceptance pass.


### Media follow-up

After a hosted reload, the draft's Burgundy M primary loaded at 1000 × 1200 pixels, the Cream assignment was absent, and all eight variant rows were present. Control Room order WAT-20261129-307434CC68 still showed one Burgundy M item with SKU QA-MEDIA-ACCEPTANCE-TEE-1-M at PKR 1,450. No further hosted deletion or order mutation was performed. This reload confirms persisted removal; it does not establish the exact deployed frontend revision or reproduce the same-session fix. Fixture regression f267ccc covers touch removal, pending cost retention, removal of a pending assignment for the deleted fixture photo, and editor overflow at 390 px. Backend checks run 47383740209 passed with the fixture executed at 390 px in light and dark modes. Earlier green run 47383132987 skipped the media assertions; the later fixture enters inventory through the mobile Workspace selector. Gallery gestures, the complete mobile photo workflow, and dedicated public/private media isolation acceptance remain open.


### Product media acceptance completion

Chromium fixture checks in Actions run 47385521251 executed at 390 px in light and dark modes. Two synthetic uploads persisted to the fixture API, one scoped to a colour and one to a variant. Touch-operated reordering promoted the variant photo to primary and the editor fit the viewport. The gallery regression executed at 390 and 1440 px, covering colour switching, the full-screen dialog and close, and at 390 px simulated touch events for swipe, pinch and double-tap. This is automated gesture coverage rather than a physical-device check.

PostgreSQL HTTP checks in run 47385273817 passed for public originals and WebP renditions, protected draft images, anonymous and unrelated-customer denial for receipts and return photos, exclusion of return-photo IDs from the public catalogue route, and denial of refund bank-detail reveal. The same run's browser fixture failed on a stale upload success message; commit 4d8cae4 waits for each rendered photo row and the subsequent browser job passed. No hosted records were changed. Exact hosted frontend revision confirmation remains deferred to final hosted acceptance.


### Prompt 15 visual refinement pass

Scoped stylesheet changes sharpen collection card typography and spacing, improve product detail links and focus states, simplify WA Circle header and order styling, and improve Control Room numeric scanning and mobile editor touch controls. The pass used existing logo assets, typography families and brand palette. No financial, inventory or account behaviour changed.

Backend Actions run 47387589646 passed. Its Chromium comparison ran before/after styles in light/dark at 320, 390, 768, 1024, 1440 and 1920 CSS px, checking storefront, WA Circle profile and Control Room inventory for document overflow and runtime errors with synthetic fixtures. Artifact 15868007125 contains paired screenshots at 390 and 1440 px. Existing focused browser and PostgreSQL steps ran in the same workflow. The screenshot comparison does not cover every dashboard tab, checkout state or physical device. Hosted inspection preceded this change; exact deployment and post-change hosted visual review remain open.


### Prompt 15 shopping and workspace follow-up

Refined the storefront CTA, mobile menu targets, bag, checkout feedback, WA Circle membership and service surfaces, and Control Room order detail and toolbar readability. Existing policies, brand assets and operations were retained. Browser fixtures compared checkpoint 9c3e45b against the new styles at 390 and 1440 px in both themes. Coverage includes product options, bag, checkout form, WA Circle orders, loyalty, returns, wishlist, updates and support, plus Control Room order detail, Finance and product editor. Both jobs passed in Actions 47389883053 and the visual comparison artifact is attached. Hosted desktop review confirmed the revised storefront CTA styling and authenticated Control Room loaded. Exact hosted revision, populated Circle states and checkout error/confirmation capture were not verified in this pass.


### Prompt 15 final visual acceptance

The Chromium browser job in Actions 47390711512 passed populated WA Circle and checkout feedback fixtures at 390 and 1440 CSS pixels in light and dark mode. Fixtures rendered a WA Classic membership with next tier, store credit ledger with spending disabled, replacement delivery tracking, completed refund and exchange, saved product, notification and support ticket. Checkout assertions covered required-field validation blocking submission, disabled processing control during the simulated request, recoverable simulated payment rejection, successful synthetic confirmation and the guest account-creation option. Screenshot artifact 15868039474 captures representative states. The checkpoint and candidate use the same application styles in this final test-only pass. No hosted orders were placed and no benefits were enabled. Exact deployed Cloudflare frontend revision remains a final hosted acceptance item.


### Prompt 16 performance and keyboard baseline

The 390 px Chromium lab fixture applied 150 ms configured latency, 200 kB/s download and 4× CPU throttling with intercepted synthetic responses. Before/after samples (runs 47392561336 and 47393087893): storefront LCP 484/528 ms, DOMContentLoaded 711/781 ms, cumulative long tasks 181/307 ms, sampled layout-shift sum 0/0; signed-in Circle profile ready at 1028/1137 ms from storefront navigation; Control Room detail ready at 510/499 ms from its own navigation with layout-shift sum 0.045/0.045. These single samples do not establish a speed improvement. Short-window request counts vary with sampling time. The fixture excludes hosted Render cold starts and real asset transfer, and does not measure field Core Web Vitals, canonical CLS or INP.

Checkout now focuses its close control and Escape dismisses one shopping layer, restoring the checkout trigger while the bag remains open. The duplicate global bag dismissal listener was removed. Gallery card images retain existing lazy loading and request async decoding. All four jobs in 47393087893 passed, including isolated Chromium, Firefox and Linux WebKit checkout keyboard checks at 390/1440 px, and existing Chromium gallery and PostgreSQL regressions. Remaining: hosted cold/warm timing, image delivery/cache profiling, broader contrast and screen-reader checks, Firefox/WebKit gallery gestures and physical-device acceptance. No accessibility conformance claim is made.


### Prompt 16 hosted sampling and gallery follow-up

Three consecutive hosted GETs per route returned HTTP 200. Median time to first byte from the workspace was 4.738 s storefront HTML (24,677 bytes), 4.200 s Control Room HTML (32,645 bytes), 4.772 s readiness (41 bytes), and 6.227 s catalogue (17,405 bytes). These measurements include the workspace network path. Static HTML showed substantial variation too. The samples did not establish a Render cold start or measure authenticated Circle/Control Room rendering. The hosted browser's read-only scope did not expose Navigation or Resource Timing, and the sampled public catalogue listed no uploaded product photos for a real WebP transfer or revalidation comparison. Fixture WebP and cache evidence remains applicable. No field or speed-improvement claim is made.

Representative source colour-pair ratios: WA Circle heading eyebrow 7.19:1, Control Room muted text on light paper 5.40:1 and on dark paper 9.08:1. This is a limited sample without a screen-reader or full WCAG conformance audit. Back-to-top now uses instant scrolling when reduced motion is requested. Actions 47398717297 passed all four jobs, including gallery regressions on Chromium, Firefox and Linux WebKit at 390 and 1440 CSS px. The mobile scenario dispatches synthetic touch events for swipe, pinch and double-tap and checks gallery initial focus and image alt. Physical iOS Safari and Android gesture behaviour, screen-reader announcements and controlled idle/warm profiling remain for hosted acceptance.


### Prompt 16 targeted accessibility and request regression

[Backend checks 47402015272](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47402015272) passed all four jobs at `a5ee821`. The Chromium log confirms that storefront startup and WA Circle opened against one overlapping checkout-configuration request per theme. The 390 px axe audit ran against the storefront, Circle profile, checkout dialog and Control Room order detail in both themes. It reported one confirmed light-mode newsletter placeholder contrast violation. The fix gives the email field an explicit cream background and dark text and adds a visible focus outline. The audit now fails on confirmed violations. The checkout fixture also checks focus and a native validation message on the first invalid field and verifies that the simulated payment error is rendered in the native alert live region.

A read-only hosted sample returned HTTP 200 for all nine GETs. TTFB in seconds, first request / immediate follow-ups on the same curl connection:

| Route | First | Follow-ups |
| --- | ---: | ---: |
| Cloudflare storefront HTML | 3.538 | 0.096 / 0.068 |
| Cloudflare-proxied readiness | 4.058 | 0.095 / 0.094 |
| Direct Render readiness | 3.083 | 0.094 / 0.085 |

Static HTML and API routes all showed a large first-request gap. Connection reuse and the workspace network path are part of this comparison. Render sleep state was unobserved, so this cannot isolate provider cold starts or establish a before/after speed improvement. The earlier interrupted sample medians were 3.98 s for HTML, 3.77 s for proxied readiness and 7.46 s for direct readiness. The catalogue lacked uploaded product photos during prior hosted sampling. Existing isolated PostgreSQL HTTP checks in [47385273817](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47385273817) retain evidence for original and WebP delivery and public/private boundaries. Hosted transfer and cache revalidation for actual product media remain open.

Axe flagged additional storefront and Circle contrast targets for manual review, including image-backed text. Browser assertions verify accessibility semantics and native validation behavior. Screen-reader announcements, physical devices, exact Cloudflare and Render revisions, authenticated hosted checks, provider-specific profiling and field Core Web Vitals remain open.

[Backend checks 47402907807](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47402907807) passed all four jobs on `7c1b8f1`. Chromium reported zero confirmed axe violations across the four sampled surfaces in both themes and exactly one overlapping config request per theme. Native checkout validation and the simulated payment alert passed at 390 and 1440 CSS px in both themes. The Firefox and Linux WebKit compatibility jobs and backend build and PostgreSQL regressions also passed. The [hosted acceptance workflow](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47402907889) was skipped.

### Prompt 17 security and financial integrity

Review baseline [6b5b4d2](https://github.com/myasimsk/waqaralanabi.com/commit/6b5b4d2). [Run 47405432497](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47405432497) passed three browser jobs. The backend stopped on a malformed catalogue PNG before reaching the populated bank test. Sharp reproduced a libpng read error locally. The follow-up reuses a decodable fixture and retains the damaged-file and MIME mismatch rejection assertions.

| Severity | Finding and disposition |
| --- | --- |
| Critical | No confirmed Critical exploit in the reviewed paths. Production activation and recovery require separate owner acceptance. |
| High | Sharp 0.34.5 carried native-library advisories. Updated to 0.35.6. Local npm audit of the backend lockfile including development dependencies returned zero known findings on 5 December 2026. |
| High | Disabling simulated checkout previously allowed the launch flag on preview. Startup now permits the flag only in test mode with a localhost storefront and loopback database hostname. The preview-origin regression rejects both checkout flag combinations. |
| Medium | Legacy refund requests could lack a recorded choice. Explicit Circle consent is now checked before any bank deletion or settlement. Existing manual bank safeguards also protect COD and transfer refunds. |
| Medium | Raw request URLs and error details could contain private data. Request and error serializers omit these fields. A local marker test checked query, cookie, error message and database detail suppression. Development email-code logging is limited to loopback storefront origins. Static Pages headers restrict framing, base URLs and object embedding. |
| Low | Refund choices now show a separate estimated promotional reward only when offered and selected. The accepted rate is stored at filing. The ledger distinguishes principal, restored checkout credit and promotion. |

Source review covered scrypt credentials, hashed sessions, expiry and revocation, HttpOnly and Strict cookies with Secure in production, 8-hour staff and 30-day customer lifetimes. Protected requests recheck account status and staff roles. Sampled routes bind SQL values, scope customer documents to the session identity and escape rendered text. Browser mutations check Origin and Fetch Metadata. Helmet and credentialed single-origin CORS apply to the API. Login throttling is process-local. Staff roles share some customer and order read access. Deploy-time proxy behaviour, least privilege and provider log retention require separate verification.

The PostgreSQL suite exercises invalid and reused guest claims, staff suspension and password replacement, private receipts and return images, and a populated encrypted refund. Active support receives 403 with no bank fields or view event. The owner receives 200 for the same record. Tests cover suffix masking, authenticated encryption, tampering, revision changes, withdrawal, expiry and settlement deletion. The 30-day expiry blocks reveal even before the background purge runs.

Financial checks cover server-priced variants, discount eligibility and final-use contention, shipping quotes, idempotency, unique payments, simulated COD and bank review, reservation release, failed inspections and one-time restocking. Locked orders and wallets, database constraints and integer minor-unit allocations protect split refunds and concurrent settlement. Finance checks reconcile exchange value, cash collected, cash refunds, restored credit, refund principal, rewards and outstanding liability separately. Tier progression uses lifetime points. Earning and redemption rules remain drafts. Enabled credit and reward scenarios use isolated data.

Preview migrations use a transaction, advisory lock and migration ledger. The isolated dump/restore drill compares orders, stock reservations, payments, media and disabled expiry. Hosted recovery, encryption-key recovery and historical reconciliation remain unverified. The review used synthetic fixtures and required no hosted database access.

[Backend checks 47493798377](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47493798377) passed all four jobs on `5b79291`. The log records nine tests passed with zero skipped, a successful restore drill, Chrome refund and reward assertions at 390 and 1440 px in both themes, and successful typecheck and build. Cross-origin logout was blocked and both revoked session cookies were rejected on replay. Chromium, Firefox and Linux WebKit compatibility checks passed. [Hosted acceptance](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47493798441) was skipped.

</details>

### Master QA in progress

The [Master QA register](master-qa.md) records fresh evidence and remaining checks. Both mobile contrast fixes passed CI on `ea74bec`. Owner acceptance remains pending the rest of the audit and signed-in hosted verification.

### Phase A storefront control checkpoint

[Run 47526834544](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47526834544) passed all four jobs. The storefront controls suite ran 18 browser configurations across Chromium, Firefox and Linux WebKit at 390, 768 and 1440 px in light and dark. Hosted Cloudflare `f4b4185` served the WA-001 and WA-002 assets byte for byte and preserved noindex. Render `475fb1e` returned connected, live commerce false and simulated checkout enabled. Hosted signed-in and remaining control-level checks are open in the [Master QA matrix](master-qa.md#phase-a-individual-results).

### Phase A navigation, product, bag and checkout follow-up

WA-003 fixed the footer Shop all pieces action retaining the previous category. Hosted recheck passed. An existing authorised synthetic customer session opened Client Services, listed two orders and triggered an invoice download. The dark skip link used the corrected colours on the deployed page. Hosted mobile hamburger and cross-account isolation remain unverified. The [Master QA matrix](master-qa.md#phase-a-follow-up-results) retains open rows and separates hosted, browser-fixture and PostgreSQL evidence.

### Phase A accessible acceptance closed

The [Phase A matrix](master-qa.md#phase-a-follow-up-results) records 35 passed, zero unresolved failures, two hosted exceptions and zero pending acceptance rows. Wishlist and member checkout used PostgreSQL fixtures, while mobile navigation and exact variant/recommendation paths used browser fixtures. Existing hosted invoice evidence was reused. [CI on 3e33fa2](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48619253627) is the closure run. A33 and A34 carry forward to final acceptance. No hosted orders, settings or records were changed.

### Phase B first checkpoint

[Run 48619783788](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48619783788) passed all four jobs on `41442ac`. Profile edits persisted after reopening the panel and the seven account tabs rendered their empty or initial states. The [Phase B matrix](master-qa.md#phase-b-started--wa-circle) records remaining account controls and hosted limitations.

### Phase B accessible acceptance closed

The [WA Circle matrix](master-qa.md#phase-b--wa-circle) records 11 passed, zero unresolved failures, one blocked and zero pending detailed rows. [Run 48631764259](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48631764259) covers saved addresses, notification markers and recovery, support and wishlist controls on isolated browser fixtures. Actual email verification and password recovery remain blocked pending an official sender. Phase C starts from the previously passing Control Room and PostgreSQL evidence.

### Phase C Control Room checkpoint

WA-004 and WA-005 align staff-visible workspaces and catalogue controls with existing backend permissions. Owner and staff browser fixtures cover dashboard and Workspace navigation, variant generation, draft submission and staff editor actions. Cloudflare served the corrected admin script at `30f1366`. The [Phase C matrix](master-qa.md#phase-c-workspace-and-product-checkpoint) links [CI](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48635905154) and records remaining editor and workspace actions. Hosted record reads are blocked by the absence of an authorised admin session. No hosted data or settings were changed.

### Phase C inventory and workspace follow-up

WA-006 protects unsaved catalogue changes during editor and workspace navigation. WA-007 validates Finance CSV responses before saving a file. Cloudflare served the corrected admin script byte for byte. [Run 48639147914](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48639147914) passed all four jobs. [Run 48639353488](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48639353488) verified Client Services and Circle through Firefox and WebKit. Chromium timed out in delivery draft fixture setup. The follow-up waits for the form to finish loading. The [Master QA matrix](master-qa.md#phase-c-inventory-and-workspace-follow-up) records individual acceptance results. Hosted authenticated checks remain blocked under C15.

The 390 px media fixture verified replacement of the primary photo and retained its variant assignment after reopening. Control Room fixtures covered customer pagination and detail, storefront announcement and FAQ editing, plus the correction that keeps photo controls open when a discard confirmation is declined. [Run 48818759238](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48818759238) passed all four jobs. Cloudflare served the corrected script.

[Run 48819533750](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48819533750) passed all four jobs on `c3737de`. Additional isolated coverage includes bulk variant save and reopen, Finance date filtering, pagination and void, and Circle tier validation and draft rates. Phase C has 38 passed, zero unresolved failures, one blocked, five pending and two not applicable.

### Phase C closure

All five remaining isolated Control Room scenarios passed. WA-009 corrected a populated Storefront copy editor overflow reproduced at 390 px in Firefox and WebKit. The fixed CSS was verified on Cloudflare. The [Phase C closure run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48823158545) passed all four jobs and covers the validation, pagination, newsletter, Client Services and storefront editor checks. The detailed matrix records 43 passed, zero unresolved failures, one blocked, zero pending and two not applicable. C15 retains hosted admin verification as blocked.

### Phase D initial evidence

The [backend job on 9e635bc](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48823158545/job/150117192926) passed nine tests with zero skips, including delivered packing slip tracking, private cache policy and the Finance merchandise date boundary at midnight in Pakistan. Existing refund, exchange, inventory and security evidence is mapped in Master QA. Readiness was confirmed on direct Render and on a second Cloudflare-proxied request. Hosted authenticated fulfilment and historical ledger reconciliation remain blocked.

### Phase D closure and Phase E entry

Phase D records seven passed, zero failed, one blocked and zero pending. D08 still requires an authorised hosted administrator and read-only ledger evidence. Compared with Render revision `475fb1e`, D06 and D07 changed backend test coverage only. No runtime fix is awaiting Render deployment.

Phase E reuses the Prompt 16 keyboard, reduced-motion, gallery, axe, checkout announcement and request-coalescing evidence. The expanded browser matrix checks opened mobile menus, populated Circle sections and Control Room workspaces at the nine target widths and three landscape sizes. Coverage uses Linux engines and viewport/touch profiles. Physical devices, OS-specific rendering, screen readers and true safe-area insets remain blocked. The 11 December public catalogue returned seven products and zero uploaded photo references. Hosted image transfer and cache revalidation remain blocked. See the [Master QA matrix](master-qa.md#phase-e--devices-accessibility-and-performance) for current timing and CI evidence.

### Phase E accessible closure

[Run 48831324157](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48831324157) passed all four jobs on `8336112`. The responsive fixture logged 72 passing configurations across Chromium, Firefox and Linux WebKit, both themes, nine target widths and three landscape sizes. WA-010 restored scrolling for the Control Room sidebar in short landscape viewports. Cloudflare served the matching stylesheet. The matrix records six passed, zero failed, two blocked and zero pending. Physical devices, native screen readers and hosted media and provider measurements remain open. The timing sample included one proxied readiness timeout. The two follow-ups returned HTTP 200. See the [Master QA matrix](master-qa.md#phase-e--devices-accessibility-and-performance).

### Master QA final verification · 11 December 2026

Phase F verified public Cloudflare revision `2df5d0e`, matching HTML and 12 asset URLs, and noindex on store and admin. Render reported `475fb1e`, readiness 200, a connected database and live commerce disabled. Public checkout configuration reported preview orders enabled. Anonymous admin reads returned 401. This proves the signed-out boundary. Existing authorised account and ledger evidence remains scoped to earlier reports and the current blocked rows.

[All four applicable CI jobs](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48831324157) passed on `8336112`. The [Master QA matrix](master-qa.md) records 109 passed, zero failed, seven blocked, zero pending and two not applicable, including seven distinct Phase F closure checks. See the [owner handover](master-qa-handover.md).
