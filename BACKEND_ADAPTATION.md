# Fanfei frontend and Lilishop buyer API

The English/Arabic storefront connects to the Lilishop **buyer API** through `assets/js/backend-api.js`. Backend modules are in `backend/`; full-stack setup is described in `DEPLOYMENT.md`.

## Enable the connection

### Local integration

Run `start-local.cmd` from this directory, or run `node scripts/serve-local.mjs` with Node.js 20 or later. Open `http://127.0.0.1:8086/`. The local server serves this frontend and forwards `/buyer/` requests to `http://127.0.0.1:8898`, the buyer port in the existing marketplace startup script. The buyer API must already be running.

For this local server only, the served configuration enables backend mode through the same origin. The on-disk production configuration is unchanged. A stopped backend returns an explicit 502 error; the server does not switch to demo data. It binds to loopback only and must not be used for production hosting.

Optional environment variables: `FANFEI_BUYER_API` changes the upstream origin; `FANFEI_FRONTEND_PORT` changes the local frontend port. The launcher does not start Docker, Java, or import database data.

### Public hosting

Set `apiBaseUrl` in `assets/js/config.js` to the HTTPS origin where the buyer API is reachable, with no trailing slash. For example, use the actual API host supplied by the deployment team; do not copy a sample hostname or use `localhost` on a public GitHub Pages site. An empty value keeps the original demo mode, which uses local sample data and browser storage.

The buyer API host must:

- Be publicly reachable from the deployed website over HTTPS.
- Allow the storefront's exact origin through CORS, including `GET`, `POST`, `PUT`, and `DELETE` and the `Accept`, `Content-Type`, `uuid`, `accessToken`, and `clientType` headers.
- Serve the buyer API only; do not point this public page at the admin or seller API.
- Be configured with Sudan's region records, delivery methods and freight rules. Checkout only offers the methods and prices returned by the backend.
- Use the same currency unit as the frontend. The storefront currently formats backend amounts as SDG; prices must therefore be stored/returned in SDG before real orders are accepted.

## Connected buyer flows

- Category tree, product search, product and SKU details, product reviews, backend prices and stock.
- Password login, SMS login, registration, backend slider verification, SMS code delivery, profile display/name update, password update, and logout.
- Favorite products, saved addresses, account orders, order cancellation, receipt confirmation, and reorder.
- Cart add/remove/quantity/selection/clear, server-calculated checkout, address and delivery-method selection, eligible-coupon selection, coupon claiming, and creation of an **unpaid** backend order.
- Shipment package details and carrier tracking events on an order page when the order is shipped and the backend logistics gateway returns package data.

## Not connected or requiring configuration

- **Payment:** the available buyer flow creates an unpaid order. There is no verified payment-provider checkout/callback integrated here, so the page must not claim that a card, wallet, or transfer has been charged.
- **Group buying and seckill:** the backend has campaign read endpoints, but this frontend does not create or join group-buy orders or submit a seckill-specific purchase. These controls remain unavailable rather than simulating success.
- **Sudan address data and freight:** Lilishop region IDs and shipping rules must be configured for Sudan. Chinese/default region data cannot be used as Sudan delivery destinations.
- **SMS delivery:** the server's SMS vendor, credentials, sender ID, rate limits, and legal requirements must be configured by the backend operator. The browser only invokes the buyer verification endpoints.
- **Translation:** interface labels are English/Arabic, but backend product names, category names, and descriptions are rendered as returned. They need translated backend content or an approved translation source before multilingual production use.
- **Public connectivity:** local catalog connectivity is verified below. The public API origin, CORS policy, HTTPS certificate, SMS vendor, logistics gateway, and deployment environment still need integration checks.

## Verification

The adapter shares one token-refresh request across simultaneous expired requests. Logout and cross-tab account changes invalidate in-flight authenticated responses, and the frontend clears cached addresses, orders, coupons, cart and checkout state. Demo-mode cart/wishlist storage events are ignored in backend mode.

Nine isolated tests pass, including concurrent token expiry, logout during refresh, switching accounts in another browser tab, HTTP 400/business code 20003 session expiry, and product-specific SKU lookup. JavaScript syntax and Git whitespace checks also pass.

The `/buyer/goods/goods/search` endpoint ignores `goodsId`. Product-page fallback uses `/buyer/goods/goods/sku?goodsId=...` instead. The adapter also handles the profile endpoint's not-logged-in business response. See `INTERFACE_VERIFICATION.md` for the 18 read-only checks and their scope.

Read-only integration checks cover frontend delivery, buyer health, site settings, categories and product search. Logs and generated reports are stored in the ignored `runtime/` directory. The frontend proxy requires a running buyer API.

The buyer startup log still reports an MQTT connection failure at the configured local broker. Catalog requests succeeded despite this error; MQTT-dependent functionality remains unverified.

Run `node --test scripts/integration.test.mjs` for isolated local integration checks. These use a temporary mock HTTP server to verify local configuration, buyer request forwarding, file access restrictions, backend unavailability, invalid responses, and token refresh. They do not submit real orders or contact the real database. Authenticated login-to-checkout and shipment end-to-end checks are still outstanding; successful catalog reads do not establish that these flows work.

## Production configuration

1. Obtain the final public HTTPS **buyer-api** origin from the deployment owner and set it in `assets/js/config.js`.
2. Confirm CORS allows only the storefront domains, then verify catalog, login/SMS, address, cart, checkout, order, and shipment calls in a staging environment.
3. Seed Sudan's region hierarchy and freight/shipping rules; confirm the currency is SDG end to end.
4. Configure a real payment provider and its server-side callback before enabling paid orders. Until then, keep the unpaid-order wording.
5. Replace placeholder contacts/payment details in `config.js` and translate the backend catalog before public launch.
