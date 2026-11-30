/* Thin adapter for the existing Lilishop buyer API. UI pages can migrate
   feature by feature without changing the upstream storefront source. */
(() => {
  'use strict';

  const base = String(window.FF_CONFIG.apiBaseUrl || '').replace(/\/$/, '');
  const sessionKey = 'ff_backend_session';
  const uuidKey = 'ff_backend_uuid';
  let sessionVersion = 0;
  let refreshJob = null;
  function clearSession() {
    localStorage.removeItem(sessionKey);
    sessionVersion += 1;
    refreshJob = null;
    window.dispatchEvent(new Event('ff:session-cleared'));
  }
  window.addEventListener('storage', (event) => {
    if (event.key !== sessionKey && event.key !== null) return;
    sessionVersion += 1;
    refreshJob = null;
    window.dispatchEvent(new Event('ff:session-cleared'));
  });
  const readSession = () => {
    try { return JSON.parse(localStorage.getItem(sessionKey) || 'null'); }
    catch (error) { localStorage.removeItem(sessionKey); return null; }
  };

  function uuid() {
    let value = localStorage.getItem(uuidKey);
    if (!value) {
      value = window.crypto && crypto.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = Math.random() * 16 | 0;
          return (c === 'x' ? r : (r & 3 | 8)).toString(16);
        });
      localStorage.setItem(uuidKey, value);
    }
    return value;
  }

  function query(params) {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value == null || value === '') return;
      (Array.isArray(value) ? value : [value]).forEach((item) => q.append(key, item));
    });
    return q.toString();
  }

  async function fetchJson(url, options) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      const result = response.status === 204 ? null : await response.json().catch(() => {
        throw new Error('The store returned an invalid response. Please try again.');
      });
      return { response, result };
    } catch (error) {
      if (controller.signal.aborted) throw new Error(url.includes('/create/trade')
        ? 'The store request timed out. Check your order history before submitting an order again.'
        : 'The store request timed out. Please try again.');
      if (error instanceof TypeError) throw new Error('Cannot reach the store. Check your connection and try again.');
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function request(path, options = {}) {
    if (!base) throw new Error('Backend API URL is not configured.');
    const method = options.method || 'GET';
    const params = query(options.params);
    const url = base + path + (params ? (path.includes('?') ? '&' : '?') + params : '');
    const version = sessionVersion;
    const send = async (retry) => {
      const headers = { Accept: 'application/json', uuid: uuid() };
      const session = readSession();
      if (session?.accessToken && options.auth !== false) headers.accessToken = session.accessToken;
      if (options.clientType) headers.clientType = options.clientType;
      let body;
      if (options.json !== undefined) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(options.json);
      } else if (options.form) {
        headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
        body = new URLSearchParams(options.form).toString();
      }
      const { response, result } = await fetchJson(url, { method, headers, body, credentials: 'omit' });
      if (options.auth !== false && version !== sessionVersion) throw new Error('Your session changed. Please sign in again.');
      const unauthenticated = response.status === 401 || Number(result?.code) === 20003;
      if (unauthenticated && !retry && options.auth !== false && session?.refreshToken) {
        if (!refreshJob || refreshJob.token !== session.accessToken) {
          refreshJob = { token: session.accessToken, promise: fetchJson(`${base}/buyer/passport/member/refresh/${encodeURIComponent(session.refreshToken)}`, {
            headers: { Accept: 'application/json', uuid: uuid() }, credentials: 'omit'
          }).then(({ response: refreshResponse, result: refreshed }) => {
            if (version !== sessionVersion || readSession()?.accessToken !== session.accessToken) return null;
            const next = refreshed?.result;
            if (!refreshResponse.ok || refreshed?.success === false || !next?.accessToken) return null;
            localStorage.setItem(sessionKey, JSON.stringify(next));
            return next;
          }).catch(() => null) };
        }
        const next = await refreshJob.promise;
        if (version !== sessionVersion) throw new Error('Your session changed. Please sign in again.');
        if (next?.accessToken && readSession()?.accessToken === next.accessToken) {
          return send(true);
        }
      }
      if (unauthenticated && options.auth !== false && readSession()?.accessToken === session?.accessToken) clearSession();
      if (!response.ok || result?.success === false) {
        throw new Error(result?.message || `Backend request failed (${response.status}).`);
      }
      return result?.result !== undefined ? result.result : result;
    };
    return send(false);
  }

  function saveSession(result) {
    if (!result?.accessToken) throw new Error('Backend login response did not include an access token.');
    localStorage.setItem(sessionKey, JSON.stringify(result));
    sessionVersion += 1;
    refreshJob = null;
    return result;
  }

  const formRequest = (path, form, extra = {}) => request(path, {
    method: 'POST', form, auth: false, clientType: 'PC', ...extra
  });

  window.FF_BACKEND = {
    configured: () => Boolean(base),
    uuid,
    request,
    clearSession,
    session: readSession,
    catalog: {
      categories: (parentId = '0') => request(`/buyer/goods/category/get/${encodeURIComponent(parentId)}`, { auth: false }),
      search: (params = {}) => request('/buyer/goods/goods/search', { params, auth: false }),
      product: (goodsId) => request(`/buyer/goods/goods/get/${encodeURIComponent(goodsId)}`, { auth: false }),
      skus: (goodsId) => request('/buyer/goods/goods/sku', { params: { goodsId }, auth: false }),
      sku: (goodsId, skuId) => request(`/buyer/goods/goods/sku/${encodeURIComponent(goodsId)}/${encodeURIComponent(skuId)}`, { auth: false })
    },
    regions: {
      byName: (lastName) => request('/buyer/common/region/name', { params: { lastName }, auth: false }),
      children: (id) => request(`/buyer/common/region/item/${encodeURIComponent(id)}`, { auth: false }),
      allCity: () => request('/buyer/common/region/allCity', { auth: false })
    },
    verification: {
      slider: (type) => request(`/buyer/common/slider/${encodeURIComponent(type)}`, { auth: false }),
      validateSlider: (type, params) => request(`/buyer/common/slider/${encodeURIComponent(type)}`, { method: 'POST', params, auth: false }),
      sendSms: (type, mobile) => request(`/buyer/common/sms/${encodeURIComponent(type)}/${encodeURIComponent(mobile)}`, { auth: false })
    },
    member: {
      login: async (username, password) => saveSession(await formRequest('/buyer/passport/member/userLogin', { username, password })),
      smsLogin: async (mobile, code) => saveSession(await formRequest('/buyer/passport/member/smsLogin', { mobile, code })),
      register: (fields) => formRequest('/buyer/passport/member/register', fields),
      logout: async () => { try { await request('/buyer/passport/member/logout', { method: 'POST' }); } finally { clearSession(); } },
      profile: () => request('/buyer/passport/member'),
      updateProfile: (fields) => request('/buyer/passport/member/editOwn', { method: 'PUT', form: fields }),
      updatePassword: (password, newPassword) => request('/buyer/passport/member/modifyPass', { method: 'PUT', params: { password, newPassword } }),
      addresses: () => request('/buyer/member/address'),
      address: (id) => request(`/buyer/member/address/get/${encodeURIComponent(id)}`),
      defaultAddress: () => request('/buyer/member/address/get/default'),
      saveAddress: (address) => request('/buyer/member/address', { method: 'POST', form: address }),
      updateAddress: (address) => request('/buyer/member/address', { method: 'PUT', form: address }),
      deleteAddress: (id) => request(`/buyer/member/address/delById/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      collections: (params = {}) => request('/buyer/member/collection/GOODS', { params }),
      coupons: (params = {}) => request('/buyer/promotion/coupon/getCoupons', { params }),
      addCollection: (goodsId) => request(`/buyer/member/collection/add/GOODS/${encodeURIComponent(goodsId)}`, { method: 'POST' }),
      removeCollection: (goodsId) => request(`/buyer/member/collection/delete/GOODS/${encodeURIComponent(goodsId)}`, { method: 'DELETE' }),
      isCollected: (goodsId) => request(`/buyer/member/collection/isCollection/GOODS/${encodeURIComponent(goodsId)}`),
      reviews: (goodsId, params = {}) => request(`/buyer/member/evaluation/${encodeURIComponent(goodsId)}/goodsEvaluation`, { params, auth: false }),
      addReview: (fields) => request('/buyer/member/evaluation', { method: 'POST', form: fields })
    },
    promotions: {
      coupons: (params = {}) => request('/buyer/promotion/coupon', { params, auth: false }),
      receiveCoupon: (couponId) => request(`/buyer/promotion/coupon/receive/${encodeURIComponent(couponId)}`)
    },
    cart: {
      all: () => request('/buyer/trade/carts/all'),
      clear: () => request('/buyer/trade/carts', { method: 'DELETE' }),
      add: (skuId, num = 1) => request('/buyer/trade/carts', { method: 'POST', params: { skuId, num, cartType: 'CART' } }),
      quantity: (skuId, num) => request(`/buyer/trade/carts/sku/num/${encodeURIComponent(skuId)}`, { method: 'POST', params: { num } }),
      remove: (skuIds) => request('/buyer/trade/carts/sku/remove', { method: 'DELETE', params: { skuIds } }),
      checked: (skuId, checked) => request(`/buyer/trade/carts/sku/checked/${encodeURIComponent(skuId)}`, { method: 'POST', params: { checked } }),
      checkedAll: (checked) => request('/buyer/trade/carts/sku/checked', { method: 'POST', params: { checked } }),
      checkout: (way = 'CART') => request('/buyer/trade/carts/checked', { params: { way } }),
      selectAddress: (shippingAddressId, way = 'CART') => request('/buyer/trade/carts/shippingAddress', { params: { shippingAddressId, way } }),
      shippingMethods: (way = 'CART') => request('/buyer/trade/carts/shippingMethodList', { params: { way } }),
      selectShippingMethod: (shippingMethod, way = 'CART') => request('/buyer/trade/carts/shippingMethod', { method: 'PUT', params: { shippingMethod, way } }),
      selectCoupon: (memberCouponId, used, way = 'CART') => request('/buyer/trade/carts/select/coupon', { params: { memberCouponId, used, way } }),
      createTrade: (payload) => request('/buyer/trade/carts/create/trade', { method: 'POST', json: payload })
    },
    orders: {
      list: (params = {}) => request('/buyer/order/order', { params }),
      detail: (orderSn) => request(`/buyer/order/order/${encodeURIComponent(orderSn)}`),
      packages: (orderSn) => request(`/buyer/order/order/getPackage/${encodeURIComponent(orderSn)}`),
      cancel: (orderSn, reason) => request(`/buyer/order/order/${encodeURIComponent(orderSn)}/cancel`, { method: 'POST', params: { reason } }),
      receive: (orderSn) => request(`/buyer/order/order/${encodeURIComponent(orderSn)}/receiving`, { method: 'POST' })
    }
  };
})();
