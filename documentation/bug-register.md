# Bug and resolution register

| Severity | Symptom and cause | Resolution | Regression evidence |
| --- | --- | --- | --- |
| High | An alternate preview hostname could confirm a browser-local order during an API outage. The hostname selected the persistence path. | All hosts require a successful API response. A failed request preserves the bag. | Chromium on an alternate origin and Firefox on the normal fixture origin, nine widths each. |
| High | A catalogue price change after the customer reviewed the bag could charge a different subtotal. | Checkout compares the reviewed subtotal with the locked database calculation before creating the order. A conflict prompts a bag review. | PostgreSQL HTTP checkout test rejects a stale quote. |
| Medium | Unscoped gallery fallback could show another variant's photo or an unrelated editorial photograph. | The selected variant takes precedence over colour and shared photos. Published products with no matching image show an empty gallery. | Source corrected. Hosted multi-variant visual retest outstanding. |
| Medium | The support footer opened an unconfigured email destination and exchange copy omitted inspection. | Footer opens WA Client Services. Exchange instructions describe inspection before dispatch. | Hosted authenticated customer walkthrough pending. |

The evidence and original order identifiers for earlier checkout, accessibility and registration fixes are in qa-report.md.

| Severity | Symptom and cause | Resolution | Regression evidence |
| --- | --- | --- | --- |
| High | Fractional PKR prices displayed as rounded rupees while checkout used the exact minor-unit price. | Display up to two decimal places consistently across the storefront and checkout. | Nine Chromium widths, including a lost-response retry and a simulated wallet payment. |
| Medium | Bag controls allowed quantities above the API limit. | Limit new bag entries to ten units per variant and twenty distinct options. Older oversized bags receive an actionable message. | Chromium verified the quantity limit and decreasing the count at 390 px. |

A catalogue refresh could replace a saved product with a different product bearing the same name. Checkout now preserves published product IDs. Legacy numeric items migrate only when the name identifies exactly one published product. Two regression cases cover duplicates, removal and legacy migration.

Inventory's numeric inputs used locale formatting, which could blank counts of 1,000 or more. Inputs now use raw integers. Bulk stock editing verifies expected counts and reservations inside one transaction.

- The store’s exchange FAQ promised a doorstep swap while approved replacements require receipt and inspection. The FAQ now follows the active workflow.
- Staff outside the owner and manager roles no longer receive catalogue cost figures through the inventory response.
- Small Control Room screens now present key tables as labelled cards so stock controls and record actions can be reached vertically.

The add-variant API accepted price and manufacturing cost but discarded both. The insert now persists the supplied values. Bulk editing checks the inventory row revision and prevents renaming reserved colours and sizes.

Fixed dark admin sign-in contrast and keyboard access to the dashboard behind the login form. Added a dark sign-in accessibility check. Checkout now stores eligible line-level promotion allocations so partial returns exclude the discount on the actual selected item. Unknown historical manufacturing costs suppress the gross profit figure.

| Severity | Issue | Fix and verification |
| --- | --- | --- |
| High | Reduced motion disabled the animation responsible for centring the product selector. Add to Bag became unreachable on mobile. | Centred the open state independently of animation. Chromium exercised selection through checkout at 390, 768 and 1440 px. |
| High | An unrecognised province could silently receive the free fallback when a regional rate was enabled. | The editor and checkout offer the seven supported regions. The server rejects missing or unknown regions when a zone is enabled. PostgreSQL regression passed. |

| Severity | Customer or staff impact | Fix and regression |
| --- | --- | --- |
| High | Empty JSON requests can be rejected before wishlist, notification or sign-out handlers run. Both portals could report a successful sign-out after a failed request. | Send JSON headers only with a body. Retain the authenticated screen if sign-out fails. The browser walkthrough saves and removes a piece, ends the session and checks that the invoice then requires sign-in. |
| High | The only Control Room sign-out button disappeared below 720 px. | Restored sign-out in the mobile header and exercised it at 320 px. |
| Medium | At 320 px WebKit expanded the product creation form beyond the screen. | Constrained the grid track and file input. Rechecked inventory and the variant editor in light and dark. |

| Issue | Severity | Reproduction and cause | Resolution | Evidence |
| --- | --- | --- | --- | --- |
| WA-006 | Medium | Change an existing product or variant and switch workspace, close the editor or sign out. The editor lacked a change check at those boundaries. | Confirm before discarding unsaved changes. Cancelled navigation preserves values and restores the mobile Workspace selection. | Isolated Control Room browser scenario. See the [Phase C matrix](master-qa.md#phase-c-workspace-and-product-checkpoint) for run status. |
| WA-007 | Medium | Request a Finance export after a session expires. The download link can save an error body as a file. | Check the HTTP result and CSV content type before saving. Show a notice when the report fails. | Finance CSV browser scenario. See the [Phase C matrix](master-qa.md#phase-c-workspace-and-product-checkpoint) for run status. |
| WA-008 | Medium | Decline the product editor's discard confirmation after clicking Cancel. A separate click handler still closed the photo panel. | Close the photo panel only when the product editor is actually discarded. | Control Room regression passed in run 48818759238. Cloudflare served the matching script. |
| WA-009 | Medium | Open Storefront copy at 390 px with a published product photo available. Firefox and WebKit let the populated editor overflow horizontally. | Allow storefront copy fields to shrink to the editor width. | Reproduced in Actions run 48821495486. All four jobs passed in run 48823158545. Cloudflare served the corrected stylesheet. |
| WA-010 | Medium | At a short landscape viewport such as 844 × 390, the sticky Control Room sidebar extended below the viewport. Staff navigation could not be reached by scrolling. | Allow the workspace menu to scroll inside the sticky sidebar above 720 px. | Reproduced in Chromium, Firefox and Linux WebKit in run 48830896966. All four jobs passed in run 48831324157. Cloudflare served the matching stylesheet. |
