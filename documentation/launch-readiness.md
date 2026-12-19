# Launch readiness

**Current preview gate (Phase 4):** [verified runtime and remaining final-review items](#phase-4-preview-verification--19-december-2026). Public launch remains blocked; the historical entries below retain prior evidence and do not authorize activation.

## Prompt 18 decision

**Owner acceptance pending signed-in record verification. Public launch is blocked.** Owner sign-off is pending. This table and the [current evidence](qa-report.md#prompt-18-current-evidence) supersede earlier open-item lists. Use the [device checklist](owner-acceptance-checklist.md) and [operating guide](owner-operating-guide.md).

### Production checklist

| Status and responsibility | Required evidence |
|---|---|
| Complete for preview · Development | Catalogue, variant and media editing, simulated checkout, customer portal, order processing, returns, replacements, staff controls and Finance passed isolated regression checks. PostgreSQL restore drill passed. |
| Open · Owner + provider | Complete device sign-off and authenticated preview checks in the QA report. Match provider revisions to the tested code. Record all exceptions. |
| Open · Development + provider | Isolate production database, hosts, API, secrets, sessions and media from test data. Limit database privileges, require TLS, verify CORS, secure cookies, rate limits, monitoring and log redaction. Rehearse migrations. |
| Open · Development + owner | Build and test a separately gated production release. Current startup guard restricts live mode to local tests. Several routes and Finance filters are preview-specific. Verify production order identifiers, reporting, returns and permissions before any activation. |
| Open · Provider + development | Set up official sender, deliverability and verified order claiming. Test registration, password recovery, notifications and revoked access. Confirm owner sign-in and recovery method. |
| Open · Provider + development + owner | Approve payment methods and merchant accounts. Test provider signatures, retries, duplicate prevention, cancellation, refunds, COD remittance and bank reconciliation against order and Finance totals in sandbox. Agree courier booking and tracking procedure. |
| Open · Provider + owner | Confirm durable PostgreSQL media capacity, retention and deletion for originals, receipts and return evidence. Restore an actual backup into isolation, compare counts and hashes, reconcile orders, stock and payments, and record recovery time. |
| Open · Provider + owner | Verify restricted recovery of the existing refund encryption key separately from database backups. Test recovery with synthetic ciphertext. Preserve the working key and keep it out of source, screenshots and reports. |
| Open · Owner | Approve photographs for every colour, measurements, fabric, care, descriptions, prices, costs, SKU inventory and availability. Remove test listings and placeholder content from the production catalogue. |
| Open · Owner | Approve legal, privacy and financial copy, staff roles and support contacts. Confirm free Pakistan standard purchase delivery, seven-day returns and exchanges, inspection, 7–10 day refunds and exchange charges. Keep optional loyalty, rewards, credit and expiry disabled without specific approval. |
| Open · Owner + provider + development | Record release and rollback revisions, backup, DNS state and named operator. Require explicit owner approval before domain changes or live commerce. Verify certificates, redirects, indexing, checkout and reconciliation after controlled cutover. |

**Stop and roll back** if privacy, price, payment, stock or recovery checks fail. Pause new orders, preserve the transaction trail, restore the last verified application and routing, then reconcile in-flight orders before reopening. Database recovery requires separate review to preserve newer transactions.

**Render deployment verified on 5 December 2026.** A one-time manual deployment replaced `e83e66b` with tested commit `475fb1efa79b57327f8d57ff539e8fcbd43d17aa` on the existing preview service. Render reported the service live using Node.js 26.14.0. Direct readiness returned HTTP 200, database connected, the exact SHA in `X-WA-API-Revision` and `X-WA-Live-Commerce=false`. The preflight dashboard showed `COMMERCE_LAUNCH_READY=false`, `PREVIEW_CHECKOUT_ENABLED=true` and Auto-Deploy Off. No configuration edits or database resets were made. Checkout configuration returned HTTP 200 and anonymous order access returned 401. The admin login screen prevented verification of existing synthetic records from this session. That signed-in check remains open. [Render deployment](https://dashboard.render.com/web/srv-dc5bjavf3r2c73e9492g/deploys/dep-dca0qsojo6nc739rh8hg)

<details>
<summary>Historical evidence through Prompt 17</summary>

The preview can be used for supervised synthetic acceptance testing. Public launch is blocked. Passing checkout tests alone does not establish operational readiness.

| Classification | Open item | Evidence required to close |
| --- | --- | --- |
| Critical launch blocker | Durable product media, backup and recovery | Upload, replace, restore and verify images in the intended storage environment. Restore an isolated database backup and reconcile stock and order documents. |
| Critical launch blocker | Live operating environment | Establish separate production data and configuration. Preview deliberately accepts synthetic checkout only. Validate deployment and rollback before domain migration. |
| Bug requiring resolution | Gallery fallback and form interactions lack full hosted regression | Repeat synthetic colour/variant tests and keyboard walkthrough after deployment. Record browser and version. |
| External configuration required | Official email, payment provider and any automated courier service | Test account recovery, delivery, gateway reconciliation and applicable webhook retries in isolated environments. |
| Owner decision required | Policies, exchange shipping charges, credit and loyalty rules, staff authority and domain cutover | Record approved values, legal copy and named reviewers. Keep financial features disabled pending approval. |
| Final product assets required | Approved merchandise photos, descriptions and measurements | Match each image to its colour and SKU, review each published listing. |
| Physical-device verification required | iOS Safari and Android touch workflows | Test keyboard, photo upload, zoom, payment proof and interrupted checkout on physical devices. |
| Optional post-launch enhancement | Campaign segmentation and automated supplier workflows | Reassess once manual operating procedures are accepted. |

The implementation tracker lists partial modules and outstanding engineering work. Those items still require implementation or verification.

The local PostgreSQL restore rehearsal passed on 29 November. The outstanding recovery gate is verification of the hosting provider’s actual backup, retention and restore process for the intended production environment.

The catalogue adapter and storage runbook are in place. Production media sign-off still requires a private bucket, a hosted synthetic upload-to-checkout walkthrough and an isolated provider restore reconciled against the order and original-image checksums.

The owner deferred R2 activation and new infrastructure spending to the official launch. Preview acceptance uses existing PostgreSQL catalogue storage and simulated checkout. A fresh synthetic product was published with a Burgundy M-specific original, zoomed, checked out as WAT-20261129-307434CC68 and returned to draft. The hosted replacement and 160 px and 640 px WebP outputs were verified. Hosted deletion and the isolated Neon restore remain open. Production storage, usage alerts and recovery still require separate launch verification.

The Control Room milestone adds owner-managed staff access, date-range finance CSV and mobile record cards. Manufacturing costs are captured on new orders and historical missing costs remain visible. Configurable delivery rates, discount redemption, broader content editing, official email and payment integration, final policies and full hosted acceptance remain open.

Control Room release `57954d4` is live on preview. Hosted owner staff listing, finance totals and the CSV download completed. Chromium fixture tests covered 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px for storefront, WA Circle sign-in, admin record layouts and checkout recovery. Gallery checks passed at 320, 768 and 1440 px. Eight PostgreSQL integration tests, TypeScript, the build and GitHub Actions passed. The browser checks used emulation. Physical-device testing and a full signed-in WA Circle matrix remain open.

### Product editor and editorial controls · 29 November
Eight isolated PostgreSQL integration tests passed, including multi-field editing, gallery reassignment, rollback, stale writes, private drafts and published content. Chromium fixture tests exercised the expanded product editor at the nine requested widths. Device hardware and hosted editing still require separate verification.

### Commercial rules and signed-in layout acceptance
Isolated PostgreSQL integration tests cover synthetic draft and enabled rates, product eligibility, thresholds, percentage and fixed discounts, contention for a final redemption, lost-confirmation replay, invoice totals and missing cost handling. Chromium fixture checks passed for eight WA Circle tabs and Control Room workspaces at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels in light and dark mode. Checkout recovery passed all nine widths. Axe smoke checks passed for both storefront and admin sign-in themes. These are emulated viewports. Commercial acceptance requires an owner-approved rule before any hosted activation. Physical-device signoff, final collection assets and approved legal text remain open.

### Owner acceptance checkpoint · 30 November

Hosted release ec4a0f9 completed simulated checkout WAT-20261129-C8EA491789. The follow-up verified checkout through registration and account self-service against an isolated database and fixed reduced-motion product selection. Keep commercial rules disabled pending owner approval. Physical-device acceptance, provider recovery and a hosted signed-in pass for the latest release remain outstanding.

Render reported release `31853ff` live. Cloudflare Pages served the new province selector. The hosted checkout accepted Punjab and confirmed order `WAT-20261130-FF06CC4B67` for one Signature Polo Shirt, Burgundy M, with free delivery, PKR 6,500 total and simulated COD marked not collected. Hosted customer registration was outside this smoke test.

### Cross-browser candidate

Firefox and WebKit passed database-backed sign-in, invoice, address, wishlist, support and sign-out checks. Handheld Control Room sign-out and the WebKit product creation layout were corrected. Physical-device, hosted customer-to-staff reconciliation and provider recovery remain distinct acceptance gates. The device checklist is in owner-acceptance-checklist.md.

### Hosted WA Circle acceptance · 3 December 2026

The first attempt on bc04e76 stopped at HTTP 502 on the read-only checkout configuration request, before creating an order. On 3 December the production-hosted preview returned previewOrdersEnabled=true. The targeted retry confirmed synthetic order **WAT-20261203-ADA4D99613**. Chromium with a 390 px touch viewport verified registration from confirmation, order history, access to the invoice, profile and address editing, wishlist save and removal, a Client Services ticket, the updates screen, the disabled wallet and the empty returns eligibility state. A simulated sign-out interruption kept the session open. Successful sign-out then denied access to the invoice.

The hosted Control Room matched the same order to one Burgundy M Signature Polo Shirt (WA-PREVIEW-POLO-2-M), PKR 6,500 with zero delivery charge and discount. A staff user advanced it through processing, shipped and delivered. The synthetic courier and tracking number persisted. Simulated COD remained pending through shipment and changed to paid on delivery. The Client Services inbox displayed the corresponding QA customer's ticket and persisted the staff reply. No physical shipment or payment collection took place.

Next verify customer-side tracking, the reply and return eligibility after delivery, then hosted return/exchange submission, inspection and settlement, variant stock reconciliation and hosted photo deletion. Physical iPhone/Windows testing and provider-level recovery remain separate checks.

[Hosted browser run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/46399700002) · [Passing backend build, tests and recovery rehearsal](https://github.com/myasimsk/waqaralanabi.com/actions/runs/46399700019) · [Owner device checklist](owner-acceptance-checklist.md)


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

### Manual monetary refunds in WA Circle

WA Circle collects the bank, holder and confirmed account number or Pakistani IBAN once an owner has authorised an inspected COD or bank-transfer monetary refund with a positive cash component. The customer can replace or withdraw the details. Credit claims, fully credit-funded refunds and future original-card refunds skip collection. The existing 7–10 day processing message remains in the customer flow.

WA Control Room follows the existing refund authority role (owner). It shows the account ending by default. Revealing a destination records the owner and the claim. Recording a simulated payment requires the reviewed revision to still be current. Settlement removes the encrypted instructions in the same transaction. Customer withdrawal removes them immediately. Unused instructions expire 30 days after the last submission and are purged by the running preview service. Provider backups follow their own retention schedule.

Hosted acceptance remains open. Verify that Render has provisioned the stable, server-only REFUND_BANK_ENCRYPTION_SECRET declared in the preview Blueprint. Missing configuration blocks submission and reveal. Preserve the key through deploys and database recovery. Before any key replacement, settle or remove outstanding instructions, or migrate them securely. Use synthetic details for a signed-in owner/customer walkthrough. Physical iPhone and bank transfers remain outside automated verification.

Isolated PostgreSQL and Chrome acceptance passed at implementation commit `d80c226`. [Verification run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47188636596)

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


### Prompt 16 optimisation follow-up

[Backend checks 47402015272](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47402015272) passed all four jobs at `a5ee821`. The log confirms one overlapping storefront/Circle checkout-configuration request per theme. The two-theme targeted axe audit surfaced a light-mode newsletter placeholder contrast violation. The follow-up fixes field contrast and focus, gates CI on confirmed axe findings, and adds native checkout validation and payment alert assertions. See [the QA report](qa-report.md#prompt-16-targeted-accessibility-and-request-regression) for the hosted timing sample and audit scope. The first-request timing gap also occurred on static HTML, so provider cold-start attribution remains open.

Final acceptance retains exact hosted deployment revisions, signed-in hosted rendering, manual contrast over real assets, screen-reader announcements, physical iOS/Android interactions and provider-specific cold/warm and product-media cache measurements. Field Core Web Vitals remain unmeasured.

All four jobs in [Backend checks 47402907807](https://github.com/myasimsk/waqaralanabi.com/actions/runs/47402907807) passed on `7c1b8f1`. This closes the Prompt 16 fixture-based checks. Hosted acceptance was skipped and the final acceptance items above remain open.

### Prompt 17 security and financial integrity

The [QA report](qa-report.md#prompt-17-security-and-financial-integrity) records severity, fixes and evidence. High findings addressed in source include vulnerable image dependencies and the live-commerce startup guard. Medium changes protect refund consent and minimise sensitive log data. The optional promotional reward estimate is a Low presentation fix.

| Priority | Outstanding production requirement |
| --- | --- |
| Critical | Owner approval for a separate production configuration, isolated data, recovery and rollback. The preview build actively rejects live commerce outside local tests. Verify durable PostgreSQL media, backup retention, restoration and secure recovery of the existing refund key. |
| High | Configure verified customer email and recovery, confirm owner authentication and staff access, and verify deployed HTTPS, cookies, headers, revisions and restricted database credentials. Validate provider-side throttling, log privacy and retention of receipts and return photographs. |
| High | Obtain explicit owner approval for any live payment or settlement path and reconcile it independently. Loyalty, credit, rewards and expiry require separate policy approval. Pakistan standard purchase delivery is free. |
| Medium | Confirm least-privilege staff reads, hosted inventory and Finance reconciliation, and authenticated behaviour on physical devices. The isolated support-role denial completes the backend reveal check. Hosted role verification remains open. |

The review used synthetic fixtures. Hosted records, financial settings and the refund key were untouched.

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

Cloudflare served the WA-006 inventory editor safeguard and WA-007 Finance export correction. Existing hosted records, permissions and financial rules were preserved. Confirm authenticated hosted admin journeys only with an authorised session. See the [Master QA matrix](master-qa.md#phase-c-inventory-and-workspace-follow-up) for remaining isolated acceptance and CI status.

WA-008 is verified in the [four-job application run](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48818759238). Cloudflare served the matching admin script. Phase C closure remains subject to the pending rows in Master QA, with the authenticated hosted check recorded as blocked.

Phase C remains open with 38 passed, zero unresolved failures, one blocked, five pending and two not applicable. [Run 48819533750](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48819533750) passed all four jobs on `c3737de`. The five pending rows and the blocked hosted administrator check are listed in Master QA. Detailed Finance reconciliation remains scoped to Phase D.

### Phase C closure

Phase C closed for accessible checks with 43 passed, zero unresolved failures, one blocked, zero pending and two not applicable. Hosted authenticated Control Room acceptance still requires an authorised admin session. Newsletter campaign delivery and unsubscribe management depend on provider setup. WA-009 was confirmed in the Cloudflare stylesheet. See the [Master QA closure](master-qa.md#phase-c-closure).

### Phase D initial evidence

Direct Render and Cloudflare-proxied readiness returned 200 with a connected database, revision `475fb1e` and live commerce disabled. The first proxied request timed out and the retry passed. Phase D verified delivered packing slip tracking, private cache policy and the Finance date boundary using isolated PostgreSQL. Hosted order-level inventory and settlement reconciliation still require an authorised administrator session and read-only ledger evidence.

### Phase D closure and Phase E entry

Phase D is closed for accessible checks. D08 remains blocked pending an authorised hosted administrator and read-only ledger evidence. Comparing the preview branch with deployed Render revision `475fb1e` confirms that the focused packing-slip and Finance additions are regression tests only. There is no runtime backend fix to deploy. Any future Render deployment requires separate approval.

Phase E retains owner-device acceptance, physical gestures and safe-area geometry, screen-reader announcements, actual uploaded-media caching and provider-specific performance as open launch checks. Automated viewport results are recorded in Master QA.

### Phase E accessible closure

All four jobs in [run 48831324157](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48831324157) passed. WA-010 is present in the verified Cloudflare stylesheet. Automated Phase E is closed for accessible checks with six passed, zero failed, two blocked and zero pending. Physical devices, native assistive technology and provider-specific measurements remain open. Render stays on revision `475fb1e`. Phase D and E introduced no runtime backend changes.

### Master QA final gate · 11 December 2026

**Preview ready for supervised owner acceptance. Production launch remains blocked.** The [owner handover](master-qa-handover.md) lists seven outstanding acceptance exceptions and the iPhone and computer walkthrough. Cloudflare reported `2df5d0e` and Render `475fb1e`. Changes to the backend since that revision are regression tests. Simulated checkout remains enabled and live commerce disabled. A future runtime deployment requires separate approval.

The [production checklist](#production-checklist) remains the launch decision. Owner sign-off, physical and authenticated hosted checks, historical ledger evidence, approved content, official email, payment and courier arrangements, protected production infrastructure and recovery, and controlled domain and commerce activation are outstanding.

### Phase 3.7 / Phase 4 boundary

Preview reminder rules never send external messages or automatically settle money. Free Render uptime is not a production scheduler guarantee. Keep financial reminders off until deliberately enabled; the independent replacement-reservation policy is not changed by the reminder rules. Only synthetic receipt/invoice documents and synthetic bank references may be stored during preview. Tax export is recorded order tax, not a filing. Before public launch, explicitly approve policy, audited receipt/match correction and retention, provider sandbox contracts, consent and unsubscribe enforcement, secrets and durable recovery, production scheduling/monitoring, external message delivery and physical owner acceptance. Do not connect the official domain or enable commercial flows during Phase 4.

### Phase 4 preview verification — 19 December 2026

Runtime checkpoint [9e4477c](https://github.com/myasimsk/waqaralanabi.com/commit/9e4477c4747e0f2f7eceb4c7c1fb453ce7366fdb). Render and Pages matched this runtime at readiness verification, PostgreSQL connected, commercial launch false, checkout simulated. Both HTML entry points and six assets matched byte for byte; nine protected paths denied anonymous requests with no-store. The isolated public-baseline PostgreSQL suite passed 13/13, and the Operations journey passed in three browser engines at desktop, tablet and 320px phone widths in both themes (automated accessibility checks, no physical device claim). Hosted customer membership, order history, return history and notifications were checked with a pre-existing synthetic session. Hosted staff sign-in was unavailable; preserve that outstanding acceptance step and the production checklist above. See [the tracker](implementation-tracker.md#phase-4-verified-preview-runtime) for Actions details and exact follow-up checkpoints.

Final QA checkpoint [0eb7eef](https://github.com/myasimsk/waqaralanabi.com/commit/0eb7eef): [all four GitHub Actions jobs passed](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50386971996), including public-baseline PostgreSQL tests, synthetic restore rehearsal, Operations browser accessibility and Chromium/Firefox/WebKit regression. The subsequent read-only integrity check passed with the identical Render runtime and the Pages test/documentation update. Physical review, hosted staff acceptance, real provider sandboxes and production policy/security/backup checks remain separate launch gates.

## Phase 4.1 master audit gate

[Independent audit, evidence and API inventory](phase-4.1-master-audit.md) supersedes the earlier preview QA coverage, without altering commercial launch gates. [Owner physical-device and hosted authenticated acceptance checklist](owner-acceptance-checklist.md#phase-41-personal-acceptance-gates) remains open. The private draft catalogue supports staged media uploads; authentic images and Rack geometry/model mapping are not supplied yet. Production configuration, provider sandbox activation, actual migration/backup recovery, accounting/policy approval and safe data isolation still require approval. No shared preview data cleanup was executed; follow the documented read-only manifest and isolated restore rehearsal before any separately authorised cleanup. Do not infer launch readiness from preview verification.

**Phase 4.1 verified preview runtime:** [aef27d7](https://github.com/myasimsk/waqaralanabi.com/commit/aef27d787ce29d87b12b7c0c949ef49dac59d975), Render deploy `dep-dcj38fuq1p3s73f4ov70`; [Backend CI 4/4](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50460742489) and [Signature CI 3/3](https://github.com/myasimsk/waqaralanabi.com/actions/runs/50460742462). Local PostgreSQL 14/14, 114 workspace layouts, 108 Signature layouts, 192 real role/API permission decisions and independent two-customer isolation in three engines. Read-only hosted verifier: Pages/API runtime match, connected database, 8 pages/23 assets byte-identical, 23 anonymous 401/no-store checks, commerce disabled. Cloud Chrome verified both themes, Rack front/back, full-length trousers and fallback, and the Control Room gate. Hosted mutating workflow skipped; authenticated hosted staff, native physical devices and final authentic assets remain explicit acceptance items. See the [master audit](phase-4.1-master-audit.md#final-deployment-record). This documentation-only follow-up closes independent preview development at that boundary, not commercial launch readiness.
