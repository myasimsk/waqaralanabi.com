# Launch readiness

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

Resume with a single hosted synthetic customer order. Match its invoice, support ticket and reservation in the signed-in Control Room, then record the order number and the actions verified. Hosted staff sign-in and physical iPhone/Windows acceptance remain pending.
