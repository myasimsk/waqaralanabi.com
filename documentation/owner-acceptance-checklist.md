# Waqar Al Anabi · owner acceptance

Open the [store](https://waqar-al-anabi-preview.pages.dev/) in iPhone Safari and computer Chrome or Edge. Choose Pakistan. Open WA Circle from the account button. Open [Control Room](https://waqar-al-anabi-preview.pages.dev/admin) separately. On iPhone use **Workspace** to choose an admin page. Use existing synthetic accounts and orders. Test edits on a disposable unpublished draft only.

Mark each row **Pass**, **Fail** or **Blocked**. Record device, browser, date, order or SKU and the first unexpected result. Hide names, bank fields and credentials in screenshots. Missing accounts, photos or historical evidence count as Blocked. Repeat touch, keyboard and theme checks on the indicated device.

| Check | Page | Action | Expected result |
|---|---|---|---|
| ☐ Both | Store → country selector → Pakistan | Check upcoming stores. Search, filter, open a product, then open footer policies and Help. | Pakistan opens. Other markets say coming soon. Each link reaches the named content. Check WA artwork, PEOPLE NOT TRENDS, burgundy and cream. |
| ☐ Both | Store, Circle and Control Room | Switch light/dark. Rotate the phone and type into forms. On computer use Tab, Shift+Tab and Escape. | Text and buttons stay readable and reachable. Focus is visible. Escape closes the active overlay. |
| ☐ iPhone | Store → product → gallery | Change colour and size, swipe, pinch and double-tap. Close, add to bag and reopen. | Correct image, option, price and availability. Zoom resets and the bag preserves the selection. |
| ☐ Computer | Control Room → Inventory → Add a product | Clear Publish in public catalogue. Create a TEST draft with two colours and sizes. Upload different sample photos, assign by colour, reorder, set main, save. | Reopen Edit product. Each option retains its assigned image. Draft is absent from the public shop. |
| ☐ iPhone | Inventory → Edit product | Change a draft variant cost, remove its secondary photo and inspect before refreshing. Save a price and stock edit. Reopen on computer. | Removed assignment disappears immediately. Pending cost, main photo and other variants survive. Saved price and available stock match. |
| ☐ Both | Bag → Continue to checkout | Enter fictitious contact, province and address. Check COD and simulated bank transfer. Stop before Place order. | Correct item subtotal, discount and total. Standard Pakistan purchase shipping is free. Test banner visible. |
| ☐ Both | Checkout → Circle → Sign out | With test customer A, enter draft details and select a TEST receipt. Close checkout, sign out and sign in as B in the same tab. Reopen checkout and Orders. | A’s address, contact details, file and orders are absent. B sees only B’s records. |
| ☐ Both | Circle → Orders, profile, addresses, wishlist, membership and Updates | Open an existing order and invoice. Review profile, saved products, points and credit history. | Invoice matches options and total. Inactive benefits cannot be spent. After logout the invoice link requires authentication. |
| ☐ Both | Control Room → Orders → Details | Match an existing order to its packing slip, payment status and courier reference. Compare the replacement number in Circle → Orders. | Same replacement, courier and tracking in both views when recorded. A note alone does not create tracking. Flag missing history. |
| ☐ Both | Circle and Control Room → Returns & exchanges | Review a completed partial refund and exchange. On an eligible order select one unit and inspect the estimate without submitting. | Seven-day eligibility, front/back tagged photo fields, item credit and separate exchange delivery. Approved monetary refunds show 7–10 days. Failed inspection blocks settlement. |
| ☐ Computer | Control Room → Finance | Set matching Pakistan dates, download CSV and compare collected payments, expenses, refunds and exchange charges. | Totals agree with the displayed period. Unpaid COD is excluded from collections. Unknown costs are flagged. |
| ☐ Computer | Control Room → Staff access and Activity log | Review active roles as owner. In a separate staff profile open the same refund and try owner-only controls. | Staff cannot reveal bank details or change owner settings. Deactivated accounts cannot reopen protected pages. |
| ☐ Both | Circle → Client Services and Control Room → Client Services | Open the same existing test conversation and its update. | Messages belong to the correct customer and ticket. |
| ☐ iPhone | Settings → Accessibility → VoiceOver, then checkout | Navigate labels and submit an empty form. Check text over photographs and repeat gallery use with Reduce Motion. | VoiceOver identifies controls and errors. Focus reaches the invalid field. Text is legible and gestures work. |

If an order is genuinely needed for a missing check, use a unique @example.test address, fictional delivery details, a TEST receipt and simulated payment only. Submit once. Create the optional account from confirmation in the same tab. Compare the order number, invoice and stock before and after. Follow the [operating guide](owner-operating-guide.md) for simulated processing. Never book a real shipment or transfer funds.

**Owner decision** · Name and date ___ · Preview accepted / changes required ___ · Blocked rows ___

Public launch requires a separate decision against the [production checklist](launch-readiness.md).

## Phase 4.1 personal acceptance gates

Use preview only. Do not proceed to live commerce or upload the real catalogue until you accept the website.

| Status | Step | What to confirm |
| --- | --- | --- |
| ☐ | Actual iPhone Safari and Android Chrome / Samsung Internet, portrait and landscape; iPad/Android tablet | Country, mobile menu, native keyboard and safe areas, shop, product zoom, bag, checkout, Circle and Control Room. Verify both themes, minimum width, pinch, scrolling, toolbar changes. |
| ☐ | Actual macOS Safari and Windows Chrome/Edge/Firefox, keyboard and trackpad | Navigation, product gallery, search, filter persistence, overlays, keyboard focus, screen-reader names and desktop layout. |
| ☐ | Homepage Rack, original Rack, Signature Gallery / Volume, existing Orbit / Gallery / Private studies | Test slow and fast swipes, adjacent taps, long trousers, colour/size, front/back, 3D rotation and return, bag and details. Reduced Motion; verify unsupported fallback. Sample photos/models not final garment assets. |
| ☐ | Guest, two authorised synthetic customers, then sign out and switch | Simulated bank/COD, quote failure with stale stock, recovery, privacy, wishlist/addresses, membership, wallet disabled, order history/support, notifications and return/exchange. Do not use real personal or bank details. |
| ☐ | Owner and manager/support/fulfilment roles in hosted Control Room | Every workspace, staff restrictions, protected data, owner-only actions, revoked session, alerts, order/warehouse/returns, CRM, Finance, audit and task handling. Check against known synthetic records. |
| ☐ | Private TEST product draft | Eight or more scoped front/back test photos across four colours; first six initial, remaining via Edit (16 maximum). Check draft preview, publication only with test data approved for preview, archive, exact SKU/price/cost and correct stock. No real assets yet. |
| ☐ | Final asset and commercial approvals | Approve photography and 3D asset/anchor mapping, actual sizes and costs, policies, safe test cleanup and storage/recovery, provider sandboxes, then separate launch approval. |

Detailed [master audit coverage](phase-4.1-master-audit.md) includes the independently tested environments, API inventory, defects, evidence and nondestructive cleanup procedure.
