# Bug and resolution register

| Severity | Symptom and cause | Resolution | Regression evidence |
| --- | --- | --- | --- |
| High | An alternate preview hostname could confirm a browser-local order during an API outage. The hostname selected the persistence path. | All hosts require a successful API response. A failed request preserves the bag. | Chromium on an alternate origin and Firefox on the normal fixture origin, nine widths each. |
| High | A catalogue price change after the customer reviewed the bag could charge a different subtotal. | Checkout compares the reviewed subtotal with the locked database calculation before creating the order. A conflict prompts a bag review. | PostgreSQL HTTP checkout test rejects a stale quote. |
| Medium | Unscoped gallery fallback could show another variant's photo or an unrelated editorial photograph. | The selected variant takes precedence over colour and shared photos. Published products with no matching image show an empty gallery. | Source corrected. Hosted multi-variant visual retest outstanding. |
| Medium | The support footer opened an unconfigured email destination and exchange copy omitted inspection. | Footer opens WA Client Services. Exchange instructions describe inspection before dispatch. | Hosted authenticated customer walkthrough pending. |

The evidence and original order identifiers for earlier checkout, accessibility and registration fixes are in qa-report.md.
