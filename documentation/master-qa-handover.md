# Waqar Al Anabi · Master QA owner handover

11 December 2026 · **Preview ready for supervised owner acceptance. Production launch remains blocked.**

## Final result

| Phase | Passed | Failed | Blocked | Pending | Not applicable |
| --- | ---: | ---: | ---: | ---: | ---: |
| A · Storefront and checkout | 35 | 0 | 2 | 0 | 0 |
| B · WA Circle | 11 | 0 | 1 | 0 | 0 |
| C · Control Room | 43 | 0 | 1 | 0 | 2 |
| D · Fulfilment and integrity | 7 | 0 | 1 | 0 | 0 |
| E · Device and accessibility | 6 | 0 | 2 | 0 | 0 |
| F · Verification and handover | 7 | 0 | 0 | 0 | 0 |
| **Total** | **109** | **0** | **7** | **0** | **2** |

The [Master QA matrix](master-qa.md) counts detailed acceptance checks once. The [fixed-bug register](bug-register.md#master-qa-fixed-issues) lists WA-001 through WA-010 with individual regression links and hosted status. Zero unresolved failures applies to the checks completed during Master QA.

## Verified preview

| Surface | Revision and evidence |
| --- | --- |
| Cloudflare Pages | `2df5d0ebc7352f2806feec79c206c8c264e8a58c`. Store and Control Room HTML and all 12 sampled script, stylesheet and icon URLs matched. Both HTML pages served noindex. |
| Render | `475fb1efa79b57327f8d57ff539e8fcbd43d17aa`. Readiness returned 200, database connected, live commerce false and preview checkout enabled. Anonymous protected reads returned 401. No deployment was needed. |
| GitHub main | `ca669b69fd65fa1463122b2a320f314cc2ae7321`, the previously recorded baseline. |

[Final application CI](https://github.com/myasimsk/waqaralanabi.com/actions/runs/48831324157) passed all four jobs on `8336112`. Chromium, Firefox and Linux WebKit passed 72 layout fixtures across both themes, nine widths from 320 to 1920 px and three landscape sizes. Isolated PostgreSQL exercised checkout, fulfilment, privacy, settlement and reconciliation. Hosted evidence covers public responses and assets, plus earlier authorised synthetic order and invoice access. Physical-device review is separate.

## Remaining acceptance checks

| ID | Required evidence |
| --- | --- |
| A33 | Open the live preview hamburger on a phone in both themes and confirm readable links, tap targets and close-on-selection. |
| A34 | Use two authorised synthetic customer accounts to verify same-tab checkout and order isolation. |
| B15 | Configure the official sender before verifying real verification and password reset emails. |
| C15 | Use an authorised owner and restricted staff session to read existing hosted orders, inventory, customers, staff permissions and Finance. |
| D08 | Obtain authorised, read-only ledger evidence to reconcile historical stock, collections and settlements. Period totals alone cannot establish movement counts or uniqueness. |
| E07 | Complete physical iPhone, Android, tablet, Windows and macOS checks, including native Safari, safe areas, gestures and screen readers. |
| E08 | Obtain provider telemetry and approved product imagery to check hosted media transfers, revalidation, cold starts and field performance. |

Newsletter campaign delivery and unsubscribe management are deferred until a provider is configured.

## Personal walkthrough

Open the [store](https://waqar-al-anabi-preview.pages.dev/) and [Control Room](https://waqar-al-anabi-preview.pages.dev/admin). Use authorised synthetic accounts and existing records. If an editing check is needed, use a disposable unpublished draft.

| Device | Where and what to check | Expected |
| --- | --- | --- |
| iPhone Safari | Select Pakistan. Open the hamburger in light and dark modes, select a link, then rotate. Open a product gallery and use VoiceOver and Reduce Motion. | All menu links are readable and reachable. The menu closes on selection. Layout stays usable and VoiceOver identifies controls. Swipe and zoom respond predictably when photos are available. |
| iPhone Safari | Control Room → Workspace → Inventory. Open a draft, edit a field, select Cancel and decline discard. Check a variant and its assigned photo. | Editor and photo panel stay open. The unsaved value remains. |
| Computer | Store → Bag → Checkout. Check the total and press submit with required fields blank. Stop before placing an order. | Free standard Pakistan delivery, simulation copy, visible focus and an actionable validation error. |
| Computer | WA Circle → Orders. Review an existing synthetic invoice, then sign out and switch to a second test account in the same tab. | Each account sees its own history. The earlier contact, address and receipt are cleared from checkout. |
| Computer | Control Room → Orders, Returns, Finance and Staff. Compare an existing order to its packing slip, tracking, settlement and date-filtered CSV. Review the same items with authorised restricted staff. | Saved tracking agrees and the report opens as CSV. Restricted staff cannot access owner-only actions or reveal bank details. |

Record Pass, Fail or Blocked with the device, browser, date and first unexpected result. Keep credentials and bank details out of screenshots. The [full owner checklist](owner-acceptance-checklist.md) and [operating guide](owner-operating-guide.md) cover day-to-day workflows.

## Before production

The [production checklist](launch-readiness.md#production-checklist) controls launch readiness. Outstanding requirements include owner sign-off, approved catalogue and policy content, official email and account recovery, payment-provider sandbox and reconciliation, courier arrangements, isolated production configuration and data, durable media, backup restoration and secure refund-key recovery, and an approved activation and rollback plan. Domain connection and live commerce require separate approval.

[QA report](qa-report.md) · [Master QA matrix](master-qa.md) · [Issue register](bug-register.md#master-qa-fixed-issues) · [Launch tracker](launch-readiness.md)
