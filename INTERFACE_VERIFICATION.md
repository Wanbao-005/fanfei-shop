# Frontend / buyer API verification

Date: 2026-11-30 (Asia/Shanghai).

Scope: the storefront API adapter through the local Node proxy at port 8086 to the Lilishop buyer API at port 8898. These checks cover API connectivity and response contracts.

## Results

18 live checks passed after fixing two integration mismatches. Nine isolated regression tests passed. JavaScript syntax and Git whitespace checks passed.

| Checks | Result |
| --- | --- |
| HTML includes adapter and local configuration enables API mode | Pass |
| Site settings | Pass |
| Category tree | Pass; 12 root entries |
| Product search | Pass; 3 records requested, total 194 |
| Sample product detail and gallery/SKU fields | Pass |
| Sample SKU detail | Pass |
| SKU lookup limited to one product | Pass; 3 matching SKUs |
| Product reviews | Pass; sample has zero reviews |
| Public coupons | Pass; zero entries returned |
| Region-name lookup contract | Pass; does not establish Sudan delivery coverage |
| Login slider challenge retrieval | Pass; solving/validation not exercised |
| Anonymous profile, addresses, cart, checkout, orders, favorites, member coupons | All seven reject access |

These checks call the actual adapter in a JavaScript test context. They do not constitute a browser visual/interaction test or an authenticated purchase test. Zero review/coupon entries are valid empty responses, not evidence that populated displays work.

## API contract compatibility

1. The backend search endpoint ignores `goodsId`. Product-page fallback now obtains SKUs from the dedicated `/buyer/goods/goods/sku` endpoint, so unrelated goods cannot supply fallback variants.
2. The profile endpoint returns HTTP 400 with business code 20003 when unauthenticated. Token refresh and session cleanup now recognize this response as well as HTTP 401. Other business failures remain errors.

## Reproduce

Start the existing buyer backend, then run the local frontend with `node scripts/serve-local.mjs`.

```sh
node scripts/verify-live.mjs
node --test scripts/integration.test.mjs
node --check assets/js/app.js
node --check assets/js/backend-api.js
git diff --check
```

The live script writes a timestamped report under ignored `runtime/live-verification.json`. It exits nonzero when a check fails. It does not send SMS, bypass login verification, create accounts/orders or change database schemas. Catalog reads can still update ordinary backend access metrics.

## Outstanding acceptance

- Valid account login, slider validation and real SMS delivery.
- Authenticated profile/address/favorites/coupon/cart operations and checkout-to-order flow.
- Actual payment and payment callbacks, refunds, shipment provider integration.
- Sudan region hierarchy, freight rules and end-to-end SDG currency consistency.
- Browser interactions, English/Arabic content, RTL and mobile rendering.
- MQTT broker connectivity; startup currently reports a failed broker connection.
- Public backend hosting, HTTPS/CORS and operational restart/monitoring configuration.

This is an integration milestone suitable for source review and continued development, not a declaration that the entire marketplace is ready for production. GitHub Pages remains demo mode while `apiBaseUrl` is empty; local preview injects its own API origin without modifying that setting on disk.
