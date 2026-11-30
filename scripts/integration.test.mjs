import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { createFrontendServer } from './serve-local.mjs';

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
const close = (server) => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });

test('local frontend injects API origin and forwards buyer requests without exposing project files', async () => {
  const backend = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ success: true, result: { url: req.url, method: req.method, token: req.headers.accesstoken, body } }));
  });
  const backendUrl = await listen(backend);
  const frontend = createFrontendServer(backendUrl);
  const url = await listen(frontend);
  try {
    const config = await fetch(url + '/assets/js/config.js').then((r) => r.text());
    assert.match(config, /FF_CONFIG.apiBaseUrl = window.location.origin/);
    const diskConfig = await readFile(new URL('../assets/js/config.js', import.meta.url), 'utf8');
    assert.doesNotMatch(diskConfig, /apiBaseUrl = window.location.origin/);
    const result = await fetch(url + '/buyer/trade/carts?skuId=42&num=2', { method: 'POST', headers: { accessToken: 'test-token' }, body: 'example' }).then((r) => r.json());
    assert.deepEqual(result.result, { url: '/buyer/trade/carts?skuId=42&num=2', method: 'POST', token: 'test-token', body: 'example' });
    for (const file of ['/.git/config', '/README.md', '/manager/order', '/assets/%2e%2e%2fREADME.md']) {
      assert.notEqual((await fetch(url + file)).status, 200);
    }
    assert.equal((await fetch(url + '/buyer/goods/goods/search', { headers: { Origin: 'https://unrelated.example' } })).status, 403);
    await close(backend);
    const unavailable = await fetch(url + '/buyer/goods/goods/search');
    assert.equal(unavailable.status, 502);
    assert.equal((await unavailable.json()).success, false);
  } finally {
    await close(frontend);
    if (backend.listening) await close(backend);
  }
});

async function adapter(fetchImpl, initialSession) {
  const source = await readFile(new URL('../assets/js/backend-api.js', import.meta.url), 'utf8');
  const storage = new Map(initialSession ? [['ff_backend_session', JSON.stringify(initialSession)]] : []);
  const window = new EventTarget();
  window.FF_CONFIG = { apiBaseUrl: 'https://buyer.example' };
  const context = { window, Event,
    localStorage: { getItem: (key) => storage.get(key) || null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) },
    URLSearchParams, AbortController, TypeError, setTimeout, clearTimeout, fetch: fetchImpl };
  vm.runInNewContext(source, context);
  return { api: context.window.FF_BACKEND, storage, window };
}

test('adapter rejects HTML responses and backend business errors', async () => {
  const invalid = await adapter(async () => new Response('<html>proxy error</html>', { status: 200 }));
  await assert.rejects(invalid.api.catalog.search(), /invalid response/);
  const failed = await adapter(async () => Response.json({ success: false, message: 'Out of stock' }));
  await assert.rejects(failed.api.cart.add('42'), /Out of stock/);
});

test('adapter refreshes the actual buyer HTTP 400 not-logged-in response', async () => {
  let refreshed = false;
  const { api } = await adapter(async (url, options) => {
    if (url.includes('/refresh/')) {
      refreshed = true;
      return Response.json({ success: true, result: { accessToken: 'fresh', refreshToken: 'refresh' } });
    }
    if (options.headers.accessToken === 'fresh') return Response.json({ success: true, result: { id: 'member' } });
    return Response.json({ success: false, code: 20003, result: null, message: 'Not logged in' }, { status: 400 });
  }, { accessToken: 'expired', refreshToken: 'refresh' });
  assert.equal((await api.member.profile()).id, 'member');
  assert.equal(refreshed, true);
});

test('product SKU lookup uses the endpoint that supports a goods ID filter', async () => {
  const { api } = await adapter(async (url) => {
    const request = new URL(url);
    assert.equal(request.pathname, '/buyer/goods/goods/sku');
    assert.equal(request.searchParams.get('goodsId'), 'product-42');
    return Response.json({ success: true, result: [{ id: 'sku-1', goodsId: 'product-42' }] });
  });
  assert.equal((await api.catalog.skus('product-42'))[0].goodsId, 'product-42');
});

test('adapter refreshes an expired session and retries with the new token', async () => {
  const calls = [];
  const { api, storage } = await adapter(async (url, options) => {
    calls.push({ url, token: options.headers.accessToken });
    if (url.includes('/refresh/')) return Response.json({ success: true, result: { accessToken: 'new-token', refreshToken: 'new-refresh' } });
    if (options.headers.accessToken === 'old-token') return Response.json({ success: false }, { status: 401 });
    return Response.json({ success: true, result: { id: 'member-1' } });
  }, { accessToken: 'old-token', refreshToken: 'old-refresh' });
  assert.equal((await api.member.profile()).id, 'member-1');
  assert.equal(calls.length, 3);
  assert.equal(calls[2].token, 'new-token');
  assert.equal(JSON.parse(storage.get('ff_backend_session')).accessToken, 'new-token');
});

test('adapter clears expired sessions when no refresh is available', async () => {
  const { api, storage } = await adapter(async () => Response.json({ success: false }, { status: 401 }), { accessToken: 'expired' });
  await assert.rejects(api.member.profile(), /401/);
  assert.equal(storage.has('ff_backend_session'), false);
});

test('concurrent expired requests share one token refresh', async () => {
  let refreshes = 0;
  const { api } = await adapter(async (url, options) => {
    if (url.includes('/refresh/')) {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return Response.json({ success: true, result: { accessToken: 'fresh', refreshToken: 'next' } });
    }
    if (options.headers.accessToken === 'expired') return Response.json({ success: false }, { status: 401 });
    assert.equal(options.headers.accessToken, 'fresh');
    return Response.json({ success: true, result: { id: 'member-1' } });
  }, { accessToken: 'expired', refreshToken: 'refresh' });
  const results = await Promise.all([api.member.profile(), api.member.addresses(), api.orders.list(), api.member.coupons(), api.cart.all()]);
  assert.equal(refreshes, 1);
  assert.equal(results.length, 5);
  assert.ok(results.every((result) => result.id === 'member-1'));
});

test('logout during token refresh cannot restore the old session', async () => {
  let releaseRefresh, signalStarted;
  const started = new Promise((resolve) => { signalStarted = resolve; });
  const { api, storage } = await adapter(async (url) => {
    if (url.includes('/refresh/')) {
      signalStarted();
      await new Promise((resolve) => { releaseRefresh = resolve; });
      return Response.json({ success: true, result: { accessToken: 'late-token' } });
    }
    return Response.json({ success: false }, { status: 401 });
  }, { accessToken: 'expired', refreshToken: 'refresh' });
  const pending = api.member.profile();
  const rejected = assert.rejects(pending, /session changed/);
  await started;
  api.clearSession();
  releaseRefresh();
  await rejected;
  assert.equal(storage.has('ff_backend_session'), false);
});

test('account switch in another tab rejects old in-flight account data', async () => {
  let release;
  const { api, storage, window } = await adapter(async () => {
    await new Promise((resolve) => { release = resolve; });
    return Response.json({ success: true, result: { id: 'previous-user' } });
  }, { accessToken: 'previous-token' });
  const pending = api.member.profile();
  const rejected = assert.rejects(pending, /session changed/);
  storage.set('ff_backend_session', JSON.stringify({ accessToken: 'different-user-token' }));
  const event = new Event('storage');
  event.key = 'ff_backend_session';
  window.dispatchEvent(event);
  release();
  await rejected;
  assert.equal(api.session().accessToken, 'different-user-token');
});
