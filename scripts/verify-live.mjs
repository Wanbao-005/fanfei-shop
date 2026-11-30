// Read-only checks against the storefront's local proxy and existing buyer API.
// Does not send SMS, bypass verification, or modify orders or account data.
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';

const origin = process.env.FANFEI_VERIFY_ORIGIN || 'http://127.0.0.1:8086';
const window = new EventTarget();
window.FF_CONFIG = { apiBaseUrl: origin };
const storage = new Map();
const context = { window, Event, URLSearchParams, AbortController, TypeError, setTimeout, clearTimeout,
  localStorage: { getItem: (k) => storage.get(k) || null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) }, fetch };
vm.runInNewContext(await readFile(new URL('../assets/js/backend-api.js', import.meta.url), 'utf8'), context);
const api = window.FF_BACKEND;
const results = [];
async function check(name, fn) {
  try { const detail = await fn(); results.push({ name, status: 'PASS', detail }); }
  catch (error) { results.push({ name, status: 'FAIL', detail: error.message }); }
  console.log(JSON.stringify(results.at(-1)));
}
await check('Frontend HTML and adapter script', async () => {
  const response = await fetch(origin);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /assets\/js\/backend-api.js/);
  const config = await fetch(origin + '/assets/js/config.js').then((r) => r.text());
  assert.match(config, /FF_CONFIG.apiBaseUrl = window.location.origin/);
  return 'Local backend mode enabled';
});
await check('Site settings', async () => { assert.ok(await api.request('/buyer/common/site', { auth: false })); });
await check('Category tree', async () => {
  const categories = await api.catalog.categories();
  assert.ok(Array.isArray(categories) && categories.length > 0);
  return { count: categories.length };
});
let sample;
await check('Product search', async () => {
  const page = await api.catalog.search({ pageNumber: 1, pageSize: 3 });
  assert.ok(page.records?.length > 0);
  sample = page.records.find((p) => p.goodsId && (p.id || p.skuId));
  assert.ok(sample, 'No usable goods/SKU identifier');
  assert.ok(Number.isFinite(Number(sample.price)), 'Invalid price');
  return { count: page.records.length, total: page.total };
});
if (sample) {
  await check('Product detail', async () => {
    const product = await api.catalog.product(sample.goodsId);
    assert.ok(product && (product.id || product.goodsId));
    return { hasSkuList: Array.isArray(product.skuList), hasGallery: Array.isArray(product.goodsGalleryList) };
  });
  await check('SKU detail', async () => { assert.ok(await api.catalog.sku(sample.goodsId, sample.id || sample.skuId)); });
  await check('Product-specific SKU lookup', async () => {
    const rows = await api.catalog.skus(sample.goodsId);
    assert.ok(Array.isArray(rows) && rows.length > 0);
    assert.ok(rows.every((p) => String(p.goodsId) === String(sample.goodsId)));
    return { count: rows.length };
  });
  await check('Product reviews', async () => { const page = await api.member.reviews(sample.goodsId, { pageNumber: 1, pageSize: 3 }); assert.ok(Array.isArray(page.records)); return { total: page.total }; });
}
await check('Public coupons', async () => { const page = await api.promotions.coupons({ pageNumber: 1, pageSize: 3 }); assert.ok(Array.isArray(page.records)); return { total: page.total }; });
await check('Region lookup contract', async () => { await api.regions.byName('Khartoum'); return 'Request accepted; Sudan region coverage needs separate validation'; });
await check('Login slider challenge', async () => { const challenge = await api.verification.slider('LOGIN'); assert.ok(challenge); return { fields: Object.keys(challenge) }; });
for (const [name, path] of [
  ['Profile', '/buyer/passport/member'], ['Addresses', '/buyer/member/address'],
  ['Cart', '/buyer/trade/carts/all'], ['Checkout', '/buyer/trade/carts/checked?way=CART'],
  ['Orders', '/buyer/order/order?pageNumber=1&pageSize=1'],
  ['Favorites', '/buyer/member/collection/GOODS'], ['Member coupons', '/buyer/promotion/coupon/getCoupons']
]) {
  await check(`${name} rejects anonymous access`, async () => {
    const response = await fetch(origin + path, { headers: { Accept: 'application/json', uuid: api.uuid() } });
    const body = await response.json();
    assert.ok([401, 403].includes(response.status) || (response.status === 400 && Number(body.code) === 20003 && body.success === false && body.result == null), `Unexpected anonymous response: ${response.status}`);
    return { http: response.status, code: body.code };
  });
}
const report = { checkedAt: new Date().toISOString(), origin, results,
  notVerified: ['Authenticated account/cart/checkout/order operations', 'SMS delivery', 'Payments', 'Shipment provider', 'Browser visual and interaction checks'] };
await mkdir(new URL('../runtime/', import.meta.url), { recursive: true });
await writeFile(new URL('../runtime/live-verification.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
if (results.some((r) => r.status === 'FAIL')) process.exitCode = 1;
