/* ==========================================================================
   fanfei — storefront application (no build step, runs on GitHub Pages)
   ========================================================================== */
(() => {
  'use strict';
  const CFG = window.FF_CONFIG;
  const DATA = window.FF_DATA;
  const I18N = window.FF_I18N;
  const API = window.FF_BACKEND;
  const API_MODE = API.configured();
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------------- Storage ---------------- */
  const mem = {};
  const store = {
    get(k, d) {
      try { const v = localStorage.getItem('ff_' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); }
      catch (e) { return k in mem ? mem[k] : d; }
    },
    set(k, v) { mem[k] = v; try { localStorage.setItem('ff_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  const arr = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

  const S = {
    lang: store.get('lang', null) || ((navigator.language || '').toLowerCase().indexOf('ar') === 0 ? 'ar' : 'en'),
    cart: API_MODE ? [] : arr(store.get('cart', [])),
    wish: API_MODE ? [] : arr(store.get('wish', [])),
    users: API_MODE ? [] : arr(store.get('users', [])),
    session: API_MODE ? null : store.get('session', null),
    orders: API_MODE ? [] : arr(store.get('orders', [])),
    backendUser: null,
    backendAddresses: [],
    backendCart: null,
    backendOrders: [],
    backendOrderPackages: [],
    backendCollections: [],
    backendCouponTemplates: [],
    backendMemberCoupons: [],
    backendTradePreview: null,
    backendShippingMethods: [],
    backendSelectedAddress: '',
    backendSelectedShipping: '',
    loc: store.get('loc', null),
    reviews: API_MODE ? {} : obj(store.get('reviews', {})),
    coupon: store.get('coupon', null),
    recent: arr(store.get('recent', [])),
    groups: obj(store.get('groups', {}))
  };
  if (S.lang !== 'ar' && S.lang !== 'en') S.lang = 'en';
  const save = (k) => store.set(k, S[k]);

  /* ---------------- Lookups ---------------- */
  const PRODUCTS = DATA.products;
  const PMAP = {}; PRODUCTS.forEach((p) => { PMAP[p.id] = p; p.tags = p.tags || []; });
  const CATS = DATA.categories;
  const CMAP = {}; CATS.forEach((c) => { CMAP[c.id] = c; });
  const BACKEND_CATS = [];
  const STATES = DATA.states;
  const SMAP = {}; STATES.forEach((s) => { SMAP[s.id] = s; });
  const PAYS = CFG.payments;
  const PAYMAP = {}; PAYS.forEach((p) => { PAYMAP[p.id] = p; });
  const pById = (id) => PMAP[id];
  S.cart = S.cart.filter((l) => l && PMAP[l.id] && l.qty > 0);
  S.wish = S.wish.filter((id) => PMAP[id]);
  if (S.loc && !SMAP[S.loc.state]) S.loc = null;

  /* ---------------- i18n ---------------- */
  const missing = new Set();
  window.__ffMissing = missing;
  function t(key, vars) {
    let s = (I18N[S.lang] || {})[key];
    if (s == null) s = I18N.en[key];
    if (s == null) { missing.add(key); s = key; }
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return s;
  }
  const isAr = () => S.lang === 'ar';
  const L = (o) => (o == null ? '' : typeof o === 'string' ? o : (o[S.lang] != null ? o[S.lang] : o.en));
  const nf = new Intl.NumberFormat('en-US');
  function pl(key, n) {
    const f = nf.format(n);
    const d = (I18N[S.lang] || {})[key] || I18N.en[key];
    if (!d) { missing.add(key); return f; }
    if (Array.isArray(d)) return (n === 1 ? d[0] : d[1]).replace('{n}', f);
    const m = n % 100;
    const form = n === 1 ? 'one' : n === 2 ? 'two' : (m >= 3 && m <= 10) ? 'few' : (m >= 11 && m <= 99) ? 'many' : 'other';
    return (d[form] || d.other).replace('{n}', f);
  }
  const money = (n) => {
    const v = nf.format(Math.round(n));
    return isAr() ? `<span class="num">${v}</span> ج.س` : `SDG <span class="num">${v}</span>`;
  };
  const moneyText = (n) => (isAr() ? `${nf.format(Math.round(n))} ج.س` : `SDG ${nf.format(Math.round(n))}`);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const locale = () => (isAr() ? 'ar-SD-u-nu-latn' : 'en-GB');
  function fmtDate(ts, opts) {
    try { return new Intl.DateTimeFormat(locale(), opts || { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ts)); }
    catch (e) { return new Date(ts).toLocaleDateString(); }
  }
  const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const sizeLabel = (s) => { const m = /^(\d+)-(\d+)Y$/.exec(s || ''); return m ? t('size.years', { a: m[1], b: m[2] }) : (s || ''); };

  /* ---------------- Icons ---------------- */
  const ICONS = {
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    cartPlus: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/><path d="M13 7.5v5M10.5 10h5"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    mapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    chevR: '<path d="m9 18 6-6-6-6"/>',
    chevL: '<path d="m15 18-6-6 6-6"/>',
    chevD: '<path d="m6 9 6 6 6-6"/>',
    arrowR: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    arrowL: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    starF: '<polygon fill="currentColor" stroke="none" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    headphones: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    phone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
    sofa: '<path d="M20 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3"/><path d="M2 11v5a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v2H6v-2a2 2 0 0 0-4 0Z"/><path d="M4 18v2"/><path d="M20 18v2"/><path d="M12 4v9"/>',
    laptop: '<rect width="18" height="12" x="3" y="4" rx="2" ry="2"/><line x1="2" x2="22" y1="20" y2="20"/>',
    sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
    dumbbell: '<path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/>',
    smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/>',
    basket: '<path d="m15 11-1 9"/><path d="m19 11-4-7"/><path d="M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4"/><path d="M4.5 15.5h15"/><path d="m5 11 4-7"/><path d="m9 11 1 9"/>',
    package: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    card: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
    banknote: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    percent: '<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    instagram: '<rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>',
    tiktok: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'
  };
  const icon = (n, cls) => `<svg class="i ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[n] || ''}</svg>`;

  const LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 16h24l-1.8 22.4A3.8 3.8 0 0 1 30.4 42H17.6a3.8 3.8 0 0 1-3.8-3.6z" fill="none" stroke="#F47B20" stroke-width="3.4" stroke-linejoin="round"/><path d="M18.5 16v-2a5.5 5.5 0 0 1 11 0v2" fill="none" stroke="#F47B20" stroke-width="3.4" stroke-linecap="round"/><path d="M5 40c7-9 19-12 30-6" fill="none" stroke="#14B8A6" stroke-width="3.6" stroke-linecap="round"/></svg>';
  const WAVE = '<svg viewBox="0 0 420 54" preserveAspectRatio="none" aria-hidden="true"><path d="M0 54C110 54 170 22 260 18 330 15 380 6 420 0v54z" fill="#F47B20"/><path d="M60 54c90-6 150-18 240-20 60-1 100-8 120-12v32z" fill="#0E9F9A"/><path d="M150 54c90-2 180-8 270-14v14z" fill="#FDBA74"/></svg>';
  /* Flag of Sudan: red, white and black bands with a green triangle at the hoist (not mirrored in Arabic). */
  const SUDAN_FLAG = '<svg class="flag" viewBox="0 0 30 15" role="img" aria-label="Sudan"><rect width="30" height="5" fill="#D21034"/><rect y="5" width="30" height="5" fill="#FFFFFF"/><rect y="10" width="30" height="5" fill="#000000"/><path d="M0 0 10 7.5 0 15z" fill="#007229"/></svg>';
  const SWOOSH ='<svg class="swoosh" viewBox="0 0 130 12" aria-hidden="true"><path d="M3 9C35 3 80 1 127 5" fill="none" stroke="#0E9F9A" stroke-width="4" stroke-linecap="round"/></svg>';
  const FLASHWAVE = '<svg class="flash-wave" viewBox="0 0 270 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60V40c50-10 90 10 140 0s90-30 130-20v40z" fill="#F47B20" opacity=".9"/><path d="M0 60v-8c60-8 110 4 160-6s80-16 110-10v24z" fill="#0E9F9A"/></svg>';

  /* ---------------- Images ---------------- */
  const UNS = 'https://images.unsplash.com/photo-';
  const srcOf = (id, w, h, extra) => (/^(assets\/|https?:|data:)/.test(id) ? id : `${UNS}${id}?auto=format&fit=crop&w=${w}&h=${h}&q=72${extra || ''}`);
  function img(id, w, h, alt, eager) {
    const a = `alt="${esc(alt || '')}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"`;
    if (/^assets\//.test(id)) return `<img src="${id}" ${a}>`;
    return `<img src="${srcOf(id, w, h)}" srcset="${srcOf(id, w, h)} 1x, ${srcOf(id, w * 2, h * 2)} 2x" width="${w}" height="${h}" ${a}>`;
  }
  const FALLBACK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#F5EDE4"/><g transform="translate(140 130)" fill="none" stroke="#F47B20" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="M10 40h100l-8 90a14 14 0 0 1-14 12H32a14 14 0 0 1-14-12z"/><path d="M38 40V30a22 22 0 0 1 44 0v10"/></g></svg>');
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (el && el.tagName === 'IMG' && !el.dataset.fb) { el.dataset.fb = '1'; el.removeAttribute('srcset'); el.src = FALLBACK; }
  }, true);

  /* ---------------- Product helpers ---------------- */
  const off = (p) => (p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0);
  const maxQty = (p) => Math.max(1, Math.min(10, Number(p.stock || 0)));
  const selectedMaxQty = (st, p) => API_MODE ? Math.max(1, Math.min(10, Number(st.skuStock || 0))) : maxQty(p);
  const userReviews = (id) => arr(S.reviews[id]);
  function ratingOf(p) {
    if (API_MODE) return { avg: Math.max(0, Math.min(5, Number(p.rating || 0))), count: Number(p.reviews || 0) };
    const ur = userReviews(p.id);
    const n = p.reviews + ur.length;
    const sum = p.rating * p.reviews + ur.reduce((a, r) => a + (Number(r.rating) || 0), 0);
    return { avg: n ? Math.round((sum / n) * 10) / 10 : 0, count: n };
  }
  const stars = (r, cls) => `<span class="stars ${cls || ''}" style="--p:${Math.max(0, Math.min(100, (r / 5) * 100))}%" role="img" aria-label="${esc(t('rating.aria', { r: r.toFixed(1) }))}"></span>`;
  function ratingHTML(p) { const r = ratingOf(p); return `<div class="rating">${stars(r.avg)}<b>${r.avg.toFixed(1)}</b><span>(${nf.format(r.count)})</span></div>`; }
  const needsOpts = (p) => API_MODE ? !!(p.skuSpecNames && p.skuSpecNames.length) : !!((p.sizes && p.sizes.length) || (p.colors && p.colors.length));
  const defSize = (p) => (p.sizes && p.sizes.length ? p.sizes[Math.floor((p.sizes.length - 1) / 2)] : '');
  const defColor = (p) => (p.colors && p.colors.length ? p.colors[0].en : '');
  const colorObj = (p, en) => (p.colors || []).find((c) => c.en === en);
  const groupJoined = (p) => Math.min(p.group.need, p.group.joined + (S.groups[p.id] ? 1 : 0));

  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[ً-ٰٕـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const KEYWORDS = {
    fashion: 'clothes clothing wear shoes bag ملابس احذيه حذاء شنطه موضه',
    phones: 'mobile phone smartphone cell جوال موبايل تلفون هاتف تلفونات',
    electronics: 'electronic gadget tech كهربائيات اجهزه تقنيه',
    home: 'home kitchen house furniture منزل مطبخ بيت اثاث',
    beauty: 'makeup cosmetics skincare مكياج تجميل',
    sports: 'sport gym fitness رياضه جيم لياقه',
    kids: 'kids children baby toys اطفال لعب العاب'
  };
  function rebuildProductIndex() {
    PRODUCTS.forEach((p) => {
    const c = CMAP[p.cat];
    p._n = norm(p.name.en + ' ' + p.name.ar);
    p._s = norm([p.name.en, p.name.ar, p.brand, c.name.en, c.name.ar, p.desc.en, p.desc.ar, KEYWORDS[p.cat] || ''].join(' '));
    p._nw = p._n.split(' ');
    p._sw = p._s.split(' ');
    });
  }
  rebuildProductIndex();
  function backendText(value) { return String(value == null ? '' : value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
  function backendCategorySlug(value) {
    const s = norm(value);
    if (/服装|鞋|箱包|女装|男装|fashion|clothing|shoes|bag/.test(s)) return 'fashion';
    if (/手机|移动|phone|mobile|smartphone/.test(s)) return 'phones';
    if (/家居|家用|家装|厨房|家具|home|kitchen|furniture/.test(s)) return 'home';
    if (/美妆|个护|护肤|beauty|cosmetic|makeup/.test(s)) return 'beauty';
    if (/运动|户外|sport|fitness|outdoor/.test(s)) return 'sports';
    if (/母婴|儿童|玩具|baby|kids|toy/.test(s)) return 'kids';
    return 'electronics';
  }
  function backendImage(value) {
    const src = String(value || '');
    if (!src) return 'assets/img/product-placeholder.svg';
    if (src.charAt(0) === '/') return CFG.apiBaseUrl.replace(/\/$/, '') + src;
    if (src.indexOf('http://') === 0 && CFG.apiBaseUrl.indexOf('https://') === 0) return src.replace(/^http:/, 'https:');
    return src;
  }
  function backendSkuVariant(row) {
    row = row || {};
    const promotionPrice = Number(row.promotionPrice || 0);
    const price = promotionPrice > 0 ? promotionPrice : Number(row.price || 0);
    const regularPrice = Number(row.marketPrice || row.price || 0);
    return {
      id: String(row.id || row.skuId || ''),
      price,
      old: promotionPrice > 0 && regularPrice > price ? regularPrice : price,
      stock: Math.max(0, Number(row.quantity || 0)),
      specList: arr(row.specList).map((spec) => ({ specName: backendText(spec.specName), specValue: backendText(spec.specValue), specType: Number(spec.specType || 0), specImage: arr(spec.specImage).map(backendImage) })).filter((spec) => spec.specName && spec.specValue)
    };
  }
  function productFromBackend(row, detail) {
    row = row || {};
    detail = detail || {};
    const goodsId = String(row.goodsId || row.id || detail.id || '');
    const skuId = String(row.id || row.skuId || detail.goodsSku?.id || '');
    const rawName = backendText(row.goodsName || row.name || detail.goodsName || detail.name);
    const skuRows = arr(detail.skuList).map(backendSkuVariant).filter((sku) => sku.id);
    const preferredSku = skuRows.find((sku) => sku.id === String(row.id || row.skuId || '')) || skuRows[0];
    const price = preferredSku ? preferredSku.price : Number(row.promotionPrice > 0 ? row.promotionPrice : (row.price || detail.price || 0));
    const regularPrice = Number(row.marketPrice || detail.marketPrice || row.price || detail.price || price);
    const promotionPrice = Number(row.promotionPrice || detail.promotionPrice || 0);
    const old = preferredSku ? preferredSku.old : promotionPrice > 0 && regularPrice > price ? regularPrice : price;
    const image = backendImage(row.thumbnail || row.small || detail.small || detail.thumbnail || detail.original);
    const category = backendCategorySlug([row.categoryNamePath, row.categoryPath, row.categoryName, detail.categoryNamePath].join(' '));
    const rawRating = Number(row.grade || row.highPraiseRate || 0);
    const rating = rawRating > 5 ? rawRating / 20 : rawRating > 0 && rawRating <= 1 ? rawRating * 5 : rawRating;
    const count = Number(row.commentNum || 0);
    const p = {
      id: goodsId, skuId, name: { en: rawName, ar: rawName }, brand: backendText(row.brandName || detail.brandName || row.storeName || ''),
      cat: category, price, old: old > price ? old : price, img: image,
      gallery: [image], desc: { en: backendText(row.sellingPoint || row.intro || detail.intro || rawName), ar: backendText(row.sellingPoint || row.intro || detail.intro || rawName) },
      rating: rating > 5 ? rating / 20 : rating, reviews: count, sold: Number(row.buyCount || 0), stock: preferredSku ? preferredSku.stock : Math.max(0, Number(row.quantity || detail.quantity || 0)),
      tags: [], sizes: [], colors: [], specs: [], skuVariants: skuRows, skuSpecNames: Array.from(new Set(skuRows.flatMap((sku) => sku.specList.map((spec) => spec.specName)))), group: null, backendCategoryId: String(row.categoryPath || '').split(',').filter(Boolean).pop() || '',
      backendRow: row, backendDetail: Object.keys(detail).length ? detail : null
    };
    if (row.recommend === true) p.tags.push('winning');
    const releaseTime = row.releaseTime ? new Date(row.releaseTime).getTime() : 0;
    if (releaseTime && Date.now() - releaseTime < 30 * 86400000) p.tags.push('new');
    if ((promotionPrice > 0 || preferredSku && preferredSku.old > preferredSku.price) && old > price && price > 0) p.tags.push('flash');
    if (p.sold > 0) p.tags.push('trending');
    return p;
  }
  function replaceBackendProducts(rows) {
    const unique = new Map();
    (Array.isArray(rows) ? rows : []).forEach((row) => {
      const product = productFromBackend(row);
      if (product.id && product.skuId && !unique.has(product.id)) unique.set(product.id, product);
    });
    PRODUCTS.splice(0, PRODUCTS.length, ...unique.values());
    Object.keys(PMAP).forEach((id) => delete PMAP[id]);
    PRODUCTS.forEach((p) => { PMAP[p.id] = p; });
    S.wish = S.wish.filter((id) => PMAP[id]);
    rebuildProductIndex();
  }
  function flattenBackendCategories(nodes, parentPath) {
    const out = [];
    (Array.isArray(nodes) ? nodes : []).forEach((node) => {
      const name = backendText(node.name || node.categoryName || node.title || '');
      const path = (parentPath || []).concat(name ? [name] : []);
      const item = { id: String(node.id || node.categoryId || ''), name, path: path.join(' / ') };
      if (item.id) out.push(item);
      out.push(...flattenBackendCategories(node.children || node.childList || node.categoryList || [], path));
    });
    return out;
  }
  async function loadBackendCategories() {
    const rows = flattenBackendCategories(await API.catalog.categories('0'));
    BACKEND_CATS.splice(0, BACKEND_CATS.length, ...rows);
    CATS.forEach((cat) => {
      const match = rows.find((row) => backendCategorySlug(row.path) === cat.id);
      cat.backendId = match ? match.id : '';
    });
  }
  const AR_RE = /[؀-ۿ]/;
  const arStem = (w) => (w.indexOf('وال') === 0 ? w.slice(3) : w.indexOf('ال') === 0 ? w.slice(2) : w.indexOf('و') === 0 && w.length > 3 ? w.slice(1) : w);
  // Latin words match anywhere ("phone" finds "smartphone"); Arabic words match from the start, ignoring "ال" and "و".
  function hasToken(words, text, tk) {
    if (!AR_RE.test(tk)) return text.indexOf(tk) >= 0;
    const t0 = arStem(tk);
    if (t0.length <= 2) return words.some((w) => w === tk || arStem(w) === t0);
    return words.some((w) => w.indexOf(tk) === 0 || (t0 && arStem(w).indexOf(t0) === 0));
  }
  const startsWord = (words, tk) => words.some((w) => w.indexOf(tk) === 0 || arStem(w).indexOf(arStem(tk)) === 0);
  const KW_WORDS = {};
  Object.keys(KEYWORDS).forEach((k) => { KW_WORDS[k] = norm(KEYWORDS[k] + ' ' + CMAP[k].name.en + ' ' + CMAP[k].name.ar).split(' '); });
  function searchProducts(q) {
    const tokens = norm(q).split(' ').filter(Boolean);
    if (!tokens.length) return PRODUCTS.slice();
    const score = (p) => tokens.reduce((a, tk) => a + (startsWord(p._nw, tk) ? 3 : hasToken(p._nw, p._n, tk) ? 1 : 0) + (startsWord(KW_WORDS[p.cat] || [], tk) ? 2 : 0), 0);
    return PRODUCTS
      .map((p) => ({ p, ok: tokens.every((tk) => hasToken(p._sw, p._s, tk)), score: score(p) }))
      .filter((x) => x.ok)
      .sort((a, b) => b.score - a.score || b.p.sold - a.p.sold)
      .map((x) => x.p);
  }

  /* ---------------- Location & delivery ---------------- */
  function cityName(st, cityEn) {
    const c = st && st.cities.find((x) => x[0] === cityEn);
    return c ? (isAr() ? c[1] : c[0]) : cityEn;
  }
  function placeLabel(loc) {
    if (API_MODE && loc && loc.consigneeAddressPath) return String(loc.consigneeAddressPath).replace(/,/g, isAr() ? '، ' : ', ');
    if (!loc || !SMAP[loc.state]) return '';
    const st = SMAP[loc.state];
    const city = loc.city === '__other' ? loc.other : cityName(st, loc.city);
    return city ? `${city}، ${L(st.name)}`.replace('، ', isAr() ? '، ' : ', ') : L(st.name);
  }
  function locShort() {
    if (!S.loc) return t('loc.choose');
    const st = SMAP[S.loc.state];
    const city = S.loc.city === '__other' ? S.loc.other : cityName(st, S.loc.city);
    return city || L(st.name);
  }
  function quote(stateId, method, sub) {
    const st = SMAP[stateId];
    const z = CFG.delivery.zones[(st && st.zone) || 'B'];
    if (method === 'express') return { fee: z.fee + CFG.delivery.expressExtra, days: z.expressDays };
    return { fee: sub >= CFG.delivery.freeThreshold ? 0 : z.fee, days: z.days };
  }
  function daysText(d) {
    if (d[0] === 0) return t('del.sameNext');
    if (d[0] === 1 && d[1] === 2) return t('del.d12');
    return t('del.days', { a: d[0], b: d[1] });
  }
  function etaText(d) {
    const f = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return fmtDate(x, { weekday: 'short', day: 'numeric', month: 'short' }); };
    return d[0] === d[1] ? f(d[0]) : `${f(d[0])} – ${f(d[1])}`;
  }

  /* ---------------- Cart ---------------- */
  const lineKey = (id, size, color, group) => [id, size || '', color || '', group ? 'g' : ''].join('|');
  const linePrice = (l) => { const p = pById(l.id); return API_MODE ? Number(l.price || p.price) : (l.group && p.group ? p.group.price : p.price); };
  const cartLines = () => S.cart.map((l) => Object.assign({}, l, { p: pById(l.id) })).filter((l) => l.p);
  const cartCount = () => S.cart.reduce((a, l) => a + l.qty, 0);
  const subtotal = () => cartLines().reduce((a, l) => a + linePrice(l) * l.qty, 0);

  function addToCart(id, qty, size, color, opts) {
    opts = opts || {};
    const p = pById(id);
    if (!p) return false;
    if (API_MODE) {
      if (!currentUser()) { go('#/login?r=' + encodeURIComponent(cur.path || '/cart')); return false; }
      const skuId = String(opts.skuId || p.skuId || '');
      if (!skuId) { toast('This item has no purchasable SKU configured.', 'err'); return false; }
      if (opts.skuId && !opts.serverValidate && (!opts.validSku || Number(opts.skuStock || 0) < qty)) { toast(apiCopy('Select an available product option first.', 'اختر خياراً متاحاً للمنتج أولاً.'), 'err'); return false; }
      return API.cart.add(skuId, qty).then(async () => {
        await loadBackendCart();
        refreshCartViews();
        if (!opts.silent) toast(t('cart.added', { name: esc(L(p.name)) }), 'ok', { label: t('cart.view'), fn: () => openDrawer('cart-drawer') });
        return true;
      }).catch((error) => { toast(error.message || 'Unable to add this item.', 'err'); return false; });
    }
    const key = lineKey(id, size, color, opts.group);
    const line = S.cart.find((l) => l.key === key);
    if (line) {
      const nq = Math.min(maxQty(p), line.qty + qty);
      if (nq === line.qty) { toast(t('cart.maxQty', { n: maxQty(p) }), 'info'); return false; }
      line.qty = nq;
    } else {
      S.cart.push({ key, id, qty: Math.min(qty, maxQty(p)), size: size || '', color: color || '', group: !!opts.group });
    }
    save('cart'); updateCounts(); bump('cart');
    if (opts.src) flyToCart(opts.src);
    refreshCartViews();
    if (!opts.silent) toast(t('cart.added', { name: esc(L(p.name)) }), 'ok', { label: t('cart.view'), fn: () => openDrawer('cart-drawer') });
    return true;
  }
  async function setQty(key, q) {
    const l = S.cart.find((x) => x.key === key);
    if (!l) return;
    if (q <= 0) { await removeLine(key); return; }
    if (API_MODE) {
      try { await API.cart.quantity(l.skuId, q); await loadBackendCart(); refreshCartViews(); }
      catch (error) { toast(error.message || 'Unable to update quantity.', 'err'); }
      return;
    }
    l.qty = Math.min(maxQty(pById(l.id)), q);
    save('cart'); updateCounts(); refreshCartViews();
  }
  async function removeLine(key) {
    const line = S.cart.find((x) => x.key === key);
    if (API_MODE) {
      if (!line) return;
      try { await API.cart.remove([line.skuId]); await loadBackendCart(); refreshCartViews(); }
      catch (error) { toast(error.message || 'Unable to remove this item.', 'err'); }
      return;
    }
    S.cart = S.cart.filter((l) => l.key !== key);
    save('cart'); updateCounts(); refreshCartViews();
    toast(t('cart.removed'), 'info');
  }
  function refreshCartViews() {
    if ($('#cart-drawer').classList.contains('open')) renderCartDrawer();
    const p = cur.path;
    if (p === '/cart') router(true);
    else if (p === '/checkout') { if (!S.cart.length) router(true); else renderCoSummary(); }
  }
  function flyToCart(src) {
    try {
      const target = [$('#h-cart'), $('#b-cart')].find((el) => el && el.getBoundingClientRect().width > 0 && getComputedStyle(el).display !== 'none' && el.offsetParent !== null);
      if (!target || !src || !src.getBoundingClientRect) return;
      const a = src.getBoundingClientRect(), b = target.getBoundingClientRect();
      if (!a.width || !document.body.animate) return;
      const size = Math.min(a.width, 130);
      const f = document.createElement('img');
      f.src = src.currentSrc || src.src; f.className = 'fly'; f.alt = '';
      Object.assign(f.style, { left: a.left + (a.width - size) / 2 + 'px', top: a.top + (a.height - size) / 2 + 'px', width: size + 'px', height: size + 'px' });
      document.body.appendChild(f);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      const anim = f.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 90}px) scale(.55)`, opacity: 0.95, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(.1)`, opacity: 0.3 }
      ], { duration: 850, easing: 'cubic-bezier(.5,0,.3,1)' });
      anim.onfinish = () => f.remove();
      setTimeout(() => f.remove(), 1500);
    } catch (e) { /* ignore animation errors */ }
  }

  /* ---------------- Coupons & totals ---------------- */
  function evalCoupon(code, sub) {
    if (!code) return null;
    const c = CFG.coupons[code];
    if (!c) return { ok: false, msg: t('coupon.invalid') };
    if (sub < (c.min || 0)) return { ok: false, msg: t('coupon.min', { amount: money(c.min) }) };
    let amount = 0;
    if (c.type === 'percent') amount = Math.min(Math.round((sub * c.value) / 100), c.max || Infinity);
    else if (c.type === 'fixed') amount = Math.min(c.value, sub);
    return { ok: true, code, amount, free: c.type === 'freeship', label: L(c.label) };
  }
  function totals(stateId, method) {
    method = method || 'standard';
    const sub = subtotal();
    const cp = evalCoupon(S.coupon, sub);
    const disc = cp && cp.ok ? cp.amount : 0;
    const q = stateId && SMAP[stateId] ? quote(stateId, method, sub) : null;
    let fee = q ? q.fee : null;
    if (q && cp && cp.ok && cp.free) fee = method === 'express' ? CFG.delivery.expressExtra : 0;
    return { sub, disc, cp, q, fee, method, total: Math.max(0, sub - disc + (fee || 0)) };
  }

  /* ---------------- Users ---------------- */
  const currentUser = () => API_MODE ? S.backendUser : (S.users.find((u) => u.id === S.session) || null);
  function backendPageRows(value) {
    if (Array.isArray(value)) return value;
    return arr(value && (value.records || value.items || value.data));
  }
  function upsertBackendProduct(row) {
    const p = productFromBackend(row);
    if (!p.id) return null;
    if (PMAP[p.id]) Object.assign(PMAP[p.id], p);
    else { PRODUCTS.push(p); PMAP[p.id] = p; }
    return PMAP[p.id];
  }
  function backendAddress(address) {
    const path = String(address.consigneeAddressPath || '').split(/[，,]/).map((part) => part.trim()).filter(Boolean);
    return Object.assign({}, address, {
      name: address.name || address.consigneeName || '',
      phone: address.mobile || address.consigneeMobile || '',
      street: address.detail || address.consigneeDetail || '',
      area: '', state: path.length > 1 ? path[path.length - 2] : '', city: path.length ? path[path.length - 1] : '', other: '', backendId: address.id,
      isDefault: Boolean(address.isDefault)
    });
  }
  function backendOrder(order) {
    const items = arr(order.orderItems || order.orderItemList || order.items).map((item) => {
      const sku = item.goodsSku || item.sku || {};
      const id = String(item.goodsId || item.id || sku.goodsId || '');
      const product = upsertBackendProduct({
        id: item.skuId || sku.id || item.id, goodsId: id || sku.goodsId,
        goodsName: item.goodsName || item.name || sku.goodsName,
        thumbnail: item.image || item.imageUrl || sku.thumbnail || sku.small,
        price: item.goodsPrice || item.price || item.purchasePrice || sku.price,
        marketPrice: item.goodsPrice || item.price || sku.price,
        brandName: item.brandName || '', categoryPath: item.categoryPath || sku.categoryPath
      });
      return { id: product ? product.id : id, skuId: String(item.skuId || sku.id || ''), name: product ? product.name : { en: item.goodsName || item.name || '', ar: item.goodsName || item.name || '' }, img: product ? product.img : backendImage(item.image || sku.thumbnail || sku.small), price: Number(item.flowPrice || item.goodsPrice || item.price || 0), qty: Number(item.num || item.quantity || 1), specList: arr(sku.specList), size: '', color: '', group: false, orderItemSn: String(item.sn || item.orderItemSn || ''), commentStatus: item.commentStatus || '' };
    });
    const statusValue = String(order.orderStatus || order.status || '').toUpperCase();
    const status = statusValue.includes('CANCEL') ? 'cancelled' : (statusValue.includes('COMPLETE') || statusValue.includes('FINISH') || statusValue.includes('RECEIV')) ? 'delivered' : (statusValue.includes('DELIVER') || statusValue.includes('SHIP')) ? 'shipped' : statusValue.includes('PAID') ? 'confirmed' : 'placed';
    const total = Number(order.flowPrice || order.finalPrice || order.price || 0);
    return {
      id: String(order.sn || order.orderSn || order.id || ''), userId: order.memberId || (S.backendUser && S.backendUser.id),
      date: new Date(order.createTime || order.paymentTime || Date.now()).getTime(), total, sub: total,
      status, items, raw: order,
      address: { name: order.consigneeName || '', phone: order.consigneeMobile || '', consigneeAddressPath: order.consigneeAddressPath || '', street: order.consigneeDetail || order.detail || '' },
      payment: { method: '', ref: '' }, delivery: { method: '', fee: Number(order.freightPrice || 0), days: [0, 0] }, disc: 0
    };
  }
  async function loadBackendCart() {
    const data = await API.cart.all();
    S.backendCart = data || {};
    const carts = arr(data && data.cartList);
    const skuRows = carts.flatMap((cart) => arr(cart.skuList));
    S.cart = skuRows.map((line) => {
      const sku = line.goodsSku || {};
      const product = upsertBackendProduct(sku);
      if (!product) return null;
      const skuId = String(sku.id || line.id || product.skuId);
      return { key: skuId, id: product.id, skuId, qty: Number(line.num || 1), price: Number(line.purchasePrice || sku.price || product.price), specList: arr(sku.specList), checked: line.checked !== false && line.checked !== 0 };
    }).filter(Boolean);
    updateCounts();
    return S.backendCart;
  }
  function clearBackendAccount() {
    S.backendUser = null;
    S.backendAddresses = []; S.backendOrders = []; S.orders = [];
    S.backendCollections = []; S.backendMemberCoupons = [];
    S.backendOrderPackages = []; S.backendOrderDetail = null;
    S.backendCart = null; S.backendTradePreview = null;
    S.backendShippingMethods = []; S.backendSelectedAddress = ''; S.backendSelectedShipping = '';
    S.wish = []; S.cart = [];
  }
  async function loadBackendAccount() {
    const session = API.session();
    if (!session || !session.accessToken) { clearBackendAccount(); return null; }
    const [profile, addresses, orders, collections, coupons] = await Promise.all([
      API.member.profile(), API.member.addresses(), API.orders.list({ pageNumber: 1, pageSize: 10 }),
      API.member.collections({ pageNumber: 1, pageSize: 100 }), API.member.coupons({ pageNumber: 1, pageSize: 100 })
    ]);
    S.backendAddresses = backendPageRows(addresses).map(backendAddress);
    S.backendOrders = backendPageRows(orders).map(backendOrder);
    S.orders = S.backendOrders;
    S.backendCollections = backendPageRows(collections);
    S.backendMemberCoupons = backendPageRows(coupons);
    S.wish = S.backendCollections.map((row) => {
      const product = upsertBackendProduct({ goodsId: row.goodsId, id: row.skuId, goodsName: row.goodsName, thumbnail: row.image, price: row.price, marketPrice: row.price });
      if (product && row.skuId) product.skuId = String(row.skuId);
      return product && product.id;
    }).filter(Boolean);
    S.backendUser = {
      id: String(profile.id || profile.memberId || ''), name: profile.nickName || profile.name || profile.username || '',
      phone: profile.mobile || profile.mobilePhone || '', email: profile.email || '',
      created: new Date(profile.createTime || Date.now()).getTime(), addresses: S.backendAddresses, raw: profile
    };
    updateCounts();
    return S.backendUser;
  }
  async function loadBackendCollections() {
    const rows = backendPageRows(await API.member.collections({ pageNumber: 1, pageSize: 100 }));
    S.backendCollections = rows;
    S.wish = rows.map((row) => {
      const product = upsertBackendProduct({
        goodsId: row.goodsId, id: row.skuId, goodsName: row.goodsName,
        thumbnail: row.image, price: row.price, marketPrice: row.price
      });
      if (product && row.skuId) product.skuId = String(row.skuId);
      return product && product.id;
    }).filter(Boolean);
    updateCounts();
    return S.wish;
  }
  function normPhone(v) {
    let d = String(v || '').replace(/\D/g, '');
    if (d.indexOf('00249') === 0) d = d.slice(5); else if (d.indexOf('249') === 0 && d.length > 10) d = d.slice(3);
    if (d.charAt(0) === '0') d = d.slice(1);
    return /^[19]\d{8}$/.test(d) ? '0' + d : null;
  }
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  async function hashPw(pw) {
    const s = 'fanfei::' + pw;
    try {
      if (window.crypto && crypto.subtle && window.isSecureContext) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* fall through */ }
    let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return 'x' + (h >>> 0).toString(16);
  }
  const waLink = (text) => `https://wa.me/${CFG.contact.whatsapp}?text=${encodeURIComponent(text)}`;

  /* ---------------- UI primitives ---------------- */
  let activeSliderCancel = null;
  function toast(msg, type, action) {
    type = type || 'ok';
    const root = $('#toast-root');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="t-ico">${icon(type === 'err' ? 'x' : type === 'info' ? 'info' : 'check')}</span><span>${msg}</span>${action ? `<button class="t-act" type="button">${action.label}</button>` : ''}`;
    const dismiss = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
    if (action) el.querySelector('.t-act').addEventListener('click', () => { dismiss(); action.fn(); });
    root.appendChild(el);
    while (root.children.length > 3) root.firstChild.remove();
    setTimeout(dismiss, action ? 4200 : 3000);
  }
  function openDrawer(id) {
    closeModal();
    $$('.drawer.open').forEach((d) => { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); });
    if (id === 'cart-drawer') renderCartDrawer(); else renderMenuDrawer();
    const d = $('#' + id);
    d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
    $('#overlay').classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeDrawers() {
    $$('.drawer.open').forEach((d) => { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); });
    const f = $('#filters'); if (f) f.classList.remove('open');
    $('#overlay').classList.remove('open');
    if (!$('#modal-root').innerHTML) document.body.style.overflow = '';
  }
  function openModal(html, cls) {
    closeDrawers();
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-wrap"><div class="overlay" data-act="close-modal"></div><div class="modal ${cls || ''}" role="dialog" aria-modal="true"><button class="icon-btn modal-close" type="button" data-act="close-modal" aria-label="${t('common.close')}">${icon('x')}</button>${html}</div></div>`;
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    if (activeSliderCancel) { const cancel = activeSliderCancel; activeSliderCancel = null; cancel(); }
    const root = $('#modal-root');
    if (root.innerHTML) { root.innerHTML = ''; document.body.style.overflow = ''; }
  }
  function confirmModal(msg, yesLabel, onYes) {
    openModal(`<div class="modal-body" style="padding-top:28px;text-align:center"><div class="empty-ico" style="animation:none;width:72px;height:72px">${icon('info')}</div><h3 style="font-size:19px;margin-bottom:18px">${msg}</h3><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn btn-outline" type="button" data-act="close-modal">${t('common.cancel')}</button><button class="btn btn-primary" type="button" id="confirm-yes">${yesLabel}</button></div></div>`);
    $('#confirm-yes').addEventListener('click', () => { closeModal(); onYes(); });
  }
  function updateCounts() {
    const c = cartCount(), w = S.wish.length;
    $$('[data-count="cart"]').forEach((el) => { el.textContent = c > 99 ? '99+' : String(c); el.classList.toggle('zero', !c); });
    $$('[data-count="wish"]').forEach((el) => { el.textContent = String(w); el.classList.toggle('zero', !w); });
  }
  function bump(type) {
    $$(`[data-count="${type}"]`).forEach((el) => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
  }
  function copyText(s) {
    const done = () => toast(t('common.copied', { text: esc(s) }));
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = s; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) { /* ignore */ }
      ta.remove(); done();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(s).then(done, fallback); else fallback();
  }
  const go = (h) => { if (location.hash === h) router(); else location.hash = h; };

  /* ---------------- Shell: top bar, header, footer, nav ---------------- */
  function renderTopbar() {
    if (API_MODE) {
      $('#topbar').innerHTML = `<div class="topbar-item">${icon('check')}<span>${apiCopy('Live catalog data', 'بيانات الكتالوج المباشرة')}</span></div>`;
      return;
    }
    $('#topbar').innerHTML = [
      ['truck', t('top.free', { amount: moneyText(CFG.delivery.freeThreshold) })],
      ['banknote', t('top.pay')],
      ['mapPin', t('top.states')]
    ].map(([i, s]) => `<div class="topbar-item">${icon(i)}<span>${esc(s)}</span></div>`).join('');
  }
  function searchForm() {
    const q = cur.path === '/search' ? (cur.query.get('q') || '') : '';
    return `<form data-form="search" role="search" autocomplete="off">${icon('search')}<input type="search" name="q" id="q" placeholder="${esc(t('search.placeholder'))}" aria-label="${esc(t('search.placeholder'))}" value="${esc(q)}" enterkeyhint="search"><button type="submit" aria-label="${esc(t('search.go'))}">${icon('search')}</button></form><div class="suggest" id="suggest" role="listbox"></div>`;
  }
  function renderHeader() {
    const u = currentUser();
    $('#header').innerHTML = `
    <div class="container">
      <div class="h-main">
        <button class="h-menu" type="button" data-act="menu" aria-label="${t('nav.menu')}">${icon('menu', 'i-lg')}</button>
        <a class="logo" href="#/" aria-label="fanfei">${LOGO}<span>fanfei</span></a>
        <div class="search">${searchForm()}</div>
        <div class="h-actions">
          ${API_MODE ? '' : `<button class="h-btn h-loc" type="button" data-act="loc">${icon('mapPin')}<span class="lbl"><small>${t('loc.deliverTo')}</small>${esc(locShort())}</span>${icon('chevD', 'chev')}</button>`}
          <button class="h-btn" type="button" data-act="lang" aria-label="${t('lang.aria')}">${icon('globe')}<span class="lbl">${t('lang.switch')}</span>${icon('chevD', 'chev')}</button>
          <a class="h-btn h-acc" href="${u ? '#/account' : '#/login'}">${icon('user')}<span class="lbl"><small>${u ? t('nav.hello') : t('nav.welcome')}</small>${u ? esc(firstName(u.name)) : t('nav.signin')}</span></a>
          <a class="h-btn h-wish" href="#/wishlist" aria-label="${t('nav.wishlist')}">${icon('heart')}<span class="count zero" data-count="wish">0</span></a>
          <button class="h-btn" type="button" id="h-cart" data-act="cart" aria-label="${t('nav.cart')}">${icon('cart')}<span class="lbl lbl-long">${t('nav.cart')}</span><span class="count zero" data-count="cart">0</span></button>
        </div>
        ${API_MODE ? '' : `<button class="mloc" type="button" data-act="loc">${icon('mapPin', 'i-sm')}<span>${t('loc.deliverTo')}: <b>${esc(locShort())}</b></span>${icon('chevD', 'i-sm')}</button>`}
      </div>
    </div>
    <div class="h-nav"><div class="container"><div class="h-nav-inner">
      <button class="btn-cats" type="button" data-act="menu">${icon('menu')}${t('nav.categories')}</button>
      ${CATS.slice(0, 6).map((c) => `<a class="nl" href="#/category/${c.id}" data-nav="/category/${c.id}">${esc(L(c.name))}</a>`).join('')}
      <a class="nl hot" href="#/deals" data-nav="/deals">${icon('zap')}${t('nav.deals')}</a>
      <a class="nl hot" href="#/winning" data-nav="/winning">${icon('trophy')}${t('nav.winning')}</a>
    </div></div><div class="h-wave">${WAVE}</div></div>`;
  }
  function renderBottomNav() {
    const u = currentUser();
    $('#bottomnav').innerHTML = `
      <a href="#/" data-nav="/">${icon('home')}<span>${t('nav.home')}</span></a>
      <button type="button" data-act="menu">${icon('grid')}<span>${t('nav.categories')}</span></button>
      <button type="button" id="b-cart" data-act="cart">${icon('cart')}<span>${t('nav.cart')}</span><span class="count zero" data-count="cart">0</span></button>
      <a href="#/wishlist" data-nav="/wishlist">${icon('heart')}<span>${t('nav.wishlist')}</span><span class="count zero" data-count="wish">0</span></a>
      <a href="${u ? '#/account' : '#/login'}" data-nav="${u ? '/account' : '/login'}">${icon('user')}<span>${t('nav.account')}</span></a>`;
  }
  function renderMenuDrawer() {
    const u = currentUser();
    $('#menu-drawer').innerHTML = `
      <div class="menu-head"><a class="logo" href="#/">${LOGO}<span>fanfei</span></a><button class="icon-btn" type="button" data-act="close" aria-label="${t('common.close')}" style="color:#fff">${icon('x')}</button></div>
      <a class="menu-user" href="${u ? '#/account' : '#/login'}">${icon('user')}<span>${u ? t('nav.hi', { name: esc(firstName(u.name)) }) : t('menu.signin')}</span></a>
      <div class="drawer-body" style="padding:0"><nav class="menu-list">
        <div class="menu-label">${t('nav.categories')}</div>
        ${CATS.map((c) => `<a href="#/category/${c.id}"><span class="m-ico" style="--mc:${c.c1}">${icon(c.icon)}</span>${esc(L(c.name))}</a>`).join('')}
        <div class="menu-sep"></div>
        <div class="menu-label">${t('menu.shop')}</div>
        <a href="#/deals"><span class="m-ico" style="--mc:#FF5A4E">${icon('zap')}</span>${t('nav.deals')}</a>
        <a href="#/winning"><span class="m-ico" style="--mc:#F59E0B">${icon('trophy')}</span>${t('nav.winning')}</a>
        ${API_MODE ? '' : `<a href="#/group"><span class="m-ico" style="--mc:#E11D74">${icon('users')}</span>${t('nav.group')}</a>`}<a href="#/coupons"><span class="m-ico" style="--mc:#7C3AED">${icon('ticket')}</span>${t('nav.coupons')}</a>
        <a href="#/trending"><span class="m-ico" style="--mc:#EA580C">${icon('flame')}</span>${t('nav.trending')}</a>
        <a href="#/new"><span class="m-ico" style="--mc:#0E9F9A">${icon('sparkles')}</span>${t('nav.new')}</a>
        <div class="menu-sep"></div>
        ${API_MODE ? '' : `<button type="button" data-act="loc"><span class="m-ico" style="--mc:#374151">${icon('mapPin')}</span><span>${t('loc.deliverTo')}: <b>${esc(locShort())}</b></span></button>`}
        <button type="button" data-act="lang"><span class="m-ico" style="--mc:#374151">${icon('globe')}</span>${t('lang.switchFull')}</button>
        <a href="#/track"><span class="m-ico" style="--mc:#374151">${icon('package')}</span>${t('page.track')}</a>
        <a href="#/faq"><span class="m-ico" style="--mc:#374151">${icon('help')}</span>${t('page.faq')}</a>
        <a href="#/contact"><span class="m-ico" style="--mc:#374151">${icon('headphones')}</span>${t('page.contact')}</a>
      </nav></div>`;
  }
  function payLogo(p, lg) {
    if (p.logo) return `<img class="paylogo ${lg ? 'lg' : ''}" src="${esc(p.logo)}" alt="${esc(L(p.name))}" width="${lg ? 46 : 26}" height="${lg ? 46 : 26}" loading="lazy" decoding="async">`;
    return `<span class="paylogo ${lg ? 'lg' : ''}" style="--pc:${p.color}" aria-hidden="true">${icon('banknote')}</span>`;
  }
  function paychip(p) { return `<span class="paychip">${payLogo(p)}${esc(L(p.name))}</span>`; }
  function socials() {
    const s = CFG.social || {};
    const links = ['facebook', 'instagram', 'tiktok'].filter((k) => s[k]);
    return links.length ? `<div class="f-social">${links.map((k) => `<a href="${esc(s[k])}" target="_blank" rel="noopener" aria-label="${k}">${icon(k)}</a>`).join('')}</div>` : '';
  }
  function renderFooter() {
    const c = CFG.contact;
    $('#footer').innerHTML = `
    <svg class="f-wave" viewBox="0 0 1440 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40C240 0 480 0 720 20s480 20 720-10v30z" fill="currentColor"/></svg>
    <div class="container">
      ${API_MODE ? '' : `<div class="f-news">
        <div><h3>${t('foot.newsTitle')}</h3><p>${t('foot.newsSub')}</p></div>
        <form data-form="newsletter" novalidate><input type="email" name="email" placeholder="${esc(t('foot.newsPh'))}" aria-label="${esc(t('foot.newsPh'))}"><button class="btn btn-primary" type="submit">${t('foot.subscribe')}</button></form>
      </div>`}
      <div class="f-cols">
        <div class="f-about">
          <a class="logo" href="#/">${LOGO}<span>fanfei</span></a>
          <p>${t('foot.about')}</p>
          <ul class="f-contact">
            <li>${icon('call')}<a href="tel:${esc(c.phone.replace(/\s/g, ''))}"><span class="num">${esc(c.phone)}</span></a></li>
            <li>${icon('chat')}<a href="${waLink(t('wa.hello'))}" target="_blank" rel="noopener">${t('foot.whatsapp')}</a></li>
            <li>${icon('mail')}<a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>
            <li>${icon('mapPin')}<span>${esc(L(c.address))}</span></li>
          </ul>
          ${socials()}
        </div>
        <div><h4>${t('foot.shop')}</h4><ul>${CATS.map((x) => `<li><a href="#/category/${x.id}">${esc(L(x.name))}</a></li>`).join('')}</ul></div>
        <div><h4>${t('foot.help')}</h4><ul>
          <li><a href="#/faq">${t('page.faq')}</a></li>
          <li><a href="#/policies?s=shipping">${t('pol.shipping')}</a></li>
          <li><a href="#/policies?s=returns">${t('pol.returns')}</a></li>
          <li><a href="#/track">${t('page.track')}</a></li>
          <li><a href="#/contact">${t('page.contact')}</a></li>
        </ul></div>
        <div><h4>${t('foot.company')}</h4><ul>
          <li><a href="#/about">${t('page.about')}</a></li>
          ${API_MODE ? '' : `<li><a href="#/group">${t('nav.group')}</a></li>`}<li><a href="#/coupons">${t('nav.coupons')}</a></li>
          <li><a href="#/policies?s=privacy">${t('pol.privacy')}</a></li>
          <li><a href="#/policies?s=terms">${t('pol.terms')}</a></li>
        </ul></div>
      </div>
      <div class="f-bottom"><span>© ${new Date().getFullYear()} fanfei. ${t('foot.rights')}</span>${API_MODE ? '' : `<div class="f-pays">${PAYS.map(paychip).join('')}</div>`}</div>
    </div>`;
  }
  function renderShell() {
    renderTopbar(); renderHeader(); renderFooter(); renderBottomNav(); renderMenuDrawer();
    $('#totop').innerHTML = icon('arrowUp');
    $('#totop').setAttribute('aria-label', t('a11y.top'));
    updateCounts();
  }
  function markNav(path) {
    $$('[data-nav]').forEach((el) => {
      const n = el.dataset.nav;
      const on = n === '/' ? path === '/' : path === n || path.indexOf(n + '/') === 0;
      el.classList.toggle('active', on); el.classList.toggle('on', on);
    });
  }

  /* ---------------- Cart drawer ---------------- */
  function freeBar(sub) {
    const th = CFG.delivery.freeThreshold;
    const left = th - sub;
    const pct = Math.min(100, Math.round((sub / th) * 100));
    return `<div class="freebar">${left > 0 ? t('cart.freeLeft', { amount: money(left) }) : `${icon('check', 'i-sm')} ${t('cart.freeOk')}`}<div class="bar"><span style="width:${pct}%"></span></div></div>`;
  }
  function optsMeta(l) {
    const out = [];
    if (API_MODE && arr(l.specList).length) arr(l.specList).forEach((spec) => { if (spec.specName && spec.specValue) out.push(`${esc(spec.specName)}: <b>${esc(spec.specValue)}</b>`); });
    if (l.size) out.push(`${t('pd.size')}: <b>${esc(sizeLabel(l.size))}</b>`);
    if (l.color) { const c = colorObj(pById(l.id), l.color); if (c) out.push(`${t('pd.color')}: <b>${esc(L(c))}</b>`); }
    if (l.group) out.push(`<span style="color:#BE185D;font-weight:700">${t('group.badge')}</span>`);
    return out.map((s) => `<span>${s}</span>`).join('');
  }
  function qtyCtl(l) {
    const p = pById(l.id);
    const k = esc(l.key);
    return `<div class="qty sm"><button type="button" data-act="qty" data-key="${k}" data-d="-1" aria-label="${t('cart.decrease')}">${icon(l.qty <= 1 ? 'trash' : 'minus', 'i-sm')}</button><span>${l.qty}</span><button type="button" data-act="qty" data-key="${k}" data-d="1" ${l.qty >= maxQty(p) ? 'disabled' : ''} aria-label="${t('cart.increase')}">${icon('plus', 'i-sm')}</button></div>`;
  }
  function cartLineHTML(l) {
    const p = l.p, name = L(p.name);
    return `<div class="cart-line">
      <a class="cl-img" href="#/product/${p.id}">${img(p.img, 160, 160, name)}</a>
      <div>
        <div class="cl-top">${API_MODE ? `<label class="check"><input type="checkbox" data-cart-check="${esc(l.skuId)}" ${l.checked ? 'checked' : ''} aria-label="Select ${esc(name)}"></label>` : ''}<a class="cl-name" href="#/product/${p.id}">${esc(name)}</a><button class="cl-rm" type="button" data-act="rm" data-key="${esc(l.key)}" aria-label="${t('cart.remove')}">${icon('trash')}</button></div>
        <div class="cl-meta">${optsMeta(l)}</div>
        <div class="cl-bottom">${qtyCtl(l)}<span class="cl-price">${money(linePrice(l) * l.qty)}</span></div>
      </div></div>`;
  }
  function renderCartDrawer() {
    const lines = cartLines(), sub = subtotal();
    const backendTotals = obj(S.backendCart && S.backendCart.priceDetailVO);
    const checkedLines = API_MODE ? S.cart.filter((line) => line.checked !== false) : lines;
    const drawerSubtotal = API_MODE ? Number(backendTotals.originalPrice || sub) : sub;
    $('#cart-drawer').innerHTML = `
      <div class="drawer-head"><h3>${icon('cart')}${t('cart.title')} <span class="muted">(${cartCount()})</span></h3><button class="icon-btn" type="button" data-act="close" aria-label="${t('common.close')}">${icon('x')}</button></div>
      ${lines.length ? `
        <div class="drawer-body">${API_MODE ? '' : freeBar(sub)}${lines.map(cartLineHTML).join('')}</div>
        <div class="drawer-foot">
          <div class="sum-row total" style="border:0;margin:0;padding:0"><span>${t('sum.subtotalShort')}</span><b>${money(drawerSubtotal)}</b></div>
          ${API_MODE ? `<small class="muted">${checkedLines.length ? apiCopy('Delivery and final totals are calculated at checkout.', 'يتم حساب التوصيل والإجمالي النهائي عند إتمام الشراء.') : apiCopy('Select at least one item to continue.', 'حدد منتجاً واحداً على الأقل للمتابعة.')}</small>` : `<small class="muted">${t('cart.shipNote')}</small>`}
          <a class="btn btn-primary btn-lg btn-block ${API_MODE && !checkedLines.length ? 'disabled' : ''}" href="#/checkout" ${API_MODE && !checkedLines.length ? 'aria-disabled="true"' : ''}>${icon('lock')}${t('cart.checkout')}</a>
          <a class="btn btn-outline btn-block" href="#/cart">${t('cart.viewCart')}</a>
        </div>` : `
        <div class="drawer-body"><div class="empty" style="box-shadow:none;padding:40px 10px">
          <div class="empty-ico">${icon('cart')}</div><h2>${t('cart.emptyTitle')}</h2><p>${t('cart.emptySub')}</p>
          <div class="btns"><a class="btn btn-primary" href="#/deals">${t('cart.startShopping')}</a></div>
        </div></div>`}`;
  }

  /* ---------------- Components ---------------- */
  function card(p, o) {
    o = o || {};
    const name = L(p.name), d = API_MODE ? (p.tags.indexOf('flash') >= 0 ? off(p) : 0) : off(p), inWish = S.wish.indexOf(p.id) >= 0;
    let tag = '';
    if (!o.noTag) {
      if (p.tags.indexOf('winning') >= 0) tag = `<span class="badge-tag win">${icon('trophy')}${t('tag.winning')}</span>`;
      else if (p.tags.indexOf('new') >= 0) tag = `<span class="badge-tag new">${icon('sparkles')}${t('tag.new')}</span>`;
      else if (p.group) tag = `<span class="badge-tag group">${icon('users')}${t('tag.group')}</span>`;
    }
    const claimed = 52 + (p.sold % 41);
    return `<article class="pcard reveal" style="--d:${(o.i || 0) % 8}">
      <a class="pcard-media" href="#/product/${p.id}" aria-label="${esc(name)}">
        ${o.rank ? `<span class="rank r${o.rank}">${o.rank}</span>` : ''}
        ${d ? `<span class="badge-off">-${d}%</span>` : ''}
        ${img(p.img, 400, 400, name)}
        ${tag}
      </a>
      <button class="pcard-wish ${inWish ? 'on' : ''}" type="button" data-act="wish" data-id="${p.id}" data-sku-id="${esc(p.skuId || '')}" aria-label="${t('wish.toggle')}" aria-pressed="${inWish}">${icon('heart')}</button>
      <div class="pcard-body">
        <div class="pcard-brand">${esc(p.brand)}</div>
        <a class="pcard-title" href="#/product/${p.id}">${esc(name)}</a>
        ${ratingHTML(p)}
        ${o.sold ? `<div class="sold">${icon('flame')}${t('card.sold', { n: nf.format(p.sold) })}</div>` : ''}
        ${o.stock ? `<div class="sold">${t('card.claimed', { n: claimed })}</div><div class="stockbar"><span style="width:${claimed}%"></span></div>` : ''}
        <div class="price-row">
          <div class="price"><b>${money(p.price)}</b>${d ? `<s>${money(p.old)}</s>` : ''}</div>
          <button class="btn-cart" type="button" data-act="${API_MODE || needsOpts(p) ? 'quick' : 'add'}" data-id="${p.id}" aria-label="${t('card.add')}">${icon('cartPlus')}</button>
        </div>
      </div>
    </article>`;
  }
  let rowSeq = 0;
  function row(list, o) {
    const id = 'row' + (++rowSeq);
    return `<div class="row-wrap">
      <button class="arrow-btn row-arrow prev" type="button" data-act="row" data-dir="-1" data-target="${id}" aria-label="${t('a11y.prev')}">${icon('chevL', 'flip')}</button>
      <div class="row" id="${id}">${list.map((p, i) => card(p, Object.assign({}, o, { i }))).join('')}</div>
      <button class="arrow-btn row-arrow next" type="button" data-act="row" data-dir="1" data-target="${id}" aria-label="${t('a11y.next')}">${icon('chevR', 'flip')}</button>
    </div>`;
  }
  function secHead(title, ico, link, sub) {
    return `<div class="sec-head reveal"><div><h2 class="sec-title">${ico ? icon(ico) : ''}${title}</h2>${sub ? `<p class="sec-sub">${sub}</p>` : ''}</div>${link ? `<a class="link" href="${link}">${t('common.viewAll')}${icon('arrowR', 'flip')}</a>` : ''}</div>`;
  }
  function crumbs(items) {
    return `<nav class="crumbs" aria-label="${t('a11y.breadcrumb')}">${items.map((it, i) => (i < items.length - 1 ? `<a href="${it[1]}">${esc(it[0])}</a>${icon('chevR', 'flip')}` : `<span>${esc(it[0])}</span>`)).join('')}</nav>`;
  }
  function emptyState(ico, title, sub, btns) {
    return `<div class="empty reveal"><div class="empty-ico">${icon(ico)}</div><h2>${title}</h2><p>${sub}</p><div class="btns">${(btns || []).map((b) => `<a class="btn ${b[2] || 'btn-primary'}" href="${b[0]}">${b[1]}</a>`).join('')}</div></div>`;
  }
  function countdownHTML(id) {
    const u = (k, lbl) => `<div class="u"><b data-u="${k}">00</b><small>${lbl}</small></div>`;
    return `<div class="cd" id="${id}" role="timer" aria-label="${t('cd.aria')}">${u('h', t('cd.h'))}<i>:</i>${u('m', t('cd.m'))}<i>:</i>${u('s', t('cd.s'))}</div>`;
  }
  function startCountdown(id) {
    const el = $('#' + id);
    if (!el) return;
    const tick = () => {
      const now = new Date(), end = new Date(now);
      end.setHours(24, 0, 0, 0);
      const diff = Math.max(0, Math.floor((end - now) / 1000));
      [['h', Math.floor(diff / 3600)], ['m', Math.floor((diff % 3600) / 60)], ['s', diff % 60]].forEach(([k, v]) => {
        const b = el.querySelector(`[data-u="${k}"]`);
        const s = String(v).padStart(2, '0');
        if (b && b.textContent !== s) { b.textContent = s; b.classList.remove('t'); void b.offsetWidth; b.classList.add('t'); }
      });
    };
    tick();
    timers.push(setInterval(tick, 1000));
  }
  function stateCityFields(c, prefix) {
    c = c || {};
    return `
      <div class="field"><label for="${prefix}-state">${t('loc.state')}</label>
        <select class="input" id="${prefix}-state" name="state" data-state-select><option value="">${t('loc.selectState')}</option>${STATES.map((s) => `<option value="${s.id}" ${c.state === s.id ? 'selected' : ''}>${esc(L(s.name))}</option>`).join('')}</select>
        <span class="msg">${t('err.state')}</span></div>
      <div class="field"><label for="${prefix}-city">${t('loc.city')}</label>
        <select class="input" id="${prefix}-city" name="city" data-city-select ${c.state ? '' : 'disabled'}>${cityOptions(c.state, c.city)}</select>
        <span class="msg">${t('err.city')}</span></div>
      <div class="field full" data-other-wrap ${c.city === '__other' ? '' : 'hidden'}><label for="${prefix}-other">${t('loc.otherLabel')}</label>
        <input class="input" id="${prefix}-other" name="other" value="${esc(c.other || '')}" placeholder="${esc(t('loc.otherPh'))}">
        <span class="msg">${t('err.other')}</span></div>`;
  }
  function cityOptions(stateId, sel) {
    const st = SMAP[stateId];
    if (!st) return `<option value="">${t('loc.selectStateFirst')}</option>`;
    return `<option value="">${t('loc.selectCity')}</option>` + st.cities.map((c) => `<option value="${esc(c[0])}" ${sel === c[0] ? 'selected' : ''}>${esc(isAr() ? c[1] : c[0])}</option>`).join('') + `<option value="__other" ${sel === '__other' ? 'selected' : ''}>${t('loc.other')}</option>`;
  }
  function onStateChange(sel) {
    const form = sel.form || sel.closest('form');
    const city = form.querySelector('[data-city-select]');
    city.innerHTML = cityOptions(sel.value, '');
    city.disabled = !sel.value;
    const ow = form.querySelector('[data-other-wrap]'); if (ow) ow.hidden = true;
    if (form.id === 'co-form') { renderCoDelivery(); renderCoSummary(); }
  }
  function onCityChange(sel) {
    const form = sel.form || sel.closest('form');
    const ow = form.querySelector('[data-other-wrap]');
    if (ow) { ow.hidden = sel.value !== '__other'; if (!ow.hidden) setTimeout(() => ow.querySelector('input').focus(), 50); }
  }
  function openLocModal() {
    openModal(`<div class="modal-head"><h3>${t('loc.title')}</h3></div><div class="modal-body"><p class="muted" style="margin-bottom:16px">${t('loc.sub')}</p><form data-form="loc" novalidate>${stateCityFields(S.loc || {}, 'loc')}<button class="btn btn-primary btn-block btn-lg" type="submit">${icon('mapPin')}${t('loc.save')}</button></form></div>`);
  }

  /* ---------------- Form helpers ---------------- */
  function setErr(form, name, msg) {
    const f = form.querySelector(`[name="${name}"]`);
    const field = f && f.closest('.field');
    if (!field) return;
    field.classList.add('err');
    const m = field.querySelector('.msg');
    if (m && msg) m.textContent = msg;
  }
  const clearErrs = (form) => $$('.field.err', form).forEach((f) => f.classList.remove('err'));
  function focusFirstErr(form) {
    const f = form.querySelector('.field.err');
    if (!f) return false;
    f.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const i = f.querySelector('input,select,textarea');
    if (i) setTimeout(() => i.focus({ preventScroll: true }), 350);
    return true;
  }
  const pwField = (name, label, id, auto) => `<div class="field"><label for="${id}">${label}</label><div class="pw"><input class="input" type="password" id="${id}" name="${name}" autocomplete="${auto}"><button type="button" data-act="pw" aria-label="${t('auth.showPw')}">${icon('eye')}</button></div><span class="msg"></span></div>`;

  /* ---------------- Pages: Home ---------------- */
  function slides() {
    return [
      { cls: 'slide-light', bg: '#FFF1E2', img: 'assets/img/hero-sudan.jpg', pos: '28% center',
        kicker: `${SUDAN_FLAG}${t('hero.s1.kicker')}`,
        title: `<span style="display:block">fanfei</span><em>${t('hero.s1.title')}</em>`, swoosh: true,
        sub: t('hero.s1.sub'), cta: [['#/winning', t('hero.shopNow'), 'btn-primary'], ['#/deals', t('nav.deals'), 'btn-outline']] },
      { cls: 'slide-dark', bg: '#101B3B', fg: '#fff', img: '1496181133206-80ce9b88a853',
        kicker: `${icon('laptop', 'i-sm')}${t('hero.s2.kicker')}`, title: `${t('hero.s2.title')}<em>${t('hero.s2.em')}</em>`,
        sub: t('hero.s2.sub'), cta: [['#/category/electronics', t('hero.shopNow'), 'btn-primary']], burst: 35 },
      { cls: 'slide-color', bg: '#EE6A1C', fg: '#fff', img: '1483985988355-763728e1935b',
        kicker: `${icon('shirt', 'i-sm')}${t('hero.s3.kicker')}`, title: `${t('hero.s3.title')}<em>${t('hero.s3.em')}</em>`,
        sub: t('hero.s3.sub'), cta: [['#/category/fashion', t('hero.shopNow'), 'btn-white']] },
      { cls: 'slide-color', bg: '#0B7C78', fg: '#fff', img: '1586023492125-27b2c045efd7',
        kicker: `${icon('sofa', 'i-sm')}${t('hero.s4.kicker')}`, title: `${t('hero.s4.title')}<em>${t('hero.s4.em')}</em>`,
        sub: t('hero.s4.sub'), cta: [['#/category/home', t('hero.shopNow'), 'btn-white']] }
    ];
  }
  function heroHTML() {
    const sl = slides();
    return `<section class="hero" id="hero" aria-roledescription="carousel" aria-label="${t('hero.aria')}">
      <div class="hero-track" id="hero-track">${sl.map((s, i) => `
        <div class="slide ${s.cls} ${i === 0 ? 'active' : ''}" style="--sbg:${s.bg};${s.fg ? `--sfg:${s.fg}` : ''}" aria-hidden="${i !== 0}">
          <div class="slide-text">
            <span class="slide-kicker">${s.kicker}</span>
            <h2 class="slide-title">${s.title}</h2>
            <p class="slide-sub">${s.sub}</p>
            <div class="slide-cta">${s.cta.map((c) => `<a class="btn ${c[2]} btn-lg" href="${c[0]}" ${i ? 'tabindex="-1"' : ''}>${c[1]}${icon('arrowR', 'flip')}</a>`).join('')}</div>
          </div>
          <div class="slide-media" style="--pos:${s.pos || 'center'}">${img(s.img, 900, 440, '', i === 0)}</div>
          ${s.burst ? `<div class="burst" aria-hidden="true"><div><span>${t('hero.upTo')}</span><b>${s.burst}%</b><span>${t('hero.off')}</span></div></div>` : ''}
        </div>`).join('')}
      </div>
      <button class="hero-arrow prev" type="button" data-act="hero" data-dir="-1" aria-label="${t('a11y.prev')}">${icon('chevL', 'flip')}</button>
      <button class="hero-arrow next" type="button" data-act="hero" data-dir="1" aria-label="${t('a11y.next')}">${icon('chevR', 'flip')}</button>
      <div class="hero-dots">${sl.map((s, i) => `<button type="button" data-act="hero-go" data-i="${i}" class="${i === 0 ? 'on' : ''}" aria-label="${t('hero.slide', { n: i + 1 })}"></button>`).join('')}</div>
    </section>`;
  }
  let heroI = 0, heroTimer = null;
  function heroGo(i) {
    const track = $('#hero-track');
    if (!track) return;
    const n = track.children.length;
    heroI = (i + n) % n;
    track.style.transform = `translateX(${(isAr() ? 1 : -1) * heroI * 100}%)`;
    Array.from(track.children).forEach((s, k) => {
      s.classList.toggle('active', k === heroI);
      s.setAttribute('aria-hidden', String(k !== heroI));
      $$('a', s).forEach((a) => { if (k === heroI) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1'); });
    });
    $$('.hero-dots button').forEach((b, k) => b.classList.toggle('on', k === heroI));
  }
  function heroStart() {
    if (heroTimer) clearInterval(heroTimer);
    heroTimer = setInterval(() => heroGo(heroI + 1), 6000);
    timers.push(heroTimer);
  }
  function bindHero() {
    const hero = $('#hero');
    if (!hero) return;
    heroI = 0; heroGo(0); heroStart();
    hero.addEventListener('mouseenter', () => clearInterval(heroTimer));
    hero.addEventListener('mouseleave', heroStart);
    let x0 = null;
    hero.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 45) { heroGo(heroI + ((dx < 0) !== isAr() ? 1 : -1)); heroStart(); }
    }, { passive: true });
  }
  function trustHTML() {
    const it = [['truck', 'trust.delivery'], ['shield', 'trust.secure'], ['refresh', 'trust.returns'], ['headphones', 'trust.support']];
    return `<div class="trust reveal">${it.map(([i, k]) => `<div class="trust-item"><span class="trust-ico">${icon(i)}</span><div><b>${t(k)}</b><small>${t(k + 'Sub')}</small></div></div>`).join('')}</div>`;
  }
  function quickHTML() {
    const it = [
      ['#/deals', 'zap', 'nav.deals', 'quick.deals', '#FFE4E1', '#C2410C'],
      ['#/winning', 'trophy', 'nav.winning', 'quick.winning', '#FEF3C7', '#92400E'],
      ['#/group', 'users', 'nav.group', 'quick.group', '#FCE7F3', '#9D174D'],
      ['#/coupons', 'ticket', 'nav.coupons', 'quick.coupons', '#EDE9FE', '#5B21B6'],
      ['#/trending', 'flame', 'nav.trending', 'quick.trending', '#E0F2F1', '#0B5F5C']
    ];
    return `<div class="quick">${it.map((x, i) => `<a class="qpill reveal" style="--qbg:${x[4]};--qfg:${x[5]};--d:${i}" href="${x[0]}"><span class="q-ico">${icon(x[1])}</span><span>${t(x[2])}<small>${t(x[3])}</small></span></a>`).join('')}</div>`;
  }
  function catCard(c, i) {
    const n = PRODUCTS.filter((p) => p.cat === c.id).length;
    return `<a class="catcard reveal" style="--c1:${c.c1};--c2:${c.c2};--d:${i}" href="#/category/${c.id}">${img(c.img, 360, 220, '')}<span class="cat-ico">${icon(c.icon, 'i-lg')}</span><div><h3>${esc(L(c.name))}</h3><small>${pl('pl.product', n)}</small></div><span class="go">${icon('chevR', 'flip')}</span></a>`;
  }
  function gbCard(p, i) {
    const g = p.group, joined = groupJoined(p), name = L(p.name), full = joined >= g.need;
    const colors = ['#F472B6', '#A78BFA', '#60A5FA', '#34D399', '#FBBF24'];
    return `<div class="gbcard reveal" style="--d:${i}">
      <a class="gb-img" href="#/product/${p.id}">${img(p.img, 260, 260, name)}</a>
      <div class="gb-body">
        <h4><a href="#/product/${p.id}">${esc(name)}</a></h4>
        <div class="gb-price"><b>${money(g.price)}</b><s>${money(p.price)}</s></div>
        <div class="gb-progress"><span class="gb-avatars">${Array.from({ length: joined }, (_, k) => `<span style="background:${colors[k % 5]}">${esc((DATA.reviewers[(k + i) % DATA.reviewers.length][isAr() ? 1 : 0] || '').charAt(0))}</span>`).join('')}</span>${full ? t('group.full') : t('group.joined', { a: joined, b: g.need })}</div>
        <div class="gb-bar"><span style="width:${(joined / g.need) * 100}%"></span></div>
        <button class="btn btn-sm btn-group" type="button" data-act="group" data-id="${p.id}">${icon('users', 'i-sm')}${S.groups[p.id] ? t('group.joinedBtn') : t('group.join')}</button>
      </div></div>`;
  }
  const COUPON_STYLES = [['#FFF7E6', '#F59E0B', '#B45309'], ['#FDF2F8', '#F472B6', '#BE185D'], ['#ECFDF5', '#34D399', '#047857']];
  function couponsHTML() {
    return Object.keys(CFG.coupons).map((code, i) => {
      const c = CFG.coupons[code], s = COUPON_STYLES[i % 3];
      return `<div class="coupon reveal" style="--cbg:${s[0]};--cbd:${s[1]};--cfg:${s[2]};--d:${i}"><span class="c-ico">${icon(c.type === 'freeship' ? 'truck' : 'percent')}</span><div><b>${esc(L(c.label))}</b><code>${esc(code)}</code></div><button class="btn btn-sm btn-white" type="button" data-act="use-coupon" data-code="${esc(code)}">${S.coupon === code ? icon('check', 'i-sm') + t('coupon.selected') : t('coupon.use')}</button></div>`;
    }).join('');
  }
  function promoDuo() {
    return `<div class="promo-duo">
      <div class="promo teal reveal">${img('1607082348824-0a96f2a4b9da', 420, 280, '')}<h3>${t('promo.payTitle')}</h3><p>${t('promo.paySub')}</p><div class="paychips">${PAYS.filter((p) => p.type === 'transfer').map(paychip).join('')}</div></div>
      <div class="promo orange reveal" style="--d:1">${img('1577705998148-6da4f3963bc8', 420, 280, '')}<h3>${t('promo.shipTitle', { amount: money(CFG.delivery.freeThreshold) })}</h3><p>${t('promo.shipSub')}</p><div><a class="btn btn-white" href="#/deals">${t('hero.shopNow')}${icon('arrowR', 'flip')}</a></div></div>
    </div>`;
  }
  const payStrip = () => `<div class="paystrip reveal"><div><h3>${t('pay.title')}</h3><p class="muted">${t('pay.sub')}</p></div><div class="paychips">${PAYS.map(paychip).join('')}</div></div>`;

  function pageHome() {
    if (API_MODE) {
      const products = PRODUCTS.slice(0, 20);
      return {
        title: t('meta.home'),
        html: `<div class="container">
          <section class="section"><div class="sec-head"><div><span style="font-size:11px;font-weight:700;letter-spacing:.16em;color:var(--muted)">FANFEI MARKETPLACE</span><h1 class="sec-title">${apiCopy('Shop the catalog', 'تسوّق من الكتالوج')}</h1><p class="muted">${apiCopy('Products, prices and categories are loaded from the marketplace backend.', 'المنتجات والأسعار والفئات محمّلة من خادم السوق.')}</p></div></div><div class="cats">${CATS.map(catCard).join('')}</div></section>
          <section class="section">${secHead(apiCopy('Available products', 'المنتجات المتاحة'), 'grid')}${products.length ? `<div class="grid g5">${products.map((product, i) => card(product, { i })).join('')}</div>` : `<div class="empty"><h2>${apiCopy('No products returned', 'لم يتم إرجاع منتجات')}</h2><p>${apiCopy('Check the backend catalog and API connection.', 'تحقق من كتالوج الخادم والاتصال بواجهة API.')}</p></div>`}</section>
        </div>`
      };
    }
    const flash = PRODUCTS.filter((p) => p.tags.indexOf('flash') >= 0);
    const winning = PRODUCTS.filter((p) => p.tags.indexOf('winning') >= 0).sort((a, b) => b.sold - a.sold).slice(0, 10);
    const trending = PRODUCTS.filter((p) => p.tags.indexOf('trending') >= 0);
    const top = PRODUCTS.slice().sort((a, b) => b.rating - a.rating || b.reviews - a.reviews).slice(0, 10);
    const fresh = PRODUCTS.filter((p) => p.tags.indexOf('new') >= 0);
    const groups = PRODUCTS.filter((p) => p.group).slice(0, 6);
    const recent = S.recent.map(pById).filter(Boolean).slice(0, 10);
    return {
      title: t('meta.home'),
      html: `<div class="container">
        ${heroHTML()}
        ${trustHTML()}
        ${quickHTML()}
        ${flash.length ? `<section class="section"><div class="flash reveal">
          <div class="flash-head"><h2>${icon('zap')}${t('home.flash')}</h2><p>${t('home.flashSub')}</p>${countdownHTML('cd-home')}<a class="link" href="#/deals">${t('common.viewAll')}${icon('arrowR', 'flip')}</a>${FLASHWAVE}</div>
          <div class="flash-body">${row(flash, { stock: true })}</div>
        </div></section>` : ''}
        <section class="section">${secHead(t('home.categories'))}<div class="cats">${CATS.map(catCard).join('')}</div></section>
        ${winning.length ? `<section class="section">${secHead(t('home.winning'), 'trophy', '#/winning', t('home.winningSub'))}<div class="grid g5">${winning.map((p, i) => card(p, { rank: i + 1, sold: true, i, noTag: true })).join('')}</div></section>` : ''}
        ${API_MODE ? '' : `<section class="section">${promoDuo()}</section>`}
        ${groups.length ? `<section class="section">${secHead(t('nav.group'), 'users', '#/group', t('home.groupSub'))}<div class="gb-grid">${groups.map(gbCard).join('')}</div></section>` : ''}
        ${API_MODE ? '' : `<section class="section">${secHead(t('nav.coupons'), 'ticket', '#/coupons', t('home.couponsSub'))}<div class="coupons">${couponsHTML()}</div></section>`}
        ${trending.length ? `<section class="section">${secHead(t('nav.trending'), 'flame', '#/trending', t('home.trendingSub'))}${row(trending)}</section>` : ''}
        ${top.length ? `<section class="section">${secHead(t('home.topSellers'), 'star', '#/top', t('home.topSub'))}<div class="grid g5">${top.map((p, i) => card(p, { i })).join('')}</div></section>` : ''}
        ${fresh.length ? `<section class="section">${secHead(t('nav.new'), 'sparkles', '#/new', t('home.newSub'))}${row(fresh)}</section>` : ''}
        ${recent.length ? `<section class="section">${secHead(t('home.recent'), 'clock')}${row(recent)}</section>` : ''}
        ${API_MODE ? '' : `<section class="section">${payStrip()}</section>`}
      </div>`,
      after: () => { bindHero(); startCountdown('cd-home'); }
    };
  }

  /* ---------------- Pages: Listing (category, search, deals…) ---------------- */
  const PRICE_RANGES = [[0, 10000], [10000, 50000], [50000, 200000], [200000, 500000], [500000, Infinity]];
  const LISTS = {
    deals: { key: 'nav.deals', sub: 'list.dealsSub', icon: 'zap', c1: '#E2620C', c2: '#FF7A59', img: '1607083206869-4c7672e72a8a',
      filter: (p) => API_MODE ? p.tags.indexOf('flash') >= 0 : p.tags.indexOf('flash') >= 0 || off(p) >= 33, sort: (a, b) => off(b) - off(a) },
    winning: { key: 'nav.winning', sub: 'list.winningSub', icon: 'trophy', c1: '#B45309', c2: '#F59E0B', img: '1441986300917-64674bd600d8',
      filter: (p) => p.tags.indexOf('winning') >= 0, sort: (a, b) => b.sold - a.sold, rank: true },
    new: { key: 'nav.new', sub: 'list.newSub', icon: 'sparkles', c1: '#0B7C78', c2: '#2DD4BF', img: '1472851294608-062f824d29cc',
      filter: (p) => p.tags.indexOf('new') >= 0 },
    trending: { key: 'nav.trending', sub: 'list.trendingSub', icon: 'flame', c1: '#C2410C', c2: '#FB923C', img: '1483985988355-763728e1935b',
      filter: (p) => p.tags.indexOf('trending') >= 0, sort: (a, b) => b.sold - a.sold },
    top: { key: 'home.topSellers', sub: 'list.topSub', icon: 'star', c1: '#1E3A8A', c2: '#60A5FA', img: '1607082348824-0a96f2a4b9da',
      filter: (p) => p.rating >= 4.6, sort: (a, b) => b.rating - a.rating || b.reviews - a.reviews }
  };
  const SORTS = {
    rec: null,
    popular: (a, b) => b.sold - a.sold,
    priceAsc: (a, b) => a.price - b.price,
    priceDesc: (a, b) => b.price - a.price,
    rating: (a, b) => ratingOf(b).avg - ratingOf(a).avg || b.reviews - a.reviews,
    discount: (a, b) => off(b) - off(a)
  };
  let LF = null;
  function priceLabel(i) {
    const r = PRICE_RANGES[i];
    if (r[0] === 0) return t('f.under', { amount: money(r[1]) });
    if (r[1] === Infinity) return t('f.over', { amount: money(r[0]) });
    return `${money(r[0])} – ${money(r[1])}`;
  }
  function filtersHTML(base) {
    const brands = Array.from(new Set(base.map((p) => p.brand))).sort();
    const ranges = PRICE_RANGES.map((r, i) => ({ i, n: base.filter((p) => p.price >= r[0] && p.price < r[1]).length })).filter((x) => x.n);
    const radio = (name, val, label, checked) => `<label class="check"><input type="radio" name="${name}" value="${val}" data-filter ${checked ? 'checked' : ''}><span>${label}</span></label>`;
    return `<div class="filters-head"><h3>${icon('filter')}${t('f.title')}</h3><button class="btn btn-ghost" type="button" data-act="filters-reset">${t('f.reset')}</button></div>
      <div class="fgroup"><h4>${t('f.price')}</h4>${radio('f-price', '', t('f.any'), LF.price === '')}${ranges.map((x) => radio('f-price', x.i, `${priceLabel(x.i)} <span class="muted">(${x.n})</span>`, LF.price === String(x.i))).join('')}</div>
      <div class="fgroup"><h4>${t('f.rating')}</h4>${radio('f-rating', '', t('f.any'), !LF.rating)}${['4.5', '4'].map((v) => radio('f-rating', v, `${stars(Number(v))} <span>${t('f.andUp', { r: v })}</span>`, LF.rating === v)).join('')}</div>
      ${brands.length > 1 ? `<div class="fgroup"><h4>${t('f.brand')}</h4>${brands.map((b) => `<label class="check"><input type="checkbox" name="f-brand" value="${esc(b)}" data-filter ${LF.brands.indexOf(b) >= 0 ? 'checked' : ''}><span>${esc(b)}</span></label>`).join('')}</div>` : ''}
      <div class="fgroup"><h4>${t('f.offers')}</h4><label class="check"><input type="checkbox" name="f-sale" value="1" data-filter ${LF.sale ? 'checked' : ''}><span>${t('f.bigDeals')}</span></label></div>`;
  }
  function filteredList() {
    let list = LF.base.filter((p) => {
      if (LF.price !== '') { const r = PRICE_RANGES[Number(LF.price)]; if (r && (p.price < r[0] || p.price >= r[1])) return false; }
      if (LF.rating && ratingOf(p).avg < Number(LF.rating)) return false;
      if (LF.brands.length && LF.brands.indexOf(p.brand) < 0) return false;
      if (LF.sale && off(p) < 30) return false;
      return true;
    });
    if (SORTS[LF.sort]) list = list.slice().sort(SORTS[LF.sort]);
    return list;
  }
  function readFilters() {
    const root = $('#filters');
    if (!root || !LF) return;
    const pr = root.querySelector('[name="f-price"]:checked');
    const rt = root.querySelector('[name="f-rating"]:checked');
    LF.price = pr ? pr.value : '';
    LF.rating = rt ? rt.value : '';
    LF.brands = $$('[name="f-brand"]:checked', root).map((i) => i.value);
    LF.sale = !!root.querySelector('[name="f-sale"]:checked');
    applyFilters();
  }
  function applyFilters() {
    if (!LF || !$('#results')) return;
    const list = filteredList();
    const showRank = LF.rank && LF.sort === 'rec';
    $('#results').innerHTML = list.length
      ? `<div class="grid">${list.map((p, i) => card(p, { i, rank: showRank ? i + 1 : 0, sold: showRank, noTag: showRank })).join('')}</div>`
      : `<div class="empty"><div class="empty-ico">${icon('search')}</div><h2>${t('f.noneTitle')}</h2><p>${t('f.noneSub')}</p><div class="btns"><button class="btn btn-primary" type="button" data-act="filters-reset">${t('f.reset')}</button><a class="btn btn-outline" href="#/">${t('common.backHome')}</a></div></div>`;
    $('#count-txt').textContent = pl('pl.result', list.length);
    const fs = $('#f-show'); if (fs) fs.textContent = t('f.show', { n: list.length });
    const chips = [];
    if (LF.price !== '') chips.push(['price', priceLabel(Number(LF.price))]);
    if (LF.rating) chips.push(['rating', t('f.andUp', { r: LF.rating }) + ' ★']);
    LF.brands.forEach((b) => chips.push(['brand:' + b, esc(b)]));
    if (LF.sale) chips.push(['sale', t('f.bigDeals')]);
    $('#chips').innerHTML = chips.map((c) => `<button class="chip chip-btn" type="button" data-act="chip-rm" data-k="${esc(c[0])}">${c[1]}${icon('x')}</button>`).join('');
    const qs = new URLSearchParams();
    if (LF.q) qs.set('q', LF.q);
    if (LF.sort !== 'rec') qs.set('sort', LF.sort);
    if (LF.price !== '') qs.set('price', LF.price);
    if (LF.rating) qs.set('rating', LF.rating);
    if (LF.brands.length) qs.set('brand', LF.brands.join(','));
    if (LF.sale) qs.set('sale', '1');
    const s = qs.toString();
    try { history.replaceState(null, '', '#' + cur.path + (s ? '?' + s : '')); } catch (e) { /* ignore */ }
    observeReveal();
  }
  function pageListing(kind, arg, q) {
    let base, head, trail, title;
    if (kind === 'category') {
      const c = CMAP[arg];
      if (!c) return pageNotFound();
      base = PRODUCTS.filter((p) => p.cat === c.id);
      title = L(c.name);
      head = { title, sub: L(c.tagline), icon: c.icon, c1: c.c1, c2: c.c2, img: c.img };
      trail = [[t('nav.home'), '#/'], [title]];
    } else if (kind === 'search') {
      const qq = (q.get('q') || '').trim();
      base = searchProducts(qq);
      title = qq ? t('search.resultsFor', { q: esc(qq) }) : t('search.all');
      head = { title, sub: qq ? t('search.sub') : t('search.allSub'), icon: 'search', c1: '#15171D', c2: '#4B5163', img: '1441986300917-64674bd600d8' };
      trail = [[t('nav.home'), '#/'], [t('search.crumb')]];
    } else {
      const d = LISTS[kind];
      base = PRODUCTS.filter(d.filter);
      if (d.sort) base.sort(d.sort);
      title = t(d.key);
      head = { title, sub: t(d.sub), icon: d.icon, c1: d.c1, c2: d.c2, img: d.img };
      trail = [[t('nav.home'), '#/'], [title]];
    }
    const sortQ = q.get('sort');
    LF = {
      base, kind, q: kind === 'search' ? (q.get('q') || '').trim() : '',
      sort: SORTS.hasOwnProperty(sortQ) ? sortQ : 'rec',
      price: /^[0-4]$/.test(q.get('price') || '') ? q.get('price') : '',
      rating: ['4.5', '4'].indexOf(q.get('rating')) >= 0 ? q.get('rating') : '',
      brands: (q.get('brand') || '').split(',').filter(Boolean),
      sale: q.get('sale') === '1',
      rank: !!(LISTS[kind] && LISTS[kind].rank)
    };
    const sortOpts = [['rec', 'sort.rec'], ['popular', 'sort.popular'], ['priceAsc', 'sort.priceAsc'], ['priceDesc', 'sort.priceDesc'], ['rating', 'sort.rating'], ['discount', 'sort.discount']];
    return {
      title: kind === 'search' ? t('search.crumb') : title,
      html: `<div class="container">
        ${crumbs(trail)}
        <div class="pagehead reveal in" style="--c1:${head.c1};--c2:${head.c2}">${img(head.img, 700, 300, '', true)}
          <div><h1><span class="ph-ico">${icon(head.icon)}</span>${head.title}</h1><p>${head.sub}</p></div>
          ${kind === 'deals' ? countdownHTML('cd-deals') : ''}
        </div>
        <div class="listing">
          <aside class="filters" id="filters" aria-label="${t('f.title')}">${filtersHTML(base)}</aside>
          <div class="filters-mobile-foot"><button class="btn btn-primary btn-block btn-lg" type="button" data-act="filters-close" id="f-show"></button></div>
          <div>
            <div class="toolbar">
              <span class="count-txt" id="count-txt"></span>
              <div class="toolbar-r">
                <button class="btn btn-outline btn-sm btn-filters" type="button" data-act="filters-open">${icon('filter', 'i-sm')}${t('f.title')}</button>
                <label class="sr" for="sort">${t('sort.label')}</label>
                <select class="sort" id="sort" data-sort>${sortOpts.map((o) => `<option value="${o[0]}" ${LF.sort === o[0] ? 'selected' : ''}>${t(o[1])}</option>`).join('')}</select>
              </div>
            </div>
            <div class="chips" id="chips"></div>
            <div id="results"></div>
          </div>
        </div>
      </div>`,
      after: () => { applyFilters(); if (!API_MODE && kind === 'deals') startCountdown('cd-deals'); }
    };
  }

  /* ---------------- Pages: Product ---------------- */
  const PICK = {};
  let pdTab = 'desc';
  function defaultPick(p, group) {
    const variants = arr(p.skuVariants);
    const sku = variants.find((item) => item.id === p.skuId) || variants.find((item) => item.stock > 0) || variants[0];
    const specValues = {};
    if (sku) sku.specList.forEach((spec) => { specValues[spec.specName] = spec.specValue; });
    return {
      id: p.id, size: defSize(p), color: defColor(p), qty: 1, group: !!group, specValues,
      skuId: sku ? sku.id : p.skuId, skuStock: sku ? sku.stock : Number(p.stock || 0),
      skuPrice: sku ? sku.price : Number(p.price || 0), skuOld: sku ? sku.old : Number(p.old || p.price || 0),
      validSku: Boolean(sku ? sku.id && sku.stock > 0 : p.skuId && Number(p.stock || 0) > 0)
    };
  }
  function skuSpecValue(sku, name) {
    const spec = sku.specList.find((item) => item.specName === name);
    return spec ? spec.specValue : '';
  }
  function skuStockText(st) {
    if (!API_MODE) return st.skuStock <= 15 ? t('pd.lowStock', { n: st.skuStock }) : t('pd.inStock');
    if (!st.validSku) return apiCopy('Out of stock', 'نفد المخزون');
    return st.skuStock <= 15 ? apiCopy(`Only ${st.skuStock} left`, `المتبقي ${st.skuStock} فقط`) : apiCopy('In stock', 'متوفر');
  }
  function optionsHTML(p, st) {
    let h = '';
    if (API_MODE && arr(p.skuSpecNames).length) {
      p.skuSpecNames.forEach((name) => {
        const values = Array.from(new Set(p.skuVariants.map((sku) => skuSpecValue(sku, name)).filter(Boolean)));
        const buttons = values.map((value) => {
          const available = p.skuVariants.some((sku) => sku.stock > 0 && skuSpecValue(sku, name) === value);
          const selected = st.specValues[name] === value;
          return `<button type="button" class="size ${selected ? 'on' : ''}" data-act="p-spec" data-spec="${esc(name)}" data-v="${esc(value)}" role="radio" aria-checked="${selected}" ${available ? '' : 'disabled'}>${esc(value)}</button>`;
        }).join('');
        h += `<div><div class="opt-label">${esc(name)}: <span data-lbl-spec="${esc(name)}">${esc(st.specValues[name] || '')}</span></div><div class="sizes" role="radiogroup" aria-label="${esc(name)}">${buttons}</div></div>`;
      });
      return h;
    }
    if (p.sizes && p.sizes.length) {
      h += `<div><div class="opt-label">${t('pd.size')}: <span data-lbl="size">${esc(sizeLabel(st.size))}</span></div><div class="sizes" role="radiogroup" aria-label="${t('pd.size')}">${p.sizes.map((s) => `<button type="button" class="size ${s === st.size ? 'on' : ''}" data-act="p-size" data-v="${esc(s)}" role="radio" aria-checked="${s === st.size}">${esc(sizeLabel(s))}</button>`).join('')}</div></div>`;
    }
    if (p.colors && p.colors.length) {
      h += `<div><div class="opt-label">${t('pd.color')}: <span data-lbl="color">${esc(L(colorObj(p, st.color)))}</span></div><div class="colors" role="radiogroup" aria-label="${t('pd.color')}">${p.colors.map((c) => `<button type="button" class="swatch ${c.en === st.color ? 'on' : ''}" style="--sw:${c.hex}" data-act="p-color" data-v="${esc(c.en)}" role="radio" aria-checked="${c.en === st.color}" title="${esc(L(c))}" aria-label="${esc(L(c))}"></button>`).join('')}</div></div>`;
    }
    return h;
  }
  const qtyBlock = (st, p) => `<div class="qty"><button type="button" data-act="p-qty" data-d="-1" ${st.qty <= 1 ? 'disabled' : ''} aria-label="${t('cart.decrease')}">${icon('minus')}</button><span data-qv>${st.qty}</span><button type="button" data-act="p-qty" data-d="1" ${st.qty >= selectedMaxQty(st, p) || (API_MODE && !st.validSku) ? 'disabled' : ''} aria-label="${t('cart.increase')}">${icon('plus')}</button></div>`;
  function distribution(avg) {
    const w = [1, 2, 3, 4, 5].map((k) => Math.exp(-Math.pow(k - avg, 2) / 0.7) + 0.015);
    const s = w.reduce((a, b) => a + b, 0);
    return w.map((x) => Math.round((x / s) * 100));
  }
  function sampleReviews(p) {
    if (API_MODE) return [];
    const seed = p.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const texts = DATA.reviewTexts.filter((x) => (p.rating >= 4.7 ? x.r >= 4 : true));
    const out = [];
    for (let k = 0; k < 4; k++) {
      const tx = texts[(seed + k * 3) % texts.length];
      const rv = DATA.reviewers[(seed + k * 5) % DATA.reviewers.length];
      out.push({ name: isAr() ? rv[1] : rv[0], rating: tx.r, text: L(tx), days: ((seed * (k + 1)) % 50) + 2 + k * 3, verified: true });
    }
    return out;
  }
  const AV = ['#0E9F9A', '#F47B20', '#7C3AED', '#DB2777', '#2563EB', '#16A34A'];
  function reviewItem(r, i) {
    const when = r.date ? fmtDate(r.date) : pl('pl.daysAgo', r.days);
    return `<div class="review"><span class="avatar" style="--av:${AV[i % AV.length]}">${esc(String(r.name).charAt(0).toUpperCase())}</span><div>
      <div class="review-head"><b>${esc(r.name)}</b>${stars(r.rating)}<small>${esc(when)}</small>${r.verified ? `<span class="verified">${icon('check')}${t('rv.verified')}</span>` : ''}</div>
      <p>${esc(r.text)}</p></div></div>`;
  }
  function reviewsHTML(p) {
    const r = ratingOf(p), dist = distribution(r.avg), u = currentUser();
    const list = userReviews(p.id).slice().reverse().concat(sampleReviews(p));
    const eligible = API_MODE ? S.backendOrders.filter((order) => order.status === 'delivered').flatMap((order) => order.items.filter((item) => item.id === p.id && item.orderItemSn && String(item.commentStatus).toUpperCase() !== 'FINISHED').map((item) => ({ order, item }))) : [];
    const reviewForm = u && API_MODE && !eligible.length
      ? `<p class="muted">${apiCopy('A completed, not-yet-reviewed purchase is required to leave a review.', 'يجب إكمال شراء غير مُقيّم قبل كتابة مراجعة.')}</p>`
      : u ? `<form class="rv-form" data-form="review" novalidate>
          <h3 style="font-size:17px;margin-bottom:10px">${t('rv.write')}</h3>
          ${API_MODE ? `<input type="hidden" name="goodsId" value="${esc(p.id)}"><input type="hidden" name="skuId" value="${esc(eligible[0] && eligible[0].item.skuId || p.skuId || '')}"><div class="field"><label for="rv-order-item">${apiCopy('Purchased item', 'المنتج الذي تم شراؤه')}</label><select class="input" id="rv-order-item" name="orderItemSn">${eligible.map(({ order, item }, index) => `<option value="${esc(item.orderItemSn)}" data-sku-id="${esc(item.skuId || '')}" ${index === 0 ? 'selected' : ''}>${esc(order.id)} · ${fmtDate(order.date)}</option>`).join('')}</select></div>` : ''}
          <div class="field"><span class="lbl">${t('rv.yourRating')}</span><div class="star-input" role="radiogroup" aria-label="${t('rv.yourRating')}">${[1, 2, 3, 4, 5].map((v) => `<button type="button" data-act="rate" data-v="${v}" aria-label="${v}">${icon('starF')}</button>`).join('')}</div><input type="hidden" name="rating" value=""><span class="msg">${t('err.rating')}</span></div>
          <div class="field"><label for="rv-text">${t('rv.yourReview')}</label><textarea class="input" id="rv-text" name="text" maxlength="500" placeholder="${esc(t('rv.ph'))}"></textarea><span class="msg">${t('err.review')}</span></div>
          <button class="btn btn-primary" type="submit">${icon('send')}${t('rv.submit')}</button>
        </form>`
      : `<div class="alert" style="margin-bottom:10px">${icon('info')}<div>${t('rv.signin')} <a class="link" href="#/login?r=${encodeURIComponent('/product/' + p.id)}">${t('nav.signin')}</a></div></div>`;
    return `<div class="rv-summary">
        <div class="rv-big"><b>${r.avg.toFixed(1)}</b>${stars(r.avg, 'xl')}<div class="muted" style="margin-top:6px">${t('rv.basedOn', { n: pl('pl.review', r.count) })}</div></div>
        ${API_MODE ? '' : `<div class="rv-bars">${[5, 4, 3, 2, 1].map((s) => `<div class="rv-bar"><span>${s} ${icon('starF', 'i-sm')}</span><div class="track"><span data-w="${dist[s - 1]}"></span></div><span class="pct">${dist[s - 1]}%</span></div>`).join('')}</div>`}
      </div>
      ${reviewForm}
      <div style="margin-top:8px">${list.map(reviewItem).join('')}</div>`;
  }
  function pushRecent(id) {
    S.recent = [id].concat(S.recent.filter((x) => x !== id)).slice(0, 12);
    save('recent');
  }
  function pageProduct(id) {
    const p = pById(id);
    if (!p) return pageNotFound();
    pushRecent(id);
    const c = CMAP[p.cat], name = L(p.name), r = ratingOf(p), d = off(p), inWish = S.wish.indexOf(p.id) >= 0;
    if (!PICK.pd || PICK.pd.id !== id) { PICK.pd = defaultPick(p, false); pdTab = 'desc'; }
    const st = PICK.pd;
    const variants = ['', '&crop=focalpoint&fp-x=.5&fp-y=.5&fp-z=1.5', '&crop=focalpoint&fp-x=.35&fp-y=.4&fp-z=1.9', '&crop=focalpoint&fp-x=.65&fp-y=.62&fp-z=1.9'];
    const sub = S.loc ? quote(S.loc.state, 'standard', p.price) : null;
    const related = PRODUCTS.filter((x) => x.cat === p.cat && x.id !== p.id).concat(PRODUCTS.filter((x) => x.cat !== p.cat && x.tags.indexOf('winning') >= 0)).slice(0, 12);
    const tags = [];
    if (p.tags.indexOf('winning') >= 0) tags.push(`<span class="badge-tag win">${icon('trophy')}${t('tag.winning')}</span>`);
    if (p.tags.indexOf('flash') >= 0) tags.push(`<span class="badge-tag" style="background:#FF5A4E">${icon('zap')}${t('home.flash')}</span>`);
    if (p.tags.indexOf('new') >= 0) tags.push(`<span class="badge-tag new">${icon('sparkles')}${t('tag.new')}</span>`);
    if (p.tags.indexOf('trending') >= 0) tags.push(`<span class="badge-tag">${icon('flame')}${t('nav.trending')}</span>`);
    const warranty = !API_MODE && (['phones', 'electronics'].indexOf(p.cat) >= 0 || (p.cat === 'home' && /Blender|Iron|Kettle/.test(p.name.en))) ? t('spec.warranty12') : '';
    const specs = API_MODE
      ? [[t('spec.brand'), esc(p.brand || apiCopy('Not specified', 'غير محدد'))], [t('spec.category'), esc(L(c.name))], ...arr(p.backendDetail && p.backendDetail.goodsParamsDTOList).map((item) => [esc(item.paramName || item.name || ''), esc(item.paramValue || item.value || '')]).filter((item) => item[0] && item[1])]
      : [[t('spec.brand'), esc(p.brand)], [t('spec.category'), esc(L(c.name))], [t('spec.code'), `<span class="num">FF-${p.id.toUpperCase()}</span>`], [t('spec.condition'), t('spec.new')], [t('spec.ships'), t('spec.khartoum')]];
    if (warranty) specs.push([t('spec.warranty'), warranty]);
    if (p.sizes) specs.push([t('pd.size'), esc(p.sizes.map(sizeLabel).join(' · '))]);
    if (p.colors) specs.push([t('pd.color'), esc(p.colors.map((x) => L(x)).join(' · '))]);
    const stockLow = p.stock <= 15;
    return {
      title: name,
      html: `<div class="container" data-scope="pd">
        ${crumbs([[t('nav.home'), '#/'], [L(c.name), '#/category/' + c.id], [name]])}
        <div class="pd reveal in">
          <div class="gallery">
            <div class="g-main" id="g-main">${!API_MODE && d ? `<span class="badge-off" style="font-size:14px">-${d}%</span>` : ''}<img id="g-img" src="${srcOf(p.img, 900, 900)}" alt="${esc(name)}" width="900" height="900"></div>
            <div class="g-thumbs">${variants.map((v, i) => `<button type="button" class="${i ? '' : 'on'}" data-act="thumb" data-src="${srcOf(p.img, 900, 900, v)}" aria-label="${t('pd.photo', { n: i + 1 })}"><img src="${srcOf(p.img, 180, 180, v)}" alt="" loading="lazy"></button>`).join('')}</div>
          </div>
          <div class="pd-info">
            <div class="pd-brand">${esc(p.brand)}</div>
            <h1 class="pd-title">${esc(name)}</h1>
            <div class="pd-rating">${stars(r.avg, 'lg')}<b>${r.avg.toFixed(1)}</b><button type="button" class="link" data-act="goto-reviews">${pl('pl.review', r.count)}</button><span class="muted">·</span><span class="muted">${t('card.sold', { n: nf.format(p.sold) })}</span></div>
            ${tags.length ? `<div class="pd-tags">${tags.join('')}</div>` : ''}
            <div class="pricebox"><span class="now" data-sku-price>${money(st.skuPrice || p.price)}</span><s data-sku-old ${st.skuOld > st.skuPrice ? '' : 'hidden'}>${money(st.skuOld)}</s><span class="save" data-sku-discount ${st.skuOld > st.skuPrice ? '' : 'hidden'}>${t('pd.save', { pct: st.skuOld > st.skuPrice ? Math.round((1 - st.skuPrice / st.skuOld) * 100) : 0 })}</span><span class="note" data-sku-note>${st.skuOld > st.skuPrice ? t('pd.youSave', { amount: money(st.skuOld - st.skuPrice) }) + ' · ' : ''}${API_MODE ? apiCopy('Price shown for the selected option.', 'السعر المعروض للخيار المحدد.') : t('pd.priceNote')}</span></div>
            ${p.group ? `<div class="gb-box"><div class="gb-top"><div><b class="gbp">${money(p.group.price)}</b> <span class="muted">${t('group.price')}</span></div><span class="gb-progress">${groupJoined(p) >= p.group.need ? t('group.full') : t('group.joined', { a: groupJoined(p), b: p.group.need })}</span></div><div class="gb-bar"><span style="width:${(groupJoined(p) / p.group.need) * 100}%"></span></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-sm btn-group" type="button" data-act="group" data-id="${p.id}">${icon('users', 'i-sm')}${S.groups[p.id] ? t('group.joinedBtn') : t('group.join')}</button><button class="btn btn-sm btn-outline" type="button" data-act="share" data-id="${p.id}" data-wa="1">${icon('share', 'i-sm')}${t('group.share')}</button></div></div>` : ''}
            ${optionsHTML(p, st)}
            <div><div class="opt-label">${t('pd.qty')}</div><div class="pd-actions">${qtyBlock(st, p)}<span class="stock-note ${API_MODE && (!st.validSku || st.skuStock <= 15) ? 'low' : (!API_MODE && stockLow ? 'low' : '')}" data-sku-stock><span class="dot"></span>${skuStockText(st)}</span></div></div>
            <div class="pd-actions">
              <button class="btn btn-primary btn-lg btn-add-main" type="button" data-act="p-add" ${API_MODE && !st.validSku ? 'disabled' : ''}>${icon('cartPlus')}${t('pd.add')}</button>
              <button class="btn btn-dark btn-lg" type="button" data-act="p-buy" ${API_MODE && !st.validSku ? 'disabled' : ''}>${icon('zap')}${t('pd.buyNow')}</button>
              <button class="wish-btn ${inWish ? 'on' : ''}" type="button" data-act="wish" data-id="${p.id}" data-sku-id="${esc(st.skuId || p.skuId || '')}" aria-pressed="${inWish}" aria-label="${t('wish.toggle')}">${icon('heart')}</button>
              <button class="wish-btn" type="button" data-act="share" data-id="${p.id}" aria-label="${t('pd.share')}">${icon('share')}</button>
            </div>
            ${API_MODE ? `<div class="delivery-box"><div class="dbox-row">${icon('truck')}<div><b>${apiCopy('Delivery options and fees are confirmed at checkout.', 'يتم تأكيد خيارات التوصيل والرسوم عند إتمام الشراء.')}</b></div></div></div>` : `<div class="delivery-box">
              <div class="dbox-row">${icon('mapPin')}<div style="flex:1"><b>${S.loc ? t('pd.deliverTo', { place: esc(placeLabel(S.loc)) }) : t('pd.chooseLoc')}</b><small>${sub ? `${t('pd.arrives')} ${etaText(sub.days)}` : t('pd.chooseLocSub')}</small></div><button type="button" data-act="loc">${S.loc ? t('common.change') : t('loc.choose')}</button></div>
              <div class="dbox-row">${icon('truck')}<div><b>${sub ? (sub.fee === 0 ? t('pd.freeDelivery') : t('pd.deliveryFee', { amount: money(sub.fee) })) : t('pd.deliveryAll')}</b><small>${t('pd.freeOver', { amount: money(CFG.delivery.freeThreshold) })}</small></div></div>
              <div class="dbox-row">${icon('banknote')}<div><b>${t('pd.payTitle')}</b><small>${t('pd.paySub')}</small></div></div>
              <div class="dbox-row">${icon('refresh')}<div><b>${t('pd.returnsTitle')}</b><small>${t('pd.returnsSub')}</small></div></div>
            </div>`}
          </div>
        </div>
        <div class="pd-more reveal" id="pd-more">
          <div class="tabs" role="tablist">
            <button class="tab" type="button" role="tab" data-act="tab" data-tab="desc">${t('pd.tabDesc')}</button>
            <button class="tab" type="button" role="tab" data-act="tab" data-tab="specs">${t('pd.tabSpecs')}</button>
            <button class="tab" type="button" role="tab" data-act="tab" data-tab="reviews">${t('pd.tabReviews')} <span class="muted">(${nf.format(r.count)})</span></button>
          </div>
          <div class="tabpanel" data-panel="desc"><p style="font-size:15.5px">${esc(L(p.desc))}</p>${API_MODE ? '' : `<ul class="feat">${['feat.original', 'feat.quality', 'feat.cod', 'feat.returns'].map((k) => `<li>${icon('check')}<span>${t(k)}</span></li>`).join('')}</ul>`}</div>
          <div class="tabpanel" data-panel="specs"><div class="specs">${specs.map((s) => `<div><span>${s[0]}</span><span>${s[1]}</span></div>`).join('')}</div></div>
          <div class="tabpanel" data-panel="reviews">${reviewsHTML(p)}</div>
        </div>
        <section class="section">${secHead(t('pd.related'), 'grid')}${row(related)}</section>
        <div class="sticky-buy no-print"><div class="price"><b data-sku-price>${money(st.skuPrice || p.price)}</b><s data-sku-old ${st.skuOld > st.skuPrice ? '' : 'hidden'}>${money(st.skuOld)}</s></div><button class="btn btn-primary" type="button" data-act="p-add" ${API_MODE && !st.validSku ? 'disabled' : ''}>${icon('cartPlus')}${t('pd.add')}</button></div>
      </div>`,
      after: () => {
        document.body.classList.add('has-sticky');
        switchTab(pdTab);
        const gm = $('#g-main');
        if (gm && window.matchMedia('(hover: hover)').matches) {
          gm.addEventListener('mousemove', (e) => {
            const b = gm.getBoundingClientRect();
            gm.style.setProperty('--zx', ((e.clientX - b.left) / b.width) * 100 + '%');
            gm.style.setProperty('--zy', ((e.clientY - b.top) / b.height) * 100 + '%');
          });
          gm.addEventListener('mouseenter', () => gm.classList.add('zoom'));
          gm.addEventListener('mouseleave', () => gm.classList.remove('zoom'));
        }
      }
    };
  }
  function switchTab(name) {
    pdTab = name;
    $$('.tab').forEach((b) => { const on = b.dataset.tab === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    $$('.tabpanel').forEach((p) => p.classList.toggle('on', p.dataset.panel === name));
    if (name === 'reviews') setTimeout(() => $$('.rv-bar .track span').forEach((s) => { s.style.width = s.dataset.w + '%'; }), 60);
  }
  async function openQuick(id, opts) {
    const p = pById(id);
    if (!p) return;
    opts = opts || {};
    if (API_MODE && !p.backendDetail) {
      openModal(`<div class="modal-body"><div class="boot"><div class="spinner"></div><p>${apiCopy('Loading product options…', 'جارٍ تحميل خيارات المنتج…')}</p></div></div>`, 'lg');
      try {
        const detail = await API.catalog.product(id);
        const rows = arr(detail && detail.skuList);
        const first = rows.find((sku) => Number(sku.quantity || 0) > 0) || rows[0] || {};
        const refreshed = productFromBackend(Object.assign({}, p.backendRow || {}, detail, first, { id: first.id || first.skuId || p.skuId, goodsId: p.id }), detail);
        Object.assign(p, refreshed, { id: p.id, backendDetail: detail });
        const active = p.skuVariants.find((sku) => sku.stock > 0) || p.skuVariants[0];
        if (active) { p.skuId = active.id; p.price = active.price; p.old = active.old > active.price ? active.old : active.price; p.stock = active.stock; }
        rebuildProductIndex();
      } catch (error) { closeModal(); toast(error.message || 'Unable to load product options.', 'err'); return; }
    }
    PICK.qv = defaultPick(p, opts.group);
    const st = PICK.qv, d = off(p), price = st.group ? p.group.price : p.price;
    openModal(`<div class="qv" data-scope="qv">
      <div class="qv-img">${img(p.img, 500, 500, L(p.name), true)}</div>
      <div class="pd-info" style="gap:12px">
        <div class="pd-brand">${esc(p.brand)}</div>
        <h3 class="pd-title" style="font-size:21px;padding-inline-end:30px">${esc(L(p.name))}</h3>
        ${ratingHTML(p)}
        <div class="pricebox" style="padding:12px 14px"><span class="now" style="font-size:25px" data-sku-price>${money(API_MODE ? st.skuPrice : price)}</span>${st.group ? `<s>${money(p.price)}</s><span class="save" style="background:#E11D74">${t('group.price')}</span>` : API_MODE ? `<s data-sku-old ${st.skuOld > st.skuPrice ? '' : 'hidden'}>${money(st.skuOld)}</s><span class="save" data-sku-discount ${st.skuOld > st.skuPrice ? '' : 'hidden'}>-${st.skuOld > st.skuPrice ? Math.round((1 - st.skuPrice / st.skuOld) * 100) : 0}%</span>` : d ? `<s>${money(p.old)}</s><span class="save">-${d}%</span>` : ''}</div>
        ${optionsHTML(p, st)}
        <div><div class="opt-label">${t('pd.qty')}</div>${qtyBlock(st, p)}</div>
        <button class="btn ${st.group ? 'btn-group' : 'btn-primary'} btn-lg btn-block" type="button" data-act="p-add" ${API_MODE && !st.validSku ? 'disabled' : ''}>${icon(st.group ? 'users' : 'cartPlus')}${st.group ? t('group.join') : t('pd.add')}</button>
        <a class="link" href="#/product/${p.id}">${t('qv.details')}${icon('arrowR', 'flip')}</a>
      </div></div>`, 'lg');
  }
  function scopeOf(el) {
    const sc = el.closest('[data-scope]');
    return sc && PICK[sc.dataset.scope] ? { root: sc, st: PICK[sc.dataset.scope], key: sc.dataset.scope } : null;
  }
  function renderSelectedSku(scope, product) {
    const st = scope.st, root = scope.root, price = Number(st.skuPrice || 0), old = Number(st.skuOld || 0);
    st.qty = Math.max(1, Math.min(st.qty, Math.max(1, Math.min(10, Number(st.skuStock || 0)))));
    root.querySelectorAll('[data-spec]').forEach((button) => {
      const selected = st.specValues[button.dataset.spec] === button.dataset.v;
      button.classList.toggle('on', selected); button.setAttribute('aria-checked', String(selected));
    });
    root.querySelectorAll('[data-lbl-spec]').forEach((label) => { label.textContent = st.specValues[label.dataset.lblSpec] || ''; });
    root.querySelectorAll('[data-sku-price]').forEach((label) => { label.innerHTML = money(price); });
    root.querySelectorAll('[data-sku-old]').forEach((label) => { label.hidden = !(old > price); label.innerHTML = money(old); });
    root.querySelectorAll('[data-sku-discount]').forEach((label) => {
      label.hidden = !(old > price);
      label.innerHTML = scope.key === 'qv' ? `-${old > price ? Math.round((1 - price / old) * 100) : 0}%` : t('pd.save', { pct: old > price ? Math.round((1 - price / old) * 100) : 0 });
    });
    const note = root.querySelector('[data-sku-note]');
    if (note) note.innerHTML = old > price ? t('pd.youSave', { amount: money(old - price) }) : apiCopy('Price shown for the selected option.', 'السعر المعروض للخيار المحدد.');
    const stock = root.querySelector('[data-sku-stock]');
    if (stock) { stock.classList.toggle('low', !st.validSku || st.skuStock <= 15); stock.innerHTML = `<span class="dot"></span>${skuStockText(st)}`; }
    root.querySelectorAll('[data-qv]').forEach((label) => { label.textContent = st.qty; });
    root.querySelectorAll('[data-act="p-qty"]').forEach((button) => { button.disabled = button.dataset.d === '-1' ? st.qty <= 1 : st.qty >= selectedMaxQty(st, product) || !st.validSku; });
    root.querySelectorAll('[data-act="p-add"], [data-act="p-buy"]').forEach((button) => { button.disabled = !st.validSku || st.skuStock < st.qty; });
    root.querySelectorAll('[data-act="wish"]').forEach((button) => { button.dataset.skuId = st.skuId; });
  }
  function selectBackendSku(scope, name, value) {
    const product = pById(scope.st.id);
    if (!product) return;
    const candidates = arr(product.skuVariants).filter((sku) => sku.stock > 0 && skuSpecValue(sku, name) === value);
    const preferred = candidates.find((sku) => arr(product.skuSpecNames).every((specName) => specName === name || !scope.st.specValues[specName] || skuSpecValue(sku, specName) === scope.st.specValues[specName]));
    const selected = preferred || candidates[0];
    if (!selected) { scope.st.validSku = false; renderSelectedSku(scope, product); return; }
    scope.st.specValues = {};
    selected.specList.forEach((spec) => { scope.st.specValues[spec.specName] = spec.specValue; });
    scope.st.skuId = selected.id; scope.st.skuStock = selected.stock; scope.st.skuPrice = selected.price; scope.st.skuOld = selected.old; scope.st.validSku = Boolean(selected.id && selected.stock > 0);
    renderSelectedSku(scope, product);
  }
  function markGroupJoined(id) {
    S.groups[id] = true; save('groups');
    toast(t('group.joinedToast'), 'ok', { label: t('group.share'), fn: () => shareProduct(id, true) });
    if (['/', '/group', '/product/' + id].indexOf(cur.path) >= 0) router(true);
  }
  async function joinGroup(id, el) {
    const p = pById(id);
    if (!p || !p.group) return;
    if (needsOpts(p)) { openQuick(id, { group: true }); return; }
    const src = el.closest('.gbcard') ? el.closest('.gbcard').querySelector('img') : $('#g-img');
    if (await addToCart(id, 1, '', '', { group: true, src, silent: true })) markGroupJoined(id);
  }
  async function shareProduct(id, viaWa) {
    const p = pById(id);
    const url = location.href.split('#')[0] + '#/product/' + id;
    const price = p.group && viaWa ? p.group.price : p.price;
    const text = t('share.text', { name: L(p.name), price: moneyText(price) });
    if (viaWa) { window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}`, '_blank', 'noopener'); return; }
    if (navigator.share) { try { await navigator.share({ title: L(p.name), text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    copyText(url);
  }

  /* ---------------- Pages: Cart ---------------- */
  function couponBlock(tt) {
    if (S.coupon && tt.cp && tt.cp.ok) {
      return `<div class="coupon-applied" style="margin-bottom:14px"><span>${icon('ticket', 'i-sm')} <span class="num">${esc(S.coupon)}</span> · ${esc(tt.cp.label)}</span><button class="copy" type="button" data-act="rm-coupon">${t('common.remove')}</button></div>`;
    }
    return `${S.coupon && tt.cp && !tt.cp.ok ? `<div class="alert warn" style="margin-bottom:10px">${icon('info')}<div><b class="num">${esc(S.coupon)}</b>: ${tt.cp.msg} <button class="copy" type="button" data-act="rm-coupon">${t('common.remove')}</button></div></div>` : ''}
      <form class="coupon-form" data-form="coupon" novalidate style="margin-bottom:14px"><input class="input" name="code" placeholder="${esc(t('coupon.ph'))}" aria-label="${esc(t('coupon.ph'))}" autocomplete="off" autocapitalize="characters"><button class="btn btn-dark" type="submit">${t('coupon.apply')}</button></form>`;
  }
  function sumRows(tt) {
    const feeHTML = tt.fee == null ? `<span class="muted" style="font-weight:600">${t('sum.atCheckout')}</span>` : tt.fee === 0 ? `<span style="color:var(--green)">${t('sum.free')}</span>` : money(tt.fee);
    return `<div class="sum-row"><span>${t('sum.subtotal', { n: pl('pl.item', cartCount()) })}</span><b>${money(tt.sub)}</b></div>
      ${tt.disc ? `<div class="sum-row disc"><span>${t('sum.discount')}</span><b>−${money(tt.disc)}</b></div>` : ''}
      <div class="sum-row"><span>${t('sum.delivery')}</span><b>${feeHTML}</b></div>
      <div class="sum-row total"><span>${t('sum.total')}</span><b>${money(tt.total)}</b></div>`;
  }
  function pageCart() {
    const lines = cartLines();
    const recs = API_MODE ? [] : PRODUCTS.filter((p) => p.tags.indexOf('winning') >= 0 && !S.cart.some((l) => l.id === p.id)).slice(0, 10);
    if (!lines.length) {
      return { title: t('cart.title'), html: `<div class="container">${crumbs([[t('nav.home'), '#/'], [t('cart.title')]])}${emptyState('cart', t('cart.emptyTitle'), t('cart.emptySub'), [['#/deals', t('cart.startShopping'), 'btn-primary'], ['#/wishlist', t('nav.wishlist'), 'btn-outline']])}<section class="section">${secHead(t('home.winning'), 'trophy', '#/winning')}${row(recs)}</section></div>` };
    }
    const backendTotals = obj(S.backendCart && S.backendCart.priceDetailVO);
    const tt = API_MODE ? {
      sub: Number(backendTotals.originalPrice || subtotal()),
      disc: Number(backendTotals.discountPrice || 0),
      fee: backendTotals.freight == null ? null : Number(backendTotals.freight),
      total: backendTotals.finalePrice == null ? subtotal() : Number(backendTotals.finalePrice)
    } : totals(S.loc && S.loc.state, 'standard');
    return {
      title: t('cart.title'),
      html: `<div class="container">
        ${crumbs([[t('nav.home'), '#/'], [t('cart.title')]])}
        <h1 class="pg-title">${t('cart.title')} <span class="muted">(${cartCount()})</span></h1>
        <div class="cartp">
          <div class="card">
            ${API_MODE ? '' : freeBar(tt.sub)}
            ${lines.map(cartLineHTML).join('')}
            <div style="margin-top:14px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><a class="btn btn-outline" href="#/">${icon('arrowL', 'flip')}${t('cart.continue')}</a><button class="btn btn-ghost" type="button" data-act="clear-cart">${icon('trash', 'i-sm')} ${t('cart.clear')}</button></div>
          </div>
          <aside class="summary"><div class="card">
            <h3 class="card-title">${t('sum.title')}</h3>
            ${API_MODE ? `<div class="sum-row"><span>${t('sum.subtotalShort')}</span><b>${money(tt.sub)}</b></div>${tt.disc ? `<div class="sum-row disc"><span>${t('sum.discount')}</span><b>−${money(tt.disc)}</b></div>` : ''}<div class="sum-row"><span>${t('sum.delivery')}</span><b>${tt.fee == null ? t('sum.atCheckout') : tt.fee === 0 ? t('sum.free') : money(tt.fee)}</b></div><div class="sum-row total"><span>${t('sum.total')}</span><b>${money(tt.total)}</b></div><p class="muted" style="font-size:12.5px;margin-top:8px">Prices and delivery are confirmed by the server at checkout.</p>` : `${couponBlock(tt)}${sumRows(tt)}${S.loc ? `<p class="muted" style="font-size:12.5px;margin-top:6px">${t('sum.estFor', { place: esc(placeLabel(S.loc)) })}</p>` : ''}`}
            <a class="btn btn-primary btn-lg btn-block" href="#/checkout" style="margin-top:14px">${icon('lock')}${t('cart.checkout')}</a>
            ${API_MODE ? '' : `<div class="secure-note">${icon('shield')}${t('cart.secure')}</div><div class="paychips" style="justify-content:center;margin-top:12px">${PAYS.map(paychip).join('')}</div>`}
          </div></aside>
        </div>
        ${recs.length ? `<section class="section">${secHead(t('cart.youMayLike'), 'sparkles')}${row(recs)}</section>` : ''}
      </div>`
    };
  }

  /* ---------------- Pages: Checkout ---------------- */
  const CO = { method: 'standard', pay: '' };
  const apiCopy = (english, arabic) => isAr() ? arabic : english;
  function backendPriceSummary(data) {
    const price = obj(data && data.priceDetailVO);
    const sub = Number(price.originalPrice || 0), discount = Number(price.discountPrice || 0);
    const freight = price.freight == null ? null : Number(price.freight);
    const total = price.finalePrice == null ? null : Number(price.finalePrice);
    return `<div class="sum-row"><span>${t('sum.subtotalShort')}</span><b>${money(sub)}</b></div>${discount ? `<div class="sum-row disc"><span>${t('sum.discount')}</span><b>−${money(discount)}</b></div>` : ''}<div class="sum-row"><span>${t('sum.delivery')}</span><b>${freight == null ? t('sum.atCheckout') : freight === 0 ? t('sum.free') : money(freight)}</b></div><div class="sum-row total"><span>${t('sum.total')}</span><b>${total == null ? apiCopy('Confirmed after shipping selection', 'يتم التأكيد بعد اختيار الشحن') : money(total)}</b></div>`;
  }
  function backendShippingLabel(method) {
    const labels = { LOGISTICS: apiCopy('Shipping', 'شحن'), LOCAL_TOWN_DELIVERY: apiCopy('Local delivery', 'توصيل محلي'), SELF_PICK_UP: apiCopy('Store pickup', 'استلام من المتجر'), VIRTUAL: apiCopy('Digital delivery', 'تسليم رقمي') };
    return labels[method] || method;
  }
  function backendSelectedCouponId(preview) {
    const selected = [preview && preview.platformCoupon, ...Object.values(obj(preview && preview.storeCoupons))]
      .map((item) => item && item.memberCoupon && item.memberCoupon.id).find(Boolean);
    return String(selected || '');
  }
  function backendCouponSelector(preview) {
    const coupons = arr(preview && preview.canUseCoupons);
    if (!coupons.length) return `<p class="muted">${apiCopy('No eligible coupons for these items.', 'لا توجد قسائم مؤهلة لهذه المنتجات.')}</p>`;
    const selected = backendSelectedCouponId(preview);
    const options = coupons.map((coupon) => {
      const id = String(coupon.id || '');
      const benefit = String(coupon.couponType || '').toUpperCase() === 'POINT'
        ? `${Number(coupon.discount || 0)}% ${apiCopy('off', 'خصم')}`
        : `${money(Number(coupon.price || 0))} ${apiCopy('off', 'خصم')}`;
      const min = Number(coupon.consumeThreshold || 0);
      return `<option value="${esc(id)}" ${id === selected ? 'selected' : ''}>${benefit}${min ? ` · ${apiCopy('Minimum', 'الحد الأدنى')} ${money(min)}` : ''}</option>`;
    }).join('');
    return `<label class="field full"><span class="field-label">${apiCopy('Apply a coupon', 'استخدم قسيمة')}</span><select class="input" id="backend-coupon"><option value="">${apiCopy('Do not use a coupon', 'بدون قسيمة')}</option>${options}</select></label>`;
  }
  function pageBackendCheckout() {
    const addresses = S.backendAddresses;
    const methods = arr(S.backendShippingMethods).map((item) => typeof item === 'string' ? item : (item.shippingMethod || item.value || item.code || '')).filter(Boolean);
    const preview = S.backendTradePreview;
    const rows = arr(preview && preview.cartList).flatMap((cart) => arr(cart.skuList));
    const usable = addresses.find((address) => String(address.backendId) === String(S.backendSelectedAddress));
    const addressControl = addresses.length ? `<label class="field full"><span class="field-label">${apiCopy('Delivery address', 'عنوان التسليم')}</span><select class="input" id="backend-address">${addresses.map((address) => `<option value="${esc(address.backendId)}" ${String(address.backendId) === String(S.backendSelectedAddress) ? 'selected' : ''}>${esc(address.name)} · ${esc(address.phone)} · ${esc(placeLabel(address))}</option>`).join('')}</select></label>` : `<div class="alert warn">${icon('mapPin')}<div>${apiCopy('Add a delivery address with a region supported by the backend before checkout.', 'أضف عنوان توصيل بمنطقة مدعومة من الخادم قبل إتمام الطلب.')} <a class="link" href="#/account/addresses">${apiCopy('Manage addresses', 'إدارة العناوين')}</a></div></div>`;
    const shippingControl = methods.length ? `<div class="opts">${methods.map((method) => `<label class="opt ${method === S.backendSelectedShipping ? 'on' : ''}"><input type="radio" name="backend-shipping" value="${esc(method)}" ${method === S.backendSelectedShipping ? 'checked' : ''}><span class="radio"></span><span><b>${esc(backendShippingLabel(method))}</b><small>${apiCopy('Availability and price returned by the backend', 'التوفر والسعر من الخادم')}</small></span></label>`).join('')}</div>` : `<div class="alert warn">${icon('truck')}<div>${apiCopy('No delivery method is available for this address and cart. The backend freight rules need configuration.', 'لا تتوفر طريقة توصيل لهذا العنوان والسلة. يلزم إعداد قواعد الشحن في الخادم.')}</div></div>`;
    const canSubmit = Boolean(usable && methods.length && preview && rows.length);
    return {
      title: t('co.title'),
      html: `<div class="container">${crumbs([[t('nav.home'), '#/'], [t('cart.title'), '#/cart'], [t('co.title')]])}
        <h1 class="pg-title">${t('co.title')}</h1>
        <div class="co"><form data-form="backend-checkout" novalidate><div class="card"><h2 class="card-title">${icon('mapPin')}${apiCopy('Delivery address', 'عنوان التسليم')}</h2>${addressControl}${usable ? `<div class="kv" style="margin-top:12px"><b>${esc(usable.name)}</b><span>${esc(usable.phone)}</span><span>${esc(placeLabel(usable))}</span><span>${esc(usable.street)}</span></div>` : ''}</div>
          <div class="card"><h2 class="card-title">${icon('truck')}${apiCopy('Delivery option', 'خيار التوصيل')}</h2>${shippingControl}</div>
          ${rows.length ? `<div class="card"><h2 class="card-title">${icon('cart')}${apiCopy('Items from your cart', 'المنتجات في سلتك')}</h2>${rows.map((line) => { const sku = line.goodsSku || {}; const p = pById(String(sku.goodsId || '')); const name = p ? L(p.name) : backendText(sku.goodsName || ''); return `<div class="mini-item"><span class="mi-img">${img(p ? p.img : backendImage(sku.thumbnail || sku.small), 100, 100, name)}<em>${Number(line.num || 1)}</em></span><span class="mi-name">${esc(name)}</span><b>${money(Number(line.subTotal || Number(line.purchasePrice || 0) * Number(line.num || 1)))}</b></div>`; }).join('')}${backendPriceSummary(preview)}<div style="margin-top:16px">${backendCouponSelector(preview)}</div></div>` : `<div class="card"><p class="muted">${apiCopy('No selected cart items are available for checkout.', 'لا توجد منتجات محددة للشراء.')}</p><a class="btn btn-outline" href="#/cart">${t('cart.viewCart')}</a></div>`}
          <div class="card"><div class="alert warn">${icon('info')}<div>${apiCopy('Payment is not connected yet. This action creates an unpaid backend order; it does not charge you.', 'الدفع غير متصل بعد. سينشئ هذا الإجراء طلباً غير مدفوع في الخادم ولن يخصم أي مبلغ.')}</div></div><button class="btn btn-primary btn-lg" type="submit" ${canSubmit ? '' : 'disabled'}>${apiCopy('Create unpaid order', 'إنشاء طلب غير مدفوع')}</button></div>
        </form><aside class="summary"><div class="card"><h3 class="card-title">${t('sum.title')}</h3>${preview ? backendPriceSummary(preview) : `<p class="muted">${apiCopy('Choose a supported delivery address to get a server quote.', 'اختر عنوان توصيل مدعوماً للحصول على سعر من الخادم.')}</p>`}</div></aside></div></div>`
    };
  }
  async function refreshBackendCheckout(addressId) {
    S.backendSelectedAddress = String(addressId || '');
    S.backendSelectedShipping = '';
    S.backendShippingMethods = [];
    S.backendTradePreview = null;
    if (S.backendSelectedAddress) {
      await API.cart.selectAddress(S.backendSelectedAddress, 'CART');
      S.backendShippingMethods = arr(await API.cart.shippingMethods('CART'));
      S.backendSelectedShipping = S.backendShippingMethods.map((item) => typeof item === 'string' ? item : item.shippingMethod || item.value || item.code || '').filter(Boolean)[0] || '';
      if (S.backendSelectedShipping) await API.cart.selectShippingMethod(S.backendSelectedShipping, 'CART');
      S.backendTradePreview = await API.cart.checkout('CART');
    }
    router(true);
  }
  function coState() { const s = $('#co-state'); return s ? s.value : ''; }
  function renderCoDelivery() {
    const box = $('#co-delivery');
    if (!box) return;
    const st = coState();
    if (!SMAP[st]) { box.innerHTML = `<div class="alert warn">${icon('mapPin')}<div>${t('co.pickState')}</div></div>`; return; }
    const sub = subtotal();
    const opt = (m) => {
      const q = quote(st, m, sub);
      const tt = totals(st, m);
      const fee = tt.fee;
      return `<label class="opt ${CO.method === m ? 'on' : ''}"><input type="radio" name="method" value="${m}" ${CO.method === m ? 'checked' : ''}><span class="radio"></span><span><b>${t('co.' + m)}</b><small>${daysText(q.days)} · ${etaText(q.days)}</small></span><span class="opt-end">${fee === 0 ? `<span style="color:var(--green)">${t('sum.free')}</span>` : money(fee)}</span></label>`;
    };
    box.innerHTML = `<div class="opts c2">${opt('standard')}${opt('express')}</div>`;
  }
  function renderPayInfo() {
    const box = $('#payinfo');
    if (!box) return;
    const p = PAYMAP[CO.pay];
    if (!p) { box.innerHTML = ''; return; }
    const tt = totals(coState(), CO.method);
    if (p.type === 'cod') { box.innerHTML = `<div class="payinfo"><div class="alert">${icon('banknote')}<div>${t('pay.codInfo', { amount: money(tt.total) })}</div></div></div>`; return; }
    const prev = $('#co-ref') ? $('#co-ref').value : '';
    box.innerHTML = `<div class="payinfo">
      <b>${t('pay.howTitle', { name: esc(L(p.name)) })}</b>
      <ol><li>${t('pay.step1', { name: esc(L(p.name)) })}</li><li>${t('pay.step2')}</li><li>${t('pay.step3')}</li></ol>
      <div class="acct">
        <div><span>${t('pay.accName')}</span><b>${esc(p.accountName)}</b></div>
        <div><span>${t('pay.accNo')}</span><span><b>${esc(p.accountNumber)}</b> <button class="copy" type="button" data-act="copy" data-text="${esc(p.accountNumber)}">${icon('copy')}${t('common.copy')}</button></span></div>
        <div><span>${t('pay.amount')}</span><b data-pay-amount>${money(tt.total)}</b></div>
      </div>
      <div class="field" style="margin:0"><label for="co-ref">${t('pay.ref')} <span class="optl">(${t('common.optional')})</span></label><input class="input" id="co-ref" name="ref" inputmode="numeric" autocomplete="off" maxlength="30" value="${esc(prev)}" placeholder="${esc(t('pay.refPh'))}"><span class="hint">${t('pay.refHint')}</span><span class="msg">${t('err.ref')}</span></div>
    </div>`;
  }
  function renderCoSummary() {
    const box = $('#co-summary');
    if (!box) return;
    const tt = totals(coState(), CO.method);
    box.innerHTML = `<h3 class="card-title">${t('sum.title')}</h3>
      <div class="mini-items">${cartLines().map((l) => `<div class="mini-item"><span class="mi-img">${img(l.p.img, 100, 100, L(l.p.name))}<em>${l.qty}</em></span><span><span class="mi-name">${esc(L(l.p.name))}</span><span class="cl-meta">${optsMeta(l)}</span></span><b>${money(linePrice(l) * l.qty)}</b></div>`).join('')}</div>
      ${couponBlock(tt)}
      ${sumRows(tt)}
      <button class="btn btn-primary btn-lg btn-block" type="submit" form="co-form" style="margin-top:14px">${icon('lock')}${t('co.place')} · ${money(tt.total)}</button>
      <div class="secure-note">${icon('shield')}${t('co.terms')}</div>`;
    $$('[data-pay-amount]').forEach((el) => { el.innerHTML = money(tt.total); });
    if ($('#co-delivery') && SMAP[coState()]) {
      $$('#co-delivery label.opt').forEach((o) => {
        const m = o.querySelector('input').value;
        const fee = totals(coState(), m).fee;
        o.querySelector('.opt-end').innerHTML = fee === 0 ? `<span style="color:var(--green)">${t('sum.free')}</span>` : money(fee);
      });
    }
  }
  function pageCheckout() {
    if (API_MODE) return pageBackendCheckout();
    if (!S.cart.length) {
      return { title: t('co.title'), html: `<div class="container">${crumbs([[t('nav.home'), '#/'], [t('co.title')]])}${emptyState('cart', t('cart.emptyTitle'), t('co.emptySub'), [['#/', t('cart.startShopping'), 'btn-primary']])}</div>` };
    }
    const u = currentUser();
    const last = obj(store.get('lastAddr', {}));
    const a = {
      name: last.name || (u ? u.name : ''), phone: last.phone || (u ? u.phone : ''), phone2: last.phone2 || '',
      state: last.state || (S.loc ? S.loc.state : ''), city: last.city || (S.loc ? S.loc.city : ''), other: last.other || (S.loc ? S.loc.other : ''),
      area: last.area || '', street: last.street || ''
    };
    if (S.loc && last.state && S.loc.state !== last.state) { a.state = S.loc.state; a.city = S.loc.city; a.other = S.loc.other || ''; a.area = ''; a.street = ''; }
    CO.method = 'standard'; CO.pay = '';
    const saved = u ? arr(u.addresses) : [];
    return {
      title: t('co.title'),
      html: `<div class="container">
        ${crumbs([[t('nav.home'), '#/'], [t('cart.title'), '#/cart'], [t('co.title')]])}
        <div class="steps"><span class="st done"><b>${icon('check', 'i-sm')}</b>${t('cart.title')}</span><span class="line"></span><span class="st on"><b>2</b>${t('co.stepDetails')}</span><span class="line"></span><span class="st"><b>3</b>${t('co.stepDone')}</span></div>
        ${u ? '' : `<div class="alert" style="margin-bottom:16px">${icon('user')}<div>${t('co.guest')} <a class="link" href="#/login?r=${encodeURIComponent('/checkout')}">${t('nav.signin')}</a></div></div>`}
        <div class="co">
          <form id="co-form" data-form="checkout" novalidate>
            <div class="card">
              <h2 class="card-title"><span class="step">1</span>${t('co.address')}</h2>
              ${saved.length ? `<div class="chips" style="margin-bottom:14px">${saved.map((ad, i) => `<button class="chip chip-sel" type="button" data-act="use-addr" data-i="${i}">${icon('mapPin', 'i-sm')}${esc(placeLabel(ad))}</button>`).join('')}</div>` : ''}
              <div class="form-grid">
                <div class="field"><label for="co-name">${t('f.fullName')}</label><input class="input" id="co-name" name="name" autocomplete="name" value="${esc(a.name)}"><span class="msg">${t('err.name')}</span></div>
                <div class="field"><label for="co-phone">${t('f.phone')}</label><div class="phone"><span>+249</span><input class="input" id="co-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="9X XXX XXXX" value="${esc(a.phone)}"></div><span class="msg">${t('err.phone')}</span></div>
                ${stateCityFields(a, 'co')}
                <div class="field"><label for="co-area">${t('f.area')}</label><input class="input" id="co-area" name="area" value="${esc(a.area)}" placeholder="${esc(t('f.areaPh'))}"><span class="msg">${t('err.area')}</span></div>
                <div class="field"><label for="co-phone2">${t('f.phone2')} <span class="optl">(${t('common.optional')})</span></label><div class="phone"><span>+249</span><input class="input" id="co-phone2" name="phone2" type="tel" inputmode="tel" value="${esc(a.phone2)}"></div><span class="msg">${t('err.phone')}</span></div>
                <div class="field full"><label for="co-street">${t('f.street')}</label><textarea class="input" id="co-street" name="street" rows="2" placeholder="${esc(t('f.streetPh'))}">${esc(a.street)}</textarea><span class="msg">${t('err.street')}</span></div>
                <div class="field full"><label for="co-notes">${t('f.notes')} <span class="optl">(${t('common.optional')})</span></label><input class="input" id="co-notes" name="notes" maxlength="200" placeholder="${esc(t('f.notesPh'))}"></div>
              </div>
            </div>
            <div class="card">
              <h2 class="card-title"><span class="step">2</span>${t('co.delivery')}</h2>
              <div id="co-delivery"></div>
            </div>
            <div class="card" id="co-pay-card">
              <h2 class="card-title"><span class="step">3</span>${t('co.payment')}</h2>
              <div class="opts c3 pay">${PAYS.map((p) => `<label class="opt"><input type="radio" name="pay" value="${p.id}"><span class="radio"></span>${payLogo(p, true)}<span><b>${esc(L(p.name))}</b><small>${esc(L(p.sub))}</small></span></label>`).join('')}</div>
              <div class="alert err" id="pay-err" hidden style="margin-top:12px">${icon('info')}<div>${t('err.pay')}</div></div>
              <div id="payinfo"></div>
            </div>
          </form>
          <aside class="summary"><div class="card" id="co-summary"></div></aside>
        </div>
      </div>`,
      after: () => { renderCoDelivery(); renderCoSummary(); }
    };
  }
  function fillAddress(ad) {
    const f = $('#co-form');
    if (!f || !ad) return;
    const set = (n, v) => { const el = f.querySelector(`[name="${n}"]`); if (el) el.value = v || ''; };
    set('name', ad.name); set('phone', ad.phone); set('area', ad.area); set('street', ad.street);
    const s = f.querySelector('[name="state"]'); s.value = ad.state || '';
    const c = f.querySelector('[name="city"]'); c.innerHTML = cityOptions(ad.state, ad.city); c.disabled = !ad.state;
    const ow = f.querySelector('[data-other-wrap]'); ow.hidden = ad.city !== '__other'; set('other', ad.other);
    clearErrs(f); renderCoDelivery(); renderCoSummary();
    toast(t('co.addrFilled'));
  }
  function readAddress(form, errs) {
    const fd = new FormData(form);
    const v = (k) => String(fd.get(k) || '').trim();
    let ok = true;
    const err = (k, m) => { ok = false; if (errs !== false) setErr(form, k, m); };
    const name = v('name'), phone = normPhone(v('phone')), p2raw = v('phone2'), phone2 = p2raw ? normPhone(p2raw) : '';
    const state = v('state'), city = v('city'), other = v('other'), area = v('area'), street = v('street');
    if (name.length < 3) err('name', t('err.name'));
    if (!phone) err('phone', t('err.phone'));
    if (form.querySelector('[name="phone2"]') && p2raw && !phone2) err('phone2', t('err.phone'));
    if (!SMAP[state]) err('state', t('err.state'));
    if (!city) err('city', t('err.city'));
    if (city === '__other' && other.length < 2) err('other', t('err.other'));
    if (area.length < 2) err('area', t('err.area'));
    if (street.length < 3) err('street', t('err.street'));
    return { ok, addr: { name, phone, phone2: phone2 || '', state, city, other: city === '__other' ? other : '', area, street, notes: v('notes') } };
  }
  async function saveBackendAddress(address) {
    const state = SMAP[address.state];
    const cityRow = state.cities.find((item) => item[0] === address.city || item[1] === address.city);
    const city = address.city === '__other' ? address.other : (cityRow ? cityRow[0] : address.city);
    const stateName = state.name.en;
    const [statePath, cityPath] = await Promise.all([API.regions.byName(stateName), API.regions.byName(city)]);
    const stateIds = String(statePath || '').split(',').filter(Boolean), cityIds = String(cityPath || '').split(',').filter(Boolean);
    if (!stateIds.length || cityIds.length <= stateIds.length || !statePath || !cityPath || !String(cityPath).startsWith(String(statePath) + ',')) {
      throw new Error(apiCopy('This Sudan region is not present in the backend region database. Ask the backend team to load Sudan regions and freight rules.', 'هذه المنطقة غير موجودة في قاعدة مناطق الخادم. اطلب من فريق الخادم إضافة مناطق السودان وقواعد الشحن.'));
    }
    const path = [stateName, city].join(',');
    const detail = [address.area, address.street, address.notes].filter(Boolean).join(', ');
    const localPhone = normPhone(address.phone);
    const payload = { name: address.name, mobile: localPhone ? '+249' + localPhone.replace(/^0/, '') : address.phone, consigneeAddressPath: path, consigneeAddressIdPath: cityPath, detail, isDefault: false };
    return API.member.saveAddress(payload);
  }
  function newOrderId() {
    const d = new Date();
    let id;
    do { id = 'FF' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + Math.floor(1000 + Math.random() * 9000); }
    while (S.orders.some((o) => o.id === id));
    return id;
  }
  function submitCheckout(form) {
    clearErrs(form);
    const r = readAddress(form);
    let ok = r.ok;
    if (!CO.pay) { ok = false; $('#pay-err').hidden = false; }
    const refEl = $('#co-ref');
    const ref = refEl ? refEl.value.trim() : '';
    if (ref && !/^[A-Za-z0-9-]{4,30}$/.test(ref)) { ok = false; setErr(form, 'ref', t('err.ref')); }
    if (!ok) {
      toast(t('err.fix'), 'err');
      if (!focusFirstErr(form)) $('#co-pay-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const tt = totals(r.addr.state, CO.method);
    const ov = document.createElement('div');
    ov.className = 'processing';
    ov.innerHTML = `<div><div class="spinner"></div><b>${t('co.processing')}</b><p class="muted">${t('co.processingSub')}</p></div>`;
    document.body.appendChild(ov);
    const u = currentUser();
    const order = {
      id: newOrderId(), date: Date.now(), userId: u ? u.id : null,
      items: cartLines().map((l) => ({ id: l.id, name: l.p.name, img: l.p.img, price: linePrice(l), qty: l.qty, size: l.size, color: l.color, group: l.group })),
      address: r.addr, delivery: { method: CO.method, fee: tt.fee, days: tt.q.days },
      payment: { method: CO.pay, ref }, sub: tt.sub, disc: tt.disc, coupon: tt.disc || (tt.cp && tt.cp.ok) ? S.coupon : null,
      total: tt.total, status: 'placed'
    };
    // Open WhatsApp with the receipt right away, while still inside the customer's tap (browsers allow it then).
    try { window.open(receiptLink(order), '_blank', 'noopener'); } catch (e) { /* the confirmation page also has the button */ }
    if (CFG.orderEndpoint && /^https:\/\//.test(CFG.orderEndpoint)) {
      try {
        const pay = PAYMAP[order.payment.method];
        fetch(CFG.orderEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            _subject: 'New fanfei order ' + order.id,
            order_id: order.id,
            total: 'SDG ' + nf.format(order.total),
            payment: (pay ? pay.name.en : order.payment.method) + (order.payment.ref ? ' (ref ' + order.payment.ref + ')' : ''),
            delivery: order.delivery.method + ' — SDG ' + nf.format(order.delivery.fee),
            customer: order.address.name,
            phone: order.address.phone + (order.address.phone2 ? ' / ' + order.address.phone2 : ''),
            address: [SMAP[order.address.state].name.en, order.address.city === '__other' ? order.address.other : order.address.city, order.address.area, order.address.street, order.address.notes].filter(Boolean).join(' | '),
            items: order.items.map((it) => `${it.qty} x ${it.name.en}${it.size ? ' (' + it.size + ')' : ''}${it.color ? ' [' + it.color + ']' : ''}${it.group ? ' {group}' : ''} = SDG ${nf.format(it.price * it.qty)}`).join('\n'),
            coupon: order.coupon || ''
          })
        }).catch(() => { /* WhatsApp button remains available */ });
      } catch (e) { /* ignore */ }
    }
    setTimeout(() => {
      S.orders.unshift(order); save('orders');
      store.set('lastAddr', r.addr);
      S.loc = { state: r.addr.state, city: r.addr.city, other: r.addr.other }; save('loc');
      if (u) {
        u.addresses = arr(u.addresses);
        const same = u.addresses.some((x) => x.state === r.addr.state && x.city === r.addr.city && x.area === r.addr.area && x.street === r.addr.street);
        if (!same) { u.addresses.unshift(Object.assign({}, r.addr)); u.addresses = u.addresses.slice(0, 5); }
        if (!u.phone) u.phone = r.addr.phone;
        save('users');
      }
      S.cart = []; S.coupon = null; save('cart'); save('coupon');
      ov.remove();
      renderShell();
      go('#/order/' + order.id + '?new=1');
    }, 1300);
  }
  async function submitBackendCheckout(form) {
    const addressId = S.backendSelectedAddress;
    const shipping = S.backendSelectedShipping;
    if (!addressId || !shipping) { toast(apiCopy('Choose a valid address and delivery method first.', 'اختر عنواناً صالحاً وطريقة توصيل أولاً.'), 'err'); return; }
    const button = form.querySelector('[type="submit"]');
    if (button) { button.disabled = true; button.textContent = apiCopy('Creating order…', 'جارٍ إنشاء الطلب…'); }
    try {
      await API.cart.selectAddress(addressId, 'CART');
      await API.cart.selectShippingMethod(shipping, 'CART');
      const trade = await API.cart.createTrade({ way: 'CART', client: 'PC' });
      await Promise.all([loadBackendAccount(), loadBackendCart()]);
      renderShell();
      toast(apiCopy(`Unpaid order created${trade && trade.sn ? ` (${trade.sn})` : ''}. Payment setup is still required.`, `تم إنشاء طلب غير مدفوع${trade && trade.sn ? ` (${trade.sn})` : ''}. يلزم إعداد الدفع.`), 'info');
      go('#/account/orders');
    } catch (error) {
      if (button) { button.disabled = false; button.textContent = apiCopy('Create unpaid order', 'إنشاء طلب غير مدفوع'); }
      toast(error.message || 'Unable to create the order.', 'err');
    }
  }

  /* ---------------- Pages: Order & tracking ---------------- */
  const STEPS = ['placed', 'confirmed', 'shipped', 'delivered'];
  /* WhatsApp order receipt sent to the store owner (always in English). */
  function receiptText(o) {
    const pay = PAYMAP[o.payment.method];
    const st = SMAP[o.address.state];
    const sdg = (n) => 'SDG ' + nf.format(Math.round(n));
    const city = o.address.city === '__other' ? o.address.other : o.address.city;
    const d = o.delivery.days || [0, 0];
    const days = d[0] === 0 ? 'same day or next day' : `${d[0]}-${d[1]} days`;
    let when;
    try { when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(o.date)); }
    catch (e) { when = new Date(o.date).toLocaleString(); }
    const L1 = [
      `Dear ${CFG.ownerName || 'Tarig Alnaeem'},`,
      'You received a new order on fanfei.',
      '',
      '*ORDER RECEIPT*',
      `Order no: ${o.id}`,
      `Date: ${when}`,
      '',
      '*Customer*',
      `Name: ${o.address.name}`,
      `Phone: ${o.address.phone}${o.address.phone2 ? ' / ' + o.address.phone2 : ''}`,
      '',
      '*Delivery location*',
      `State: ${st ? st.name.en : o.address.state}`,
      `City: ${city}`,
      `Area: ${o.address.area}`,
      `Street / landmark: ${o.address.street}`
    ];
    if (o.address.notes) L1.push(`Notes: ${o.address.notes}`);
    L1.push(`Delivery: ${o.delivery.method === 'express' ? 'Express' : 'Standard'} (${days})`, '', '*Cart details*');
    o.items.forEach((it, i) => {
      const extra = [it.size ? 'Size ' + it.size : '', it.color ? 'Color ' + it.color : '', it.group ? 'Group price' : ''].filter(Boolean).join(', ');
      L1.push(`${i + 1}. ${it.name.en}${extra ? ' (' + extra + ')' : ''}`);
      L1.push(`   ${it.qty} x ${sdg(it.price)} = ${sdg(it.price * it.qty)}`);
    });
    L1.push('', `Subtotal: ${sdg(o.sub)}`);
    if (o.disc) L1.push(`Coupon discount${o.coupon ? ' (' + o.coupon + ')' : ''}: -${sdg(o.disc)}`);
    L1.push(`Delivery fee: ${o.delivery.fee === 0 ? 'Free' : sdg(o.delivery.fee)}`, `*TOTAL: ${sdg(o.total)}*`, '', '*Payment*', `Method: ${pay ? pay.name.en : o.payment.method}`);
    if (pay && pay.type === 'transfer') L1.push(`Transaction no: ${o.payment.ref || 'not provided yet'}`);
    if (pay && pay.type === 'cod') L1.push(`Collect ${sdg(o.total)} in cash on delivery`);
    return L1.join('\n');
  }
  const receiptLink = (o) => `https://wa.me/${CFG.orderWhatsapp || CFG.contact.whatsapp}?text=${encodeURIComponent(receiptText(o))}`;
  function payStatus(o) {
    const p = PAYMAP[o.payment.method];
    if (o.status === 'cancelled') return ['cancelled', t('status.cancelled')];
    if (!p || p.type === 'cod') return ['pending', t('pay.statusCod')];
    return o.payment.ref ? ['pending', t('pay.statusVerify')] : ['pending', t('pay.statusAwait')];
  }
  function confetti() {
    const colors = ['#F47B20', '#0E9F9A', '#F5B301', '#E11D74', '#2563EB', '#16A34A'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('span');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.setProperty('--x', (Math.random() * 200 - 100) + 'px');
      c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      c.style.setProperty('--t', (1.8 + Math.random() * 1.6) + 's');
      c.style.animationDelay = Math.random() * 0.4 + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 4200);
    }
  }
  function pageOrder(id, q) {
    const o = S.orders.find((x) => x.id === id);
    if (!o) {
      return { title: t('page.track'), html: `<div class="container" style="margin-top:24px">${emptyState('package', t('track.notFound'), t('track.notFoundSub'), [['#/track', t('page.track'), 'btn-primary'], ['#/contact', t('page.contact'), 'btn-outline']])}</div>` };
    }
    if (API_MODE) return pageBackendOrder(o);
    const isNew = q.get('new') === '1';
    const pay = PAYMAP[o.payment.method];
    const ps = payStatus(o);
    const idx = Math.max(0, STEPS.indexOf(o.status));
    const stepIcons = ['check', 'shield', 'truck', 'home'];
    const needsPay = pay && pay.type === 'transfer' && !o.payment.ref && o.status !== 'cancelled';
    return {
      title: t('order.title', { id: o.id }),
      html: `<div class="container">
        ${crumbs([[t('nav.home'), '#/'], [t('order.crumb')]])}
        ${isNew ? `<div class="card success reveal in"><div class="check-anim"><svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="44"/><path d="M30 50l12 12 24-26"/></svg></div><h1>${t('order.thanks')}</h1><p>${t('order.thanksSub')}</p><div class="order-id">${icon('package', 'i-sm')}${esc(o.id)}</div><p style="margin-top:16px">${t('order.waNote')}</p><a class="btn btn-wa btn-lg no-print" style="margin-top:12px" href="${receiptLink(o)}" target="_blank" rel="noopener">${icon('chat')}${t('order.wa')}</a></div>` : `<h1 class="pg-title">${t('order.title', { id: `<span class="num">${esc(o.id)}</span>` })}</h1>`}
        ${needsPay ? `<div class="card reveal in" style="margin-top:16px;border:2px solid var(--orange-100)"><h2 class="card-title">${icon('banknote')}${t('order.completePay', { name: esc(L(pay.name)) })}</h2><div class="acct"><div><span>${t('pay.accName')}</span><b>${esc(pay.accountName)}</b></div><div><span>${t('pay.accNo')}</span><span><b>${esc(pay.accountNumber)}</b> <button class="copy" type="button" data-act="copy" data-text="${esc(pay.accountNumber)}">${icon('copy')}${t('common.copy')}</button></span></div><div><span>${t('pay.amount')}</span><b>${money(o.total)}</b></div></div><p class="muted">${t('order.sendRef')}</p></div>` : ''}
        <div class="card reveal in" style="margin-top:16px">
          <div class="oc-head" style="margin-bottom:16px"><div><b class="num">${esc(o.id)}</b><div class="muted" style="font-size:13px">${t('order.placedOn', { date: fmtDate(o.date, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) })}</div></div><span class="status ${o.status}">${t('status.' + o.status)}</span></div>
          ${o.status === 'cancelled' ? `<div class="alert err">${icon('info')}<div>${t('order.cancelledNote')}</div></div>` : `
          <div class="timeline"><span class="tl-fill" style="width:${(idx / 3) * 75}%"></span>${STEPS.map((s, i) => `<div class="tl-step ${i <= idx ? 'on' : ''} ${i === idx ? 'cur' : ''}"><span class="dot">${icon(stepIcons[i])}</span>${t('status.' + s)}</div>`).join('')}</div>
          <p class="muted" style="text-align:center;margin-top:12px;font-size:14px">${t('order.eta', { date: etaText(o.delivery.days) })}</p>`}
        </div>
        <div class="order-grid" style="margin-top:16px">
          <div class="card reveal"><h3 class="card-title">${icon('mapPin')}${t('order.deliverTo')}</h3><div class="kv"><b>${esc(o.address.name)}</b><span class="num">${esc(o.address.phone)}${o.address.phone2 ? ' · ' + esc(o.address.phone2) : ''}</span><span>${esc(placeLabel(o.address))}</span><span>${esc(o.address.area)} — ${esc(o.address.street)}</span>${o.address.notes ? `<span class="muted">${esc(o.address.notes)}</span>` : ''}<span class="muted">${t('co.' + o.delivery.method)} · ${daysText(o.delivery.days)}</span></div></div>
          <div class="card reveal" style="--d:1"><h3 class="card-title">${icon('card')}${t('co.payment')}</h3><div class="kv"><span style="display:flex;align-items:center;gap:10px">${pay ? `${payLogo(pay, true)}<b>${esc(L(pay.name))}</b>` : ''}</span>${o.payment.ref ? `<span>${t('pay.refShort')}: <b class="num">${esc(o.payment.ref)}</b></span>` : ''}<span><span class="status ${ps[0]}">${ps[1]}</span></span></div></div>
        </div>
        <div class="card reveal" style="margin-top:16px">
          <h3 class="card-title">${icon('package')}${t('order.items')}</h3>
          ${o.items.map((it) => `<div class="mini-item" style="margin-bottom:10px"><span class="mi-img">${img(it.img, 100, 100, L(it.name))}<em>${it.qty}</em></span><span><a class="mi-name" href="#/product/${it.id}">${esc(L(it.name))}</a><span class="cl-meta">${it.size ? `<span>${t('pd.size')}: ${esc(sizeLabel(it.size))}</span>` : ''}${it.group ? `<span>${t('group.badge')}</span>` : ''}</span></span><b>${money(it.price * it.qty)}</b></div>`).join('')}
          <div style="max-width:380px;margin-inline-start:auto;margin-top:10px">
            <div class="sum-row"><span>${t('sum.subtotalShort')}</span><b>${money(o.sub)}</b></div>
            ${o.disc ? `<div class="sum-row disc"><span>${t('sum.discount')}${o.coupon ? ` (<span class="num">${esc(o.coupon)}</span>)` : ''}</span><b>−${money(o.disc)}</b></div>` : ''}
            <div class="sum-row"><span>${t('sum.delivery')}</span><b>${o.delivery.fee === 0 ? `<span style="color:var(--green)">${t('sum.free')}</span>` : money(o.delivery.fee)}</b></div>
            <div class="sum-row total"><span>${t('sum.total')}</span><b>${money(o.total)}</b></div>
          </div>
        </div>
        <div class="no-print" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
          <a class="btn btn-wa" href="${receiptLink(o)}" target="_blank" rel="noopener">${icon('chat')}${t('order.wa')}</a>
          <button class="btn btn-outline" type="button" data-act="print">${icon('printer')}${t('order.print')}</button>
          <button class="btn btn-outline" type="button" data-act="reorder" data-id="${esc(o.id)}">${icon('refresh')}${t('order.reorder')}</button>
          ${o.status === 'placed' ? `<button class="btn btn-ghost" type="button" data-act="cancel-order" data-id="${esc(o.id)}">${t('order.cancel')}</button>` : ''}
          <a class="btn btn-primary" href="#/" style="margin-inline-start:auto">${t('cart.continue')}</a>
        </div>
      </div>`,
      after: () => { if (isNew) { confetti(); try { history.replaceState(null, '', '#/order/' + o.id); } catch (e) { /* ignore */ } } }
    };
  }
  function pageBackendOrder(order) {
    const raw = order.raw || {};
    const status = backendText(raw.orderStatus || raw.status || order.status);
    const paymentStatus = backendText(raw.payStatus || raw.paymentStatus || raw.payStatusName || '');
    return {
      title: t('order.title', { id: order.id }),
      html: `<div class="container">${crumbs([[t('nav.home'), '#/'], [t('nav.account'), '#/account/orders'], [t('order.crumb')]])}
        <h1 class="pg-title">${apiCopy('Order', 'الطلب')} <span class="num">${esc(order.id)}</span></h1>
        <div class="card" style="margin-top:16px"><div class="oc-head"><div><b>${apiCopy('Order status', 'حالة الطلب')}</b><div class="muted">${fmtDate(order.date, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div></div><span class="status ${order.status}">${esc(status)}</span></div>${paymentStatus ? `<p class="muted">${apiCopy('Payment status', 'حالة الدفع')}: ${esc(paymentStatus)}</p>` : ''}</div>
        <div class="card" style="margin-top:16px"><h2 class="card-title">${icon('mapPin')}${apiCopy('Delivery details', 'تفاصيل التوصيل')}</h2><div class="kv"><b>${esc(order.address.name)}</b><span>${esc(order.address.phone)}</span><span>${esc(placeLabel(order.address))}</span><span>${esc(order.address.street || '')}</span></div></div>
        <div class="card" style="margin-top:16px"><h2 class="card-title">${icon('package')}${t('order.items')}</h2>${order.items.map((item) => `<div class="mini-item"><span class="mi-img">${img(item.img, 100, 100, L(item.name))}<em>${item.qty}</em></span><a class="mi-name" href="#/product/${esc(item.id)}">${esc(L(item.name))}</a><b>${money(item.price * item.qty)}</b></div>`).join('')}<div class="sum-row total"><span>${t('sum.total')}</span><b>${money(order.total)}</b></div></div>
        ${backendOrderTrackingHTML()}
        <div class="no-print" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">${order.status === 'placed' ? `<button class="btn btn-outline" type="button" data-act="cancel-order" data-id="${esc(order.id)}">${t('order.cancel')}</button>` : ''}${order.status === 'shipped' ? `<button class="btn btn-primary" type="button" data-act="receive-order" data-id="${esc(order.id)}">${apiCopy('Confirm receipt', 'تأكيد الاستلام')}</button>` : ''}<a class="btn btn-outline" href="#/account/orders">${apiCopy('All orders', 'كل الطلبات')}</a><a class="btn btn-outline" href="#/">${t('cart.continue')}</a></div>
      </div>`
    };
  }
  function backendOrderTrackingHTML() {
    const packages = arr(S.backendOrderPackages);
    if (!packages.length) return '';
    const events = (value) => arr(value).map((event) => {
      const item = obj(event);
      const time = item.AcceptTime || item.acceptTime || item.time || item.datetime || item.createTime || '';
      const detail = item.AcceptStation || item.acceptStation || item.context || item.description || item.station || item.remark || '';
      const text = typeof event === 'string' ? event : detail || JSON.stringify(event);
      return `<li>${time ? `<b>${esc(time)}</b> · ` : ''}${esc(text)}</li>`;
    }).join('');
    return `<div class="card" style="margin-top:16px"><h2 class="card-title">${icon('truck')}${apiCopy('Shipment tracking', 'تتبع الشحنة')}</h2>${packages.map((item) => {
      const tracking = obj(item.traces), points = events(tracking.traces);
      const carrier = item.logisticsName || tracking.shipper || '';
      const number = item.logisticsNo || tracking.logisticCode || '';
      return `<div class="kv" style="margin-top:14px"><b>${esc(carrier || apiCopy('Delivery package', 'شحنة التوصيل'))}</b>${number ? `<span>${apiCopy('Tracking number', 'رقم التتبع')}: <span class="num">${esc(number)}</span></span>` : ''}${item.status ? `<span>${esc(backendText(item.status))}</span>` : ''}${points ? `<ul class="prose" style="margin:6px 0 0;padding-inline-start:20px">${points}</ul>` : `<span class="muted">${apiCopy('No tracking updates have been returned yet.', 'لم تصل تحديثات للتتبع بعد.')}</span>`}</div>`;
    }).join('')}</div>`;
  }
  function pageTrack() {
    const userId = API_MODE ? S.backendUser && S.backendUser.id : S.session;
    const mine = S.orders.filter((o) => !o.userId || o.userId === userId).slice(0, 5);
    return {
      title: t('page.track'),
      html: `<div class="container" style="max-width:720px">
        ${crumbs([[t('nav.home'), '#/'], [t('page.track')]])}
        <div class="card reveal in">
          <h1 class="card-title" style="font-size:24px">${icon('package')}${t('page.track')}</h1>
          <p class="muted" style="margin-bottom:16px">${t('track.sub')}</p>
          <form data-form="track" novalidate style="display:flex;gap:10px;flex-wrap:wrap"><div class="field" style="flex:1;min-width:220px;margin:0"><input class="input" name="id" placeholder="${esc(t('track.ph'))}" aria-label="${esc(t('track.ph'))}" autocapitalize="characters"><span class="msg">${t('track.notFound')}</span></div><button class="btn btn-primary" type="submit">${t('track.btn')}</button></form>
        </div>
        ${mine.length ? `<div class="card reveal"><h2 class="card-title">${t('track.recent')}</h2><div class="orders-list">${mine.map(orderCard).join('')}</div></div>` : ''}
      </div>`
    };
  }
  function orderCard(o) {
    return `<div class="order-card"><div class="oc-head"><div><b>${esc(o.id)}</b><div class="muted" style="font-size:13px">${fmtDate(o.date)}</div></div><span class="status ${o.status}">${t('status.' + o.status)}</span></div>
      <div class="oc-imgs">${o.items.slice(0, 6).map((it) => img(it.img, 108, 108, L(it.name))).join('')}</div>
      <div class="oc-foot"><span>${pl('pl.item', o.items.reduce((a, it) => a + it.qty, 0))} · <b>${money(o.total)}</b></span>${API_MODE && o.status === 'shipped' ? `<button class="btn btn-sm btn-outline" type="button" data-act="receive-order" data-id="${esc(o.id)}">${apiCopy('Confirm receipt', 'تأكيد الاستلام')}</button>` : ''}<a class="btn btn-sm btn-outline" href="#/order/${esc(o.id)}">${t('order.view')}${icon('arrowR', 'flip')}</a></div></div>`;
  }

  /* ---------------- Pages: Wishlist, Group buy, Coupons ---------------- */
  function pageWishlist() {
    const list = S.wish.map(pById).filter(Boolean);
    return {
      title: t('nav.wishlist'),
      html: `<div class="container">
        ${crumbs([[t('nav.home'), '#/'], [t('nav.wishlist')]])}
        <div class="sec-head" style="margin-bottom:18px"><h1 class="sec-title">${icon('heart')}${t('nav.wishlist')} <span class="muted" style="font-size:18px">(${list.length})</span></h1>${list.length ? `<button class="btn btn-primary btn-sm" type="button" data-act="wish-all">${icon('cartPlus', 'i-sm')}${t('wish.addAll')}</button>` : ''}</div>
        ${list.length ? `<div class="grid">${list.map((p, i) => card(p, { i })).join('')}</div>` : emptyState('heart', t('wish.emptyTitle'), t('wish.emptySub'), [['#/winning', t('nav.winning'), 'btn-primary'], ['#/deals', t('nav.deals'), 'btn-outline']])}
      </div>`
    };
  }
  function pageGroup() {
    if (API_MODE) return backendFeatureNotice(t('nav.group'), apiCopy('Group-buy campaigns are not available from the connected buyer API yet.', 'حملات الشراء الجماعي غير متاحة حالياً من واجهة المشتري المتصلة.'));
    const list = PRODUCTS.filter((p) => p.group);
    return {
      title: t('nav.group'),
      html: `<div class="container">
        ${crumbs([[t('nav.home'), '#/'], [t('nav.group')]])}
        <div class="pagehead reveal in" style="--c1:#BE185D;--c2:#F472B6">${img('1483985988355-763728e1935b', 700, 300, '', true)}<div><h1><span class="ph-ico">${icon('users')}</span>${t('nav.group')}</h1><p>${t('group.pageSub')}</p></div></div>
        <div class="stats" style="grid-template-columns:repeat(3,1fr)">${[['users', 'group.s1'], ['share', 'group.s2'], ['ticket', 'group.s3']].map((s, i) => `<div class="stat reveal" style="--d:${i};background:#FDF2F8;text-align:start;display:flex;gap:12px;align-items:center"><span class="trust-ico" style="background:#fff;color:#E11D74">${icon(s[0])}</span><span style="color:#831843">${t(s[1])}</span></div>`).join('')}</div>
        <div class="gb-grid">${list.map(gbCard).join('')}</div>
      </div>`
    };
  }
  function pageCoupons() {
    if (API_MODE) {
      const coupons = S.backendCouponTemplates;
      const owned = new Set(S.backendMemberCoupons.map((item) => String(item.couponId || '')));
      const couponCard = (coupon, i) => {
        const id = String(coupon.id || '');
        const benefit = String(coupon.couponType || '').toUpperCase() === 'POINT'
          ? `${Number(coupon.couponDiscount || 0)}% ${apiCopy('off', 'خصم')}`
          : `${money(Number(coupon.price || 0))} ${apiCopy('off', 'خصم')}`;
        const threshold = Number(coupon.consumeThreshold || 0);
        const remaining = Number(coupon.publishNum || 0) > 0 ? Math.max(0, Number(coupon.publishNum) - Number(coupon.receivedNum || 0)) : null;
        const received = id && owned.has(id);
        const label = received ? apiCopy('Collected', 'تم الاستلام') : currentUser() ? apiCopy('Collect', 'استلام') : apiCopy('Sign in to collect', 'سجّل الدخول للاستلام');
        const end = coupon.endTime ? new Date(coupon.endTime) : null;
        const expiry = end && !Number.isNaN(end.getTime()) ? `${apiCopy('Valid until', 'صالح حتى')} ${fmtDate(end, { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
        const description = backendText(coupon.description || '');
        return `<article class="coupon reveal" style="--cbg:#FFF7E6;--cbd:#F59E0B;--cfg:#92400E;--d:${i}"><span class="c-ico">${icon('ticket')}</span><div><b>${esc(backendText(coupon.couponName || apiCopy('Marketplace coupon', 'قسيمة السوق')))}</b><strong>${benefit}</strong><small>${threshold ? `${apiCopy('Minimum spend', 'الحد الأدنى للشراء')}: ${money(threshold)}` : apiCopy('No minimum spend', 'دون حد أدنى للشراء')}</small>${description ? `<small>${esc(description)}</small>` : ''}${expiry ? `<small>${esc(expiry)}</small>` : ''}${remaining != null ? `<small>${apiCopy('Remaining', 'المتبقي')}: ${nf.format(remaining)}</small>` : ''}</div><button class="btn btn-sm btn-white" type="button" data-act="claim-coupon" data-id="${esc(id)}" ${received || !id ? 'disabled' : ''}>${received ? icon('check', 'i-sm') : ''}${label}</button></article>`;
      };
      const memberCards = S.backendMemberCoupons.map((coupon, i) => {
        const template = S.backendCouponTemplates.find((item) => String(item.id) === String(coupon.couponId));
        const name = backendText(template && template.couponName || coupon.storeName || apiCopy('Marketplace coupon', 'قسيمة السوق'));
        const amount = String(coupon.couponType || '').toUpperCase() === 'POINT' ? `${Number(coupon.discount || 0)}%` : money(Number(coupon.price || 0));
        const status = backendText(coupon.memberCouponStatus || '');
        const end = coupon.endTime ? new Date(coupon.endTime) : null;
        const expiry = end && !Number.isNaN(end.getTime()) ? `${apiCopy('Expires', 'ينتهي')}: ${fmtDate(end, { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
        return `<article class="coupon reveal" style="--cbg:#ECFDF5;--cbd:#34D399;--cfg:#047857;--d:${i}"><span class="c-ico">${icon('ticket')}</span><div><b>${esc(name)}</b><strong>${amount}</strong><small>${esc(status)}${expiry ? ` · ${esc(expiry)}` : ''}</small></div></article>`;
      }).join('');
      return {
        title: t('nav.coupons'),
        html: `<div class="container">${crumbs([[t('nav.home'), '#/'], [t('nav.coupons')]])}<h1 class="pg-title">${icon('ticket')}${t('nav.coupons')}</h1>
          ${currentUser() ? `<section class="section"><div class="sec-head"><h2 class="sec-title">${apiCopy('My coupons', 'قسائمي')}</h2></div>${memberCards ? `<div class="coupons">${memberCards}</div>` : `<div class="empty"><p>${apiCopy('You have not collected any coupons yet.', 'لم تستلم أي قسائم بعد.')}</p></div>`}</section>` : `<p class="muted">${apiCopy('Collect eligible offers and use them at checkout.', 'استلم العروض المتاحة واستخدمها عند إتمام الشراء.')}</p>`}
          <section class="section"><div class="sec-head"><h2 class="sec-title">${apiCopy('Available coupons', 'القسائم المتاحة')}</h2></div>${coupons.length ? `<div class="coupons">${coupons.map(couponCard).join('')}</div>` : `<div class="empty"><h2>${apiCopy('No coupons available', 'لا توجد قسائم متاحة')}</h2><p>${apiCopy('The marketplace has no active coupon offers right now.', 'لا توجد عروض قسائم نشطة في السوق حالياً.')}</p></div>`}</section>
        </div>`
      };
    }
    return {
      title: t('nav.coupons'),
      html: `<div class="container">
        ${crumbs([[t('nav.home'), '#/'], [t('nav.coupons')]])}
        <div class="pagehead reveal in" style="--c1:#5B21B6;--c2:#A78BFA">${img('1607083206869-4c7672e72a8a', 700, 300, '', true)}<div><h1><span class="ph-ico">${icon('ticket')}</span>${t('nav.coupons')}</h1><p>${t('coupon.pageSub')}</p></div></div>
        <div class="coupons" style="margin-top:22px">${couponsHTML()}</div>
        <div class="card reveal" style="margin-top:22px"><h2 class="card-title">${icon('help')}${t('coupon.howTitle')}</h2><ol class="prose" style="padding-inline-start:22px;margin:0">${['coupon.how1', 'coupon.how2', 'coupon.how3'].map((k) => `<li>${t(k)}</li>`).join('')}</ol></div>
      </div>`
    };
  }
  function backendFeatureNotice(title, message) {
    return { title, html: `<div class="container">${crumbs([[t('nav.home'), '#/'], [title]])}<div class="card" style="margin:28px auto;max-width:720px;text-align:center;padding:32px"><h1>${esc(title)}</h1><p class="muted">${esc(message)}</p><a class="btn btn-primary" href="#/">${t('common.backHome')}</a></div></div>` };
  }

  /* ---------------- Pages: Auth & account ---------------- */
  function safeRedirect(r) { return r && /^\/[\w\-/]*$/.test(r) && r.indexOf('//') < 0 ? r : ''; }
  function pageAuth(mode, q) {
    const redirect = safeRedirect(q.get('r'));
    if (currentUser()) return { html: '<div class="boot"><div class="spinner"></div></div>', after: () => location.replace('#' + (redirect || '/account')) };
    const rq = redirect ? '?r=' + encodeURIComponent(redirect) : '';
    const login = mode === 'login';
    return {
      title: login ? t('auth.signin') : t('auth.signup'),
      html: `<div class="container">
        <div class="auth reveal in">
          <div class="auth-side">
            <a class="logo" href="#/">${LOGO}<span>fanfei</span></a>
            <div><h2>${login ? t('auth.sideTitleIn') : t('auth.sideTitleUp')}</h2>
              <ul>${[['truck', 'auth.b1'], ['heart', 'auth.b2'], ['package', 'auth.b3'], ['ticket', 'auth.b4']].map((b) => `<li>${icon(b[0])}${t(b[1])}</li>`).join('')}</ul></div>
            ${API_MODE ? '' : `<div class="paychips">${PAYS.slice(0, 3).map(paychip).join('')}</div>`}
          </div>
          <div class="auth-form">
            <div class="auth-tabs"><a href="#/login${rq}" class="${login ? 'on' : ''}">${t('auth.signin')}</a><a href="#/signup${rq}" class="${login ? '' : 'on'}">${t('auth.signup')}</a></div>
            <h1>${login ? t('auth.welcomeBack') : t('auth.create')}</h1>
            <p>${login ? t('auth.inSub') : t('auth.upSub')}</p>
            ${login ? `
            <form data-form="login" data-r="${esc(redirect)}" novalidate>
              <div class="field"><label for="li-id">${t('auth.idLabel')}</label><input class="input" id="li-id" name="id" autocomplete="username" placeholder="${esc(t('auth.idPh'))}"><span class="msg">${t('err.id')}</span></div>
              ${pwField('password', t('auth.password'), 'li-pw', 'current-password')}
              ${API_MODE ? '' : `<div style="display:flex;justify-content:flex-end;margin:-4px 0 14px"><button class="btn btn-ghost" type="button" data-act="forgot">${t('auth.forgot')}</button></div>`}
              <div class="alert err" id="auth-err" hidden style="margin-bottom:14px">${icon('info')}<div>${t('auth.wrong')}</div></div>
              <button class="btn btn-primary btn-lg btn-block" type="submit">${t('auth.signin')}</button>
            </form>
            ${API_MODE ? `<div class="card" style="margin-top:18px"><h2 class="card-title">${apiCopy('Sign in with SMS', 'تسجيل الدخول برمز SMS')}</h2><form data-form="sms-login" data-r="${esc(redirect)}" novalidate>
              <div class="field"><label for="sms-li-phone">${t('f.phone')}</label><div class="phone"><span>+249</span><input class="input" id="sms-li-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="9X XXX XXXX" required></div><span class="msg">${t('err.phone')}</span></div>
              <div class="field"><label for="sms-li-code">${apiCopy('SMS verification code', 'رمز التحقق عبر الرسائل')}</label><div style="display:flex;gap:8px"><input class="input" id="sms-li-code" name="code" inputmode="numeric" autocomplete="one-time-code" required><button class="btn btn-outline" type="button" data-act="send-sms" data-type="LOGIN">${apiCopy('Send code', 'إرسال الرمز')}</button></div><span class="msg">${t('err.id')}</span></div>
              <div class="alert err" id="sms-auth-err" hidden style="margin-bottom:14px">${icon('info')}<div>${apiCopy('Sign in failed. Please try again.', 'فشل تسجيل الدخول. حاول مرة أخرى.')}</div></div><button class="btn btn-outline btn-lg btn-block" type="submit">${apiCopy('Continue with SMS', 'المتابعة عبر SMS')}</button>
            </form></div>` : ''}
            <p class="auth-foot">${t('auth.noAccount')} <a href="#/signup${rq}">${t('auth.signup')}</a></p>` : `
            <form data-form="signup" data-r="${esc(redirect)}" novalidate>
              <div class="field"><label for="su-name">${t('f.fullName')}</label><input class="input" id="su-name" name="name" autocomplete="name"><span class="msg">${t('err.name')}</span></div>
              <div class="field"><label for="su-phone">${t('f.phone')}</label><div class="phone"><span>+249</span><input class="input" id="su-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="9X XXX XXXX"></div><span class="msg">${t('err.phone')}</span></div>
              ${API_MODE ? '' : `<div class="field"><label for="su-email">${t('f.email')} <span class="optl">(${t('common.optional')})</span></label><input class="input" id="su-email" name="email" type="email" autocomplete="email"><span class="msg">${t('err.email')}</span></div>`}
              ${API_MODE ? `<div class="form-grid"><div class="field"><label for="su-code">${apiCopy('SMS verification code', 'رمز التحقق عبر الرسائل')}</label><div style="display:flex;gap:8px"><input class="input" id="su-code" name="code" inputmode="numeric" autocomplete="one-time-code" required><button class="btn btn-outline" type="button" data-act="send-sms">${apiCopy('Send code', 'إرسال الرمز')}</button></div><span class="msg">${t('err.id')}</span></div></div>` : ''}
              ${pwField('password', t('auth.password'), 'su-pw', 'new-password')}
              ${pwField('confirm', t('auth.confirm'), 'su-pw2', 'new-password')}
              <div class="field"><label class="checkline"><input type="checkbox" name="terms" value="1"><span>${t('auth.agree')} <a href="#/policies?s=terms">${t('pol.terms')}</a> · <a href="#/policies?s=privacy">${t('pol.privacy')}</a></span></label><span class="msg">${t('err.terms')}</span></div>
              <button class="btn btn-primary btn-lg btn-block" type="submit">${t('auth.signup')}</button>
            </form>
            <p class="auth-foot">${t('auth.haveAccount')} <a href="#/login${rq}">${t('auth.signin')}</a></p>`}
          </div>
        </div>
      </div>`
    };
  }
  function pageAccount(tab) {
    const u = currentUser();
    if (!u) return { html: '<div class="boot"><div class="spinner"></div></div>', after: () => location.replace('#/login?r=' + encodeURIComponent('/account' + (tab ? '/' + tab : ''))) };
    tab = ['orders', 'addresses', 'profile', 'security'].indexOf(tab) >= 0 ? tab : 'orders';
    const orders = S.orders.filter((o) => o.userId === u.id);
    const addrs = arr(u.addresses);
    let body = '';
    if (tab === 'orders') {
      body = `<div class="card"><h2 class="card-title">${icon('package')}${t('acc.orders')}</h2>${orders.length ? `<div class="orders-list">${orders.map(orderCard).join('')}</div>` : `<div class="empty" style="box-shadow:none;padding:30px 10px"><div class="empty-ico">${icon('package')}</div><h2>${t('acc.noOrders')}</h2><p>${t('acc.noOrdersSub')}</p><div class="btns"><a class="btn btn-primary" href="#/winning">${t('cart.startShopping')}</a></div></div>`}</div>`;
    } else if (tab === 'addresses') {
      body = `<div class="card"><h2 class="card-title">${icon('mapPin')}${t('acc.addresses')}</h2>
        ${addrs.length ? addrs.map((a, i) => `<div class="addr-card"><div class="kv"><b>${esc(a.name)}</b><span class="num">${esc(a.phone)}</span><span>${esc(placeLabel(a))}</span><span class="muted">${esc(a.area)} — ${esc(a.street)}</span></div><button class="cl-rm" type="button" data-act="del-addr" data-i="${i}" aria-label="${t('common.remove')}">${icon('trash')}</button></div>`).join('') : `<p class="muted">${t('acc.noAddr')}</p>`}
        </div>
        <div class="card"><h2 class="card-title">${icon('plus')}${t('acc.addAddr')}</h2>
          <form data-form="address" novalidate><div class="form-grid">
            <div class="field"><label for="ad-name">${t('f.fullName')}</label><input class="input" id="ad-name" name="name" value="${esc(u.name)}"><span class="msg">${t('err.name')}</span></div>
            <div class="field"><label for="ad-phone">${t('f.phone')}</label><div class="phone"><span>+249</span><input class="input" id="ad-phone" name="phone" type="tel" inputmode="tel" value="${esc(u.phone || '')}"></div><span class="msg">${t('err.phone')}</span></div>
            ${stateCityFields(S.loc || {}, 'ad')}
            <div class="field"><label for="ad-area">${t('f.area')}</label><input class="input" id="ad-area" name="area" placeholder="${esc(t('f.areaPh'))}"><span class="msg">${t('err.area')}</span></div>
            <div class="field full"><label for="ad-street">${t('f.street')}</label><textarea class="input" id="ad-street" name="street" rows="2" placeholder="${esc(t('f.streetPh'))}"></textarea><span class="msg">${t('err.street')}</span></div>
          </div><button class="btn btn-primary" type="submit">${t('acc.saveAddr')}</button></form>
        </div>`;
    } else if (tab === 'profile') {
      body = `<div class="card"><h2 class="card-title">${icon('user')}${t('acc.profile')}</h2>
        <form data-form="profile" novalidate style="max-width:520px">
          <div class="field"><label for="pf-name">${t('f.fullName')}</label><input class="input" id="pf-name" name="name" value="${esc(u.name)}"><span class="msg">${t('err.name')}</span></div>
          ${API_MODE ? `<p class="muted">${apiCopy('The current buyer API only allows changing the display name here. Phone and email changes are not exposed by this backend.', 'تتيح واجهة المشتري الحالية تغيير الاسم المعروض فقط. لا تدعم تغيير الهاتف أو البريد الإلكتروني.')}</p>` : `<div class="field"><label for="pf-phone">${t('f.phone')}</label><div class="phone"><span>+249</span><input class="input" id="pf-phone" name="phone" type="tel" inputmode="tel" value="${esc(u.phone || '')}"></div><span class="msg">${t('err.phone')}</span></div><div class="field"><label for="pf-email">${t('f.email')} <span class="optl">(${t('common.optional')})</span></label><input class="input" id="pf-email" name="email" type="email" value="${esc(u.email || '')}"><span class="msg">${t('err.email')}</span></div>`}
          <button class="btn btn-primary" type="submit">${t('acc.saveChanges')}</button>
        </form></div>`;
    } else {
      body = `<div class="card"><h2 class="card-title">${icon('key')}${t('acc.security')}</h2>
        <form data-form="password" novalidate style="max-width:520px">
          ${pwField('current', t('acc.currentPw'), 'pw-cur', 'current-password')}
          ${pwField('password', t('acc.newPw'), 'pw-new', 'new-password')}
          ${pwField('confirm', t('auth.confirm'), 'pw-new2', 'new-password')}
          <button class="btn btn-primary" type="submit">${t('acc.updatePw')}</button>
        </form></div>`;
    }
    const nav = [['orders', 'package', 'acc.orders'], ['addresses', 'mapPin', 'acc.addresses'], ['profile', 'user', 'acc.profile'], ['security', 'key', 'acc.security']];
    return {
      title: t('nav.account'),
      html: `<div class="container">
        ${crumbs([[t('nav.home'), '#/'], [t('nav.account')]])}
        <div class="acc">
          <aside class="acc-side reveal in">
            <div class="acc-user"><span class="avatar">${esc(u.name.charAt(0).toUpperCase())}</span><div><b>${esc(u.name)}</b><small class="num">${esc(u.phone || u.email || '')}</small><br><small>${t('acc.since', { date: fmtDate(u.created, { month: 'long', year: 'numeric' }) })}</small></div></div>
            <nav class="acc-nav">${nav.map((n) => `<a href="#/account/${n[0]}" class="${tab === n[0] ? 'on' : ''}">${icon(n[1])}${t(n[2])}</a>`).join('')}<a href="#/wishlist">${icon('heart')}${t('nav.wishlist')}</a><button type="button" data-act="logout">${icon('logout')}${t('acc.logout')}</button></nav>
          </aside>
          <div class="reveal in">${body}</div>
        </div>
      </div>`
    };
  }

  /* ---------------- Pages: Info ---------------- */
  function infoHead(title, sub, ico, c1, c2, im) {
    return `<div class="pagehead reveal in" style="--c1:${c1};--c2:${c2}">${img(im, 700, 300, '', true)}<div><h1><span class="ph-ico">${icon(ico)}</span>${title}</h1><p>${sub}</p></div></div>`;
  }
  function pageAbout() {
    return {
      title: t('page.about'),
      html: `<div class="container">
        ${crumbs([[t('nav.home'), '#/'], [t('page.about')]])}
        ${infoHead(t('page.about'), t('about.sub'), 'info', '#E2620C', '#F59E0B', 'assets/img/hero-sudan.jpg')}
        <div class="stats">${[[STATES.length, 'about.st1'], [CATS.length, 'about.st2'], [PAYS.length, 'about.st3'], [7, 'about.st4']].map((s, i) => `<div class="stat reveal" style="--d:${i}"><b>${s[0]}</b><span>${t(s[1])}</span></div>`).join('')}</div>
        <div class="card prose reveal"><h2>${t('about.h1')}</h2><p>${t('about.p1')}</p><p>${t('about.p2')}</p><h2>${t('about.h2')}</h2><ul>${['about.v1', 'about.v2', 'about.v3', 'about.v4'].map((k) => `<li>${t(k)}</li>`).join('')}</ul>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px"><a class="btn btn-primary" href="#/winning">${t('hero.shopNow')}</a><a class="btn btn-outline" href="#/contact">${t('page.contact')}</a></div></div>
      </div>`
    };
  }
  function pageContact() {
    const c = CFG.contact;
    return {
      title: t('page.contact'),
      html: `<div class="container">
        ${crumbs([[t('nav.home'), '#/'], [t('page.contact')]])}
        ${infoHead(t('page.contact'), t('contact.sub'), 'headphones', '#0B7C78', '#2DD4BF', '1556905055-8f358a7a47b2')}
        <div class="contact-grid" style="margin-top:22px">
          <div class="contact-cards">
            <a class="ccard reveal" href="${waLink(t('wa.hello'))}" target="_blank" rel="noopener"><span class="cc-ico" style="--cc:#25D366">${icon('chat')}</span><div><b>${t('foot.whatsapp')}</b><span>${esc(c.phone)}</span></div></a>
            <a class="ccard reveal" style="--d:1" href="tel:${esc(c.phone.replace(/\s/g, ''))}"><span class="cc-ico">${icon('call')}</span><div><b>${t('contact.call')}</b><span>${esc(c.phone)}</span></div></a>
            <a class="ccard reveal" style="--d:2" href="mailto:${esc(c.email)}"><span class="cc-ico" style="--cc:#2563EB">${icon('mail')}</span><div><b>${t('f.email')}</b><span>${esc(c.email)}</span></div></a>
            <div class="ccard reveal" style="--d:3"><span class="cc-ico" style="--cc:#7C3AED">${icon('clock')}</span><div><b>${esc(L(c.address))}</b><span style="direction:inherit">${esc(L(c.hours))}</span></div></div>
          </div>
          <div class="card reveal"><h2 class="card-title">${icon('send')}${t('contact.formTitle')}</h2>
            <form data-form="contact" novalidate>
              <div class="form-grid">
                <div class="field"><label for="ct-name">${t('f.fullName')}</label><input class="input" id="ct-name" name="name" value="${esc(currentUser() ? currentUser().name : '')}"><span class="msg">${t('err.name')}</span></div>
                <div class="field"><label for="ct-phone">${t('f.phone')}</label><div class="phone"><span>+249</span><input class="input" id="ct-phone" name="phone" type="tel" inputmode="tel" value="${esc(currentUser() ? currentUser().phone || '' : '')}"></div><span class="msg">${t('err.phone')}</span></div>
                <div class="field full"><label for="ct-msg">${t('contact.msg')}</label><textarea class="input" id="ct-msg" name="message" rows="4" maxlength="800"></textarea><span class="msg">${t('err.message')}</span></div>
              </div>
              <button class="btn btn-wa" type="submit">${icon('chat')}${t('contact.send')}</button>
            </form></div>
        </div>
      </div>`
    };
  }
  function pageFaq() {
    const z = CFG.delivery.zones;
    const vars = { a: money(z.A.fee), b: money(z.B.fee), c: money(z.C.fee), free: money(CFG.delivery.freeThreshold) };
    const qs = ['order', 'areas', 'fees', 'methods', 'transfer', 'returns', 'track', 'group', 'coupon', 'account'];
    return {
      title: t('page.faq'),
      html: `<div class="container" style="max-width:900px">
        ${crumbs([[t('nav.home'), '#/'], [t('page.faq')]])}
        <h1 class="pg-title">${t('page.faq')}</h1>
        <div class="faq">${qs.map((k, i) => `<details class="reveal" style="--d:${i % 5}" ${i === 0 ? 'open' : ''}><summary>${t('faq.' + k + '.q')}${icon('chevD')}</summary><div>${t('faq.' + k + '.a', vars)}</div></details>`).join('')}</div>
        <div class="card reveal" style="margin-top:20px;display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap"><div><b>${t('faq.more')}</b><p class="muted">${t('faq.moreSub')}</p></div><a class="btn btn-wa" href="${waLink(t('wa.hello'))}" target="_blank" rel="noopener">${icon('chat')}${t('foot.whatsapp')}</a></div>
      </div>`
    };
  }
  function pagePolicies(q) {
    const secs = ['shipping', 'returns', 'privacy', 'terms'];
    const z = CFG.delivery.zones;
    const vars = { a: money(z.A.fee), b: money(z.B.fee), c: money(z.C.fee), free: money(CFG.delivery.freeThreshold) };
    const target = secs.indexOf(q.get('s')) >= 0 ? q.get('s') : '';
    return {
      title: t('page.policies'),
      html: `<div class="container" style="max-width:900px">
        ${crumbs([[t('nav.home'), '#/'], [t('page.policies')]])}
        <h1 class="pg-title">${t('page.policies')}</h1>
        <div class="policy-nav">${secs.map((s) => `<button class="chip chip-sel ${s === target ? 'on' : ''}" type="button" data-act="scroll-sec" data-s="${s}">${t('pol.' + s)}</button>`).join('')}</div>
        ${secs.map((s) => `<section class="card prose reveal" id="sec-${s}" style="margin-bottom:16px"><h2>${t('pol.' + s)}</h2><ul>${[1, 2, 3, 4].map((n) => `<li>${t('pol.' + s + '.' + n, vars)}</li>`).join('')}</ul></section>`).join('')}
        <p class="muted" style="font-size:13px">${t('pol.updated', { date: fmtDate(Date.UTC(2026, 10, 1), { month: 'long', year: 'numeric' }) })}</p>
      </div>`,
      after: () => { if (target) setTimeout(() => { const el = $('#sec-' + target); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120); }
    };
  }
  function pageNotFound() {
    return {
      title: t('nf.title'),
      html: `<div class="container" style="margin-top:30px"><div class="empty"><div class="nf-code">404</div><h2>${t('nf.title')}</h2><p>${t('nf.sub')}</p><div class="btns"><a class="btn btn-primary" href="#/">${t('common.backHome')}</a><a class="btn btn-outline" href="#/deals">${t('nav.deals')}</a></div></div></div>`
    };
  }

  /* ---------------- Router ---------------- */
  const ROUTES = [
    [/^\/$/, () => pageHome()],
    [/^\/category\/([\w-]+)$/, (m, q) => pageListing('category', m[1], q)],
    [/^\/search$/, (m, q) => pageListing('search', null, q)],
    [/^\/(deals|winning|new|trending|top)$/, (m, q) => pageListing(m[1], null, q)],
    [/^\/product\/([\w-]+)$/, (m) => pageProduct(m[1])],
    [/^\/group$/, () => pageGroup()],
    [/^\/coupons$/, () => pageCoupons()],
    [/^\/cart$/, () => pageCart()],
    [/^\/checkout$/, () => pageCheckout()],
    [/^\/order\/([\w-]+)$/, (m, q) => pageOrder(m[1], q)],
    [/^\/track$/, () => pageTrack()],
    [/^\/wishlist$/, () => pageWishlist()],
    [/^\/login$/, (m, q) => pageAuth('login', q)],
    [/^\/signup$/, (m, q) => pageAuth('signup', q)],
    [/^\/account(?:\/(\w+))?$/, (m) => pageAccount(m[1])],
    [/^\/about$/, () => pageAbout()],
    [/^\/contact$/, () => pageContact()],
    [/^\/faq$/, () => pageFaq()],
    [/^\/policies$/, (m, q) => pagePolicies(q)]
  ];
  let timers = [];
  let cur = { path: '/', query: new URLSearchParams() };
  let backendCategoriesLoaded = false;
  let routeTicket = 0;
  function parseHash() {
    let h = location.hash.replace(/^#/, '');
    if (h.charAt(0) !== '/') h = '/' + h;
    const i = h.indexOf('?');
    const path = (i >= 0 ? h.slice(0, i) : h).replace(/\/+$/, '') || '/';
    return { path, query: new URLSearchParams(i >= 0 ? h.slice(i + 1) : '') };
  }
  async function prepareBackendRoute(parsed) {
    const path = parsed.path;
    const session = API.session();
    if (session && session.accessToken && !S.backendUser) await loadBackendAccount();
    const browse = path === '/' || path === '/search' || /^\/category\//.test(path) || /^\/(deals|winning|new|trending|top)$/.test(path) || /^\/product\//.test(path);
    if (browse) {
      if (!backendCategoriesLoaded) {
        await loadBackendCategories();
        backendCategoriesLoaded = true;
      }
      const params = { pageNumber: 1, pageSize: 100 };
      if (path === '/search') params.keyword = parsed.query.get('q') || '';
      const categoryMatch = path.match(/^\/category\/([\w-]+)$/);
      if (categoryMatch) {
        const cat = CMAP[categoryMatch[1]];
        if (cat && cat.backendId) params.categoryId = cat.backendId;
      }
      const result = await API.catalog.search(params);
      let rows = backendPageRows(result);
      const productMatch = path.match(/^\/product\/([\w-]+)$/);
      if (productMatch && !rows.some((row) => String(row.goodsId) === productMatch[1])) {
        rows = arr(await API.catalog.skus(productMatch[1]));
      }
      replaceBackendProducts(rows);
      if (productMatch) {
        const detail = await API.catalog.product(productMatch[1]);
        const detailSkus = arr(detail && detail.skuList);
        const variants = detailSkus.length ? detailSkus : arr(await API.catalog.skus(productMatch[1]));
        if (!detailSkus.length) detail.skuList = variants;
        const p = PMAP[productMatch[1]] || (variants[0] && upsertBackendProduct(Object.assign({}, variants[0], { goodsId: productMatch[1] })));
        if (p) {
          const selected = variants.find((row) => String(row.id || row.skuId || '') === String(p.skuId)) || variants.find((row) => Number(row.quantity || 0) > 0) || variants[0] || {};
          const fromDetail = productFromBackend(Object.assign({}, detail, selected, { id: selected.id || selected.skuId || p.skuId, goodsId: productMatch[1] }), detail);
          Object.assign(p, fromDetail, { id: productMatch[1], skuId: selected.id || selected.skuId || p.skuId });
          const activeSku = p.skuVariants.find((sku) => sku.id === p.skuId) || p.skuVariants.find((sku) => sku.stock > 0) || p.skuVariants[0];
          if (activeSku) { p.skuId = activeSku.id; p.price = activeSku.price; p.old = activeSku.old > activeSku.price ? activeSku.old : activeSku.price; p.stock = activeSku.stock; }
          const gallery = arr(detail.goodsGalleryList || detail.galleryList).map((item) => backendImage(typeof item === 'string' ? item : item.original || item.url || item.image));
          if (gallery.length) { p.gallery = gallery; p.img = gallery[0]; }
          rebuildProductIndex();
          if (API.session()?.accessToken) {
            const collected = await API.member.isCollected(p.skuId);
            if (collected && !S.wish.includes(p.id)) S.wish.push(p.id);
            if (!collected) S.wish = S.wish.filter((id) => id !== p.id);
            updateCounts();
          }
          const reviewResult = await API.member.reviews(productMatch[1], { pageNumber: 1, pageSize: 50 });
          S.reviews[productMatch[1]] = backendPageRows(reviewResult).map((review) => ({
            name: backendText(review.memberName || review.memberNameHidden || 'Buyer'),
            rating: String(review.grade || '').toUpperCase() === 'GOOD' ? 5 : String(review.grade || '').toUpperCase() === 'MODERATE' ? 3 : String(review.grade || '').toUpperCase() === 'WORSE' ? 1 : Number(review.grade || 0),
            text: backendText(review.content || ''), date: review.createTime, verified: true
          })).filter((review) => review.text);
        }
      }
    }
    if (path === '/coupons') {
      S.backendCouponTemplates = backendPageRows(await API.promotions.coupons({ pageNumber: 1, pageSize: 100 }));
    }
    if (path === '/cart' || path === '/checkout' || path === '/wishlist' || /^\/account/.test(path) || /^\/order\//.test(path) || path === '/track') {
      const session = API.session();
      if (!session || !session.accessToken) {
        clearBackendAccount();
        if (path !== '/track') { location.hash = '#/login?r=' + encodeURIComponent(path); return; }
      } else {
        await loadBackendAccount();
        if (path === '/cart' || path === '/checkout') await loadBackendCart();
        if (path === '/wishlist') await loadBackendCollections();
        if (path === '/checkout') {
          const address = S.backendAddresses.find((item) => String(item.backendId) === S.backendSelectedAddress) || S.backendAddresses.find((item) => item.isDefault) || S.backendAddresses[0];
          S.backendSelectedAddress = address ? String(address.backendId || '') : '';
          if (S.backendSelectedAddress) {
            await API.cart.selectAddress(S.backendSelectedAddress, 'CART');
            S.backendShippingMethods = arr(await API.cart.shippingMethods('CART'));
            const availableMethods = S.backendShippingMethods.map((item) => typeof item === 'string' ? item : item.shippingMethod || item.value || item.code || '').filter(Boolean);
            S.backendSelectedShipping = availableMethods.includes(S.backendSelectedShipping) ? S.backendSelectedShipping : availableMethods[0] || '';
            if (S.backendSelectedShipping) await API.cart.selectShippingMethod(S.backendSelectedShipping, 'CART');
            S.backendTradePreview = await API.cart.checkout('CART');
          } else {
            S.backendTradePreview = null;
            S.backendShippingMethods = [];
            S.backendSelectedShipping = '';
          }
        }
        const orderMatch = path.match(/^\/order\/([\w-]+)$/);
        if (orderMatch) {
          const detail = await API.orders.detail(orderMatch[1]);
          S.backendOrderDetail = detail;
          const rawOrder = detail.order || detail.orderVO || detail;
          const mapped = backendOrder(Object.assign({}, rawOrder, { orderItems: detail.orderItems || detail.orderItemList || rawOrder.orderItems }));
          const at = S.orders.findIndex((item) => item.id === mapped.id);
          if (at >= 0) S.orders[at] = mapped; else S.orders.unshift(mapped);
          S.backendOrderPackages = ['shipped', 'delivered'].includes(mapped.status)
            ? arr(await API.orders.packages(orderMatch[1]).catch(() => []))
            : [];
        }
      }
    }
  }
  function renderRoute(keep, parsed, samePath) {
    timers.forEach((x) => clearInterval(x)); timers = []; heroTimer = null;
    closeDrawers(); closeModal(); closeSuggest();
    document.body.classList.remove('has-sticky');
    cur = parsed;
    let page = null;
    try {
      for (let k = 0; k < ROUTES.length; k++) { const m = cur.path.match(ROUTES[k][0]); if (m) { page = ROUTES[k][1](m, cur.query); break; } }
    } catch (e) { console.error(e); page = null; }
    if (!page) page = pageNotFound();
    const y = window.scrollY;
    const app = $('#app');
    app.innerHTML = page.html;
    document.title = (page.title ? page.title.replace(/<[^>]+>/g, '') + ' | ' : '') + 'fanfei — ' + t('meta.tagline');
    if (keep === true) window.scrollTo(0, y);
    else { if (!samePath || keep !== 'soft') window.scrollTo(0, 0); app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter'); }
    markNav(cur.path);
    const qi = $('#q'); if (qi && cur.path !== '/search') qi.value = '';
    if (page.after) { try { page.after(); } catch (e) { console.error(e); } }
    observeReveal();
  }
  function router(keep) {
    const parsed = parseHash();
    const ticket = ++routeTicket;
    const samePath = parsed.path === cur.path;
    const requestHash = location.hash;
    timers.forEach((x) => clearInterval(x)); timers = []; heroTimer = null;
    closeDrawers(); closeModal(); closeSuggest();
    document.body.classList.remove('has-sticky');
    cur = parsed;
    if (!API_MODE) { renderRoute(keep, parsed, samePath); return; }
    $('#app').innerHTML = '<div class="boot"><div class="spinner"></div><p>Loading live store data…</p></div>';
    return prepareBackendRoute(parsed).then(() => {
      if (ticket !== routeTicket || location.hash !== requestHash) return;
      renderRoute(keep, parsed, samePath);
    }).catch((error) => {
      if (ticket !== routeTicket) return;
      console.error(error);
      $('#app').innerHTML = `<div class="container" style="padding:70px 16px;text-align:center"><div class="card"><h1>Store connection unavailable</h1><p class="muted">${esc(error.message || 'The live store could not be reached. Check the API URL and server status.')}</p><button class="btn btn-primary" type="button" data-act="backend-retry">Try again</button></div></div>`;
    });
  }
  let io = null;
  function observeReveal() {
    const els = $$('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    if (!io) {
      io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -30px 0px', threshold: 0.04 });
    }
    els.forEach((e) => io.observe(e));
  }

  /* ---------------- Search suggestions ---------------- */
  let sgIndex = -1;
  function closeSuggest() { const s = $('#suggest'); if (s) { s.classList.remove('open'); s.innerHTML = ''; } sgIndex = -1; }
  function renderSuggest(q) {
    const box = $('#suggest');
    if (!box) return;
    const nq = norm(q);
    if (nq.length < 2) { closeSuggest(); return; }
    const prods = searchProducts(q).slice(0, 6);
    const cats = CATS.filter((c) => { const s = norm(c.name.en + ' ' + c.name.ar + ' ' + (KEYWORDS[c.id] || '')); return nq.split(' ').every((tk) => hasToken(s.split(' '), s, tk)); }).slice(0, 2);
    let h = '';
    if (cats.length) h += `<div class="sg-label">${t('nav.categories')}</div>` + cats.map((c) => `<a class="sg-item" href="#/category/${c.id}"><span class="sg-cat" style="background:${c.c1}">${icon(c.icon)}</span><span class="sg-name">${esc(L(c.name))}</span></a>`).join('');
    if (prods.length) h += `<div class="sg-label">${t('search.products')}</div>` + prods.map((p) => `<a class="sg-item" href="#/product/${p.id}">${img(p.img, 88, 88, '')}<span class="sg-name">${esc(L(p.name))}</span><span class="sg-price">${money(p.price)}</span></a>`).join('') + `<a class="sg-item" href="#/search?q=${encodeURIComponent(q)}" style="justify-content:center;color:var(--orange-600);font-weight:700">${t('search.seeAll', { q: esc(q) })}</a>`;
    if (!h) h = `<div class="sg-empty">${t('search.none', { q: esc(q) })}</div>`;
    box.innerHTML = h;
    box.classList.add('open');
    sgIndex = -1;
  }

  /* ---------------- Actions (click delegation) ---------------- */
  const ACTS = {
    'backend-retry'() { router(); },
    async add(el) {
      const id = el.dataset.id;
      const pc = el.closest('.pcard');
      const src = pc ? pc.querySelector('.pcard-media img') : null;
      if (await addToCart(id, 1, '', '', { src })) {
        el.classList.add('added'); el.innerHTML = icon('check');
        setTimeout(() => { el.classList.remove('added'); el.innerHTML = icon('cartPlus'); }, 1400);
      }
    },
    quick(el) { openQuick(el.dataset.id); },
    group(el) { joinGroup(el.dataset.id, el); },
    async wish(el) {
      const id = el.dataset.id;
      if (API_MODE) {
        const product = pById(id);
        if (!currentUser()) { go('#/login?r=' + encodeURIComponent(cur.path)); return; }
        const skuId = String(el.dataset.skuId || (product && product.skuId) || '');
        if (!product || !skuId) { toast('This item has no collectible SKU.', 'err'); return; }
        try {
          if (S.wish.includes(id)) { await API.member.removeCollection(skuId); S.wish = S.wish.filter((item) => item !== id); }
          else { await API.member.addCollection(skuId); S.wish.push(id); }
          updateCounts(); bump('wish');
          $$(`[data-act="wish"][data-id="${id}"]`).forEach((button) => { const on = S.wish.includes(id); button.classList.toggle('on', on); button.setAttribute('aria-pressed', String(on)); });
          if (cur.path === '/wishlist') router(true);
        } catch (error) { toast(error.message || 'Unable to update favorites.', 'err'); }
        return;
      }
      const i = S.wish.indexOf(id);
      if (i >= 0) { S.wish.splice(i, 1); toast(t('wish.removed'), 'info'); }
      else { S.wish.push(id); toast(t('wish.added'), 'ok', { label: t('wish.view'), fn: () => go('#/wishlist') }); }
      save('wish'); updateCounts(); bump('wish');
      const on = S.wish.indexOf(id) >= 0;
      $$(`[data-act="wish"][data-id="${id}"]`).forEach((b) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      if (cur.path === '/wishlist') router(true);
    },
    async 'wish-all'() {
      let n = 0;
      for (const id of S.wish) { const p = pById(id); if (p && await addToCart(id, 1, defSize(p), defColor(p), { silent: true })) n++; }
      if (n) toast(t('wish.allAdded', { n }), 'ok', { label: t('cart.view'), fn: () => openDrawer('cart-drawer') });
    },
    cart() { openDrawer('cart-drawer'); },
    menu() { openDrawer('menu-drawer'); },
    close() { closeDrawers(); },
    'close-modal'() { closeModal(); },
    qty(el) { const l = S.cart.find((x) => x.key === el.dataset.key); if (l) return setQty(l.key, l.qty + Number(el.dataset.d)); },
    rm(el) { return removeLine(el.dataset.key); },
    'clear-cart'() { confirmModal(t('cart.clearConfirm'), t('cart.clear'), async () => { try { if (API_MODE) { await API.cart.clear(); await loadBackendCart(); } else { S.cart = []; save('cart'); updateCounts(); } refreshCartViews(); toast(t('cart.cleared'), 'info'); } catch (error) { toast(error.message || 'Unable to clear cart.', 'err'); } }); },
    lang() { S.lang = isAr() ? 'en' : 'ar'; save('lang'); applyLang(); renderShell(); router(true); toast(t('lang.changed')); },
    loc() { openLocModal(); },
    copy(el) { copyText(el.dataset.text); },
    'use-coupon'(el) {
      S.coupon = el.dataset.code; save('coupon');
      toast(t('coupon.saved', { code: esc(S.coupon) }));
      $$('[data-act="use-coupon"]').forEach((b) => { b.innerHTML = b.dataset.code === S.coupon ? icon('check', 'i-sm') + t('coupon.selected') : t('coupon.use'); });
      refreshCartViews();
    },
    async 'claim-coupon'(el) {
      if (!currentUser()) { go('#/login?r=' + encodeURIComponent('/coupons')); return; }
      const id = String(el.dataset.id || '');
      if (!id) return;
      el.disabled = true;
      try {
        await API.promotions.receiveCoupon(id);
        await loadBackendAccount();
        await router(true);
        toast(apiCopy('Coupon collected.', 'تم استلام القسيمة.'), 'ok');
      } catch (error) {
        el.disabled = false;
        toast(error.message || apiCopy('Unable to collect this coupon.', 'تعذر استلام القسيمة.'), 'err');
      }
    },
    'rm-coupon'() { S.coupon = null; save('coupon'); toast(t('coupon.removed'), 'info'); refreshCartViews(); },
    hero(el) { heroGo(heroI + Number(el.dataset.dir) * 1); heroStart(); },
    'hero-go'(el) { heroGo(Number(el.dataset.i)); heroStart(); },
    row(el) {
      const r = $('#' + el.dataset.target);
      if (r) r.scrollBy({ left: Number(el.dataset.dir) * r.clientWidth * 0.85 * (isAr() ? -1 : 1), behavior: 'smooth' });
    },
    thumb(el) {
      const im = $('#g-img');
      if (!im) return;
      $$('.g-thumbs button').forEach((b) => b.classList.toggle('on', b === el));
      im.style.opacity = '0.3';
      const n = new Image();
      n.onload = n.onerror = () => { im.src = el.dataset.src; im.style.opacity = '1'; };
      n.src = el.dataset.src;
    },
    tab(el) { switchTab(el.dataset.tab); },
    'goto-reviews'() { switchTab('reviews'); const m = $('#pd-more'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    'p-size'(el) {
      const s = scopeOf(el); if (!s) return;
      s.st.size = el.dataset.v;
      $$('.size', s.root).forEach((b) => { const on = b.dataset.v === s.st.size; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      const lb = $('[data-lbl="size"]', s.root); if (lb) lb.textContent = sizeLabel(s.st.size);
    },
    'p-color'(el) {
      const s = scopeOf(el); if (!s) return;
      s.st.color = el.dataset.v;
      $$('.swatch', s.root).forEach((b) => { const on = b.dataset.v === s.st.color; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      const lb = $('[data-lbl="color"]', s.root); if (lb) lb.textContent = L(colorObj(pById(s.st.id), s.st.color));
    },
    'p-spec'(el) { const scope = scopeOf(el); if (scope) selectBackendSku(scope, el.dataset.spec, el.dataset.v); },
    'p-qty'(el) {
      const s = scopeOf(el); if (!s) return;
      const p = pById(s.st.id);
      s.st.qty = Math.max(1, Math.min(selectedMaxQty(s.st, p), s.st.qty + Number(el.dataset.d)));
      $$('[data-qv]', s.root).forEach((x) => { x.textContent = s.st.qty; });
      $$('[data-act="p-qty"]', s.root).forEach((b) => { b.disabled = b.dataset.d === '-1' ? s.st.qty <= 1 : s.st.qty >= selectedMaxQty(s.st, p) || (API_MODE && !s.st.validSku); });
    },
    async 'p-add'(el) {
      const s = scopeOf(el); if (!s) return;
      const st = s.st;
      const src = $('#g-img', s.root) || $('.qv-img img', s.root);
      const ok = await addToCart(st.id, st.qty, st.size, st.color, { src, group: st.group, silent: st.group, skuId: API_MODE ? st.skuId : '', skuStock: st.skuStock, validSku: st.validSku });
      if (ok && st.group) markGroupJoined(st.id);
      if (ok && s.key === 'qv') closeModal();
    },
    async 'p-buy'(el) {
      const s = scopeOf(el); if (!s) return;
      const st = s.st;
      const key = lineKey(st.id, st.size, st.color, st.group);
      if (API_MODE) {
        if (!(await addToCart(st.id, st.qty, st.size, st.color, { silent: true, skuId: st.skuId, skuStock: st.skuStock, validSku: st.validSku }))) return;
        try { await API.cart.checkedAll(false); await API.cart.checked(st.skuId, true); await loadBackendCart(); }
        catch (error) { toast(error.message || 'Unable to select this item for checkout.', 'err'); return; }
      } else if (!S.cart.some((l) => l.key === key) && !(await addToCart(st.id, st.qty, st.size, st.color, { silent: true, group: st.group }))) return;
      go('#/checkout');
    },
    share(el) { shareProduct(el.dataset.id, el.dataset.wa === '1'); },
    'filters-open'() { const f = $('#filters'); if (f) { f.classList.add('open'); $('#overlay').classList.add('open'); document.body.style.overflow = 'hidden'; } },
    'filters-close'() { closeDrawers(); },
    'filters-reset'() {
      if (!LF) return;
      LF.price = ''; LF.rating = ''; LF.brands = []; LF.sale = false;
      const f = $('#filters'); if (f) f.innerHTML = filtersHTML(LF.base);
      applyFilters();
    },
    'chip-rm'(el) {
      const k = el.dataset.k;
      if (k === 'price') LF.price = ''; else if (k === 'rating') LF.rating = ''; else if (k === 'sale') LF.sale = false;
      else if (k.indexOf('brand:') === 0) LF.brands = LF.brands.filter((b) => b !== k.slice(6));
      const f = $('#filters'); if (f) f.innerHTML = filtersHTML(LF.base);
      applyFilters();
    },
    pw(el) {
      const i = el.parentElement.querySelector('input');
      const show = i.type === 'password';
      i.type = show ? 'text' : 'password';
      el.innerHTML = icon(show ? 'eyeOff' : 'eye');
      el.setAttribute('aria-label', show ? t('auth.hidePw') : t('auth.showPw'));
    },
    async 'send-sms'(el) {
      const form = el.closest('form'), phoneInput = form && form.querySelector('[name="phone"], [name="mobile"]');
      const mobile = phoneInput && sudanPhone(phoneInput.value);
      if (!mobile) { toast(t('err.phone'), 'err'); return; }
      el.disabled = true;
      try {
        const type = el.dataset.type || 'REGISTER';
        if (!(await backendSliderChallenge(type))) { el.disabled = false; return; }
        await API.verification.sendSms(type, mobile);
        toast(apiCopy('Verification code sent.', 'تم إرسال رمز التحقق.'));
        let seconds = 60;
        const label = el.textContent;
        const timer = window.setInterval(() => { seconds -= 1; if (!el.isConnected) { clearInterval(timer); return; } if (seconds <= 0) { clearInterval(timer); el.disabled = false; el.textContent = label; } else el.textContent = `${seconds}s`; }, 1000);
      } catch (error) { el.disabled = false; toast(error.message || 'Unable to send the code.', 'err'); }
    },
    forgot() {
      openModal(`<div class="modal-head"><h3>${t('auth.forgotTitle')}</h3></div><div class="modal-body"><p class="muted" style="margin-bottom:16px">${t('auth.forgotSub')}</p><a class="btn btn-wa btn-block btn-lg" href="${waLink(t('wa.reset'))}" target="_blank" rel="noopener">${icon('chat')}${t('foot.whatsapp')}</a></div>`);
    },
    async logout() {
      if (API_MODE) { try { await API.member.logout(); } catch (error) { /* local session is cleared by the adapter */ } clearBackendAccount(); }
      else { S.session = null; save('session'); }
      renderShell(); toast(t('acc.loggedOut'), 'info'); go('#/');
    },
    rate(el) {
      const f = el.closest('form'); const v = Number(el.dataset.v);
      f.querySelector('[name="rating"]').value = v;
      $$('.star-input button', f).forEach((b) => b.classList.toggle('on', Number(b.dataset.v) <= v));
      const fld = el.closest('.field'); if (fld) fld.classList.remove('err');
    },
    'use-addr'(el) { const u = currentUser(); if (u) fillAddress(arr(u.addresses)[Number(el.dataset.i)]); },
    'del-addr'(el) {
      const u = currentUser(); if (!u) return;
      if (API_MODE) {
        const address = S.backendAddresses[Number(el.dataset.i)];
        if (!address || !address.backendId) return;
        return API.member.deleteAddress(address.backendId).then(async () => { await loadBackendAccount(); toast(t('acc.addrRemoved'), 'info'); router(true); }).catch((error) => toast(error.message || 'Unable to remove this address.', 'err'));
      }
      u.addresses = arr(u.addresses); u.addresses.splice(Number(el.dataset.i), 1);
      save('users'); toast(t('acc.addrRemoved'), 'info'); router(true);
    },
    async 'cancel-order'(el) {
      confirmModal(t('order.cancelConfirm'), t('order.cancel'), () => {
        const o = S.orders.find((x) => x.id === el.dataset.id);
        if (API_MODE) return API.orders.cancel(el.dataset.id, 'CUSTOMER_REQUEST').then(async () => { await loadBackendAccount(); toast(t('order.cancelled'), 'info'); router(true); }).catch((error) => toast(error.message || 'Unable to cancel order.', 'err'));
        if (o && o.status === 'placed') { o.status = 'cancelled'; save('orders'); toast(t('order.cancelled'), 'info'); router(true); }
      });
    },
    async 'receive-order'(el) {
      try { await API.orders.receive(el.dataset.id); await loadBackendAccount(); toast('Receipt confirmed.'); router(true); }
      catch (error) { toast(error.message || 'Unable to confirm receipt.', 'err'); }
    },
    async reorder(el) {
      const o = S.orders.find((x) => x.id === el.dataset.id); if (!o) return;
      let n = 0;
      for (const it of o.items) { if (pById(it.id) && await addToCart(it.id, it.qty, it.size, it.color, API_MODE ? { silent: true, skuId: it.skuId, serverValidate: true } : { silent: true })) n++; }
      if (n) { toast(t('order.reordered')); openDrawer('cart-drawer'); }
    },
    print() { window.print(); },
    'scroll-sec'(el) {
      $$('.policy-nav .chip').forEach((c) => c.classList.toggle('on', c === el));
      const s = $('#sec-' + el.dataset.s); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    totop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };

  /* ---------------- Forms ---------------- */
  function backendSliderChallenge(type) {
    return new Promise((resolve, reject) => {
      let settled = false, puzzle = null, left = 0, input = null, piece = null, stage = null;
      const cleanup = () => {
        if (input) { input.removeEventListener('input', move); input.removeEventListener('change', verify); }
      };
      const finish = (value, error) => {
        if (settled) return;
        settled = true; cleanup(); activeSliderCancel = null;
        $('#modal-root').innerHTML = ''; document.body.style.overflow = '';
        if (error) reject(error); else resolve(value);
      };
      const move = () => {
        left = Number(input.value || 0);
        if (piece && stage && puzzle) piece.style.left = `${left * stage.clientWidth / Number(puzzle.originalWidth || stage.clientWidth)}px`;
      };
      const load = async () => {
        puzzle = await API.verification.slider(type);
        if (!puzzle || !puzzle.backImage || !puzzle.slidingImage || !puzzle.originalWidth || !puzzle.sliderWidth) throw new Error('The verification service returned incomplete slider data.');
        const root = $('#slider-challenge');
        if (!root || settled) return;
        root.innerHTML = `<div id="slider-stage" style="position:relative;width:min(100%,${Number(puzzle.originalWidth)}px);aspect-ratio:${Number(puzzle.originalWidth)}/${Number(puzzle.originalHeight || 1)};margin:auto;overflow:hidden;border-radius:12px;background:#e8edf2"><img src="${puzzle.backImage}" alt="" style="position:absolute;inset:0;width:100%;height:100%"><img id="slider-piece" src="${puzzle.slidingImage}" alt="" style="position:absolute;left:0;top:${Number(puzzle.randomY || 0) * 100 / Number(puzzle.originalHeight || 1)}%;width:${Number(puzzle.sliderWidth) * 100 / Number(puzzle.originalWidth)}%;height:${Number(puzzle.sliderHeight || 0) * 100 / Number(puzzle.originalHeight || 1)}%;pointer-events:none"></div><input id="slider-range" type="range" min="0" max="${Math.max(1, Number(puzzle.originalWidth) - Number(puzzle.sliderWidth))}" value="0" aria-label="Slide the puzzle piece to complete verification" style="width:min(100%,${Number(puzzle.originalWidth)}px);display:block;margin:16px auto 0"><p id="slider-message" class="muted" style="text-align:center;margin:8px 0 0">${apiCopy('Drag the slider piece to its matching position.', 'حرّك قطعة التحقق إلى مكانها المناسب.')}</p>`;
        stage = $('#slider-stage'); piece = $('#slider-piece'); input = $('#slider-range');
        input.addEventListener('input', move); input.addEventListener('change', verify);
      };
      const verify = async () => {
        if (left <= 0 || !puzzle) return;
        const message = $('#slider-message'); if (message) message.textContent = apiCopy('Checking…', 'جارٍ التحقق…');
        try {
          const result = await API.verification.validateSlider(type, { xPos: Math.round(left), verificationEnums: type });
          if (result === true || result === 'true') { finish(true); return; }
          left = 0;
          if (message) message.textContent = apiCopy('That position did not match. Try again.', 'الموضع غير مطابق. حاول مرة أخرى.');
          await load();
        } catch (error) { finish(false, error); }
      };
      activeSliderCancel = () => finish(false);
      openModal(`<div class="modal-head"><h3>${apiCopy('Security check', 'فحص الأمان')}</h3></div><div class="modal-body"><p class="muted" style="margin:0 0 14px">${apiCopy('Complete the verification to continue.', 'أكمل التحقق للمتابعة.')}</p><div id="slider-challenge"><div class="boot"><div class="spinner"></div></div></div></div>`, 'slider-modal');
      load().catch((error) => finish(false, error));
    });
  }
  function sudanPhone(value) {
    const local = normPhone(value);
    return local ? '+249' + local.replace(/^0/, '') : '';
  }
  const FORMS = {
    search(f) {
      const q = String(new FormData(f).get('q') || '').trim();
      closeSuggest();
      f.querySelector('input').blur();
      go('#/search' + (q ? '?q=' + encodeURIComponent(q) : ''));
    },
    loc(f) {
      clearErrs(f);
      const fd = new FormData(f);
      const state = String(fd.get('state') || ''), city = String(fd.get('city') || ''), other = String(fd.get('other') || '').trim();
      let ok = true;
      if (!SMAP[state]) { ok = false; setErr(f, 'state'); }
      if (!city) { ok = false; setErr(f, 'city'); }
      if (city === '__other' && other.length < 2) { ok = false; setErr(f, 'other'); }
      if (!ok) return;
      S.loc = { state, city, other: city === '__other' ? other : '' };
      save('loc'); closeModal();
      renderHeader(); renderMenuDrawer(); updateCounts();
      toast(t('loc.saved', { place: esc(placeLabel(S.loc)) }));
      if (cur.path.indexOf('/product/') === 0 || cur.path === '/cart') router(true);
    },
    async login(f) {
      clearErrs(f); $('#auth-err').hidden = true;
      const fd = new FormData(f);
      const id = String(fd.get('id') || '').trim(), pw = String(fd.get('password') || '');
      let ok = true;
      if (!id) { ok = false; setErr(f, 'id', t('err.id')); }
      if (!pw) { ok = false; setErr(f, 'password', t('err.password')); }
      if (!ok) return;
      if (API_MODE) {
        try {
          const passed = await backendSliderChallenge('LOGIN');
          if (!passed) return;
          await API.member.login(id, pw);
          await loadBackendAccount(); await loadBackendCart();
          renderShell();
          toast(t('auth.welcomeToast', { name: esc(firstName(S.backendUser && S.backendUser.name)) }));
          go('#' + (safeRedirect(f.dataset.r) || '/account'));
        } catch (error) {
          const box = $('#auth-err'); if (box) { box.hidden = false; box.querySelector('div').textContent = error.message || apiCopy('Sign in failed. Please try again.', 'فشل تسجيل الدخول. حاول مرة أخرى.'); }
        }
        return;
      }
      const h = await hashPw(pw);
      const phone = normPhone(id);
      const u = S.users.find((x) => (id.indexOf('@') >= 0 ? (x.email || '').toLowerCase() === id.toLowerCase() : phone && x.phone === phone));
      if (!u || u.pass !== h) { $('#auth-err').hidden = false; return; }
      S.session = u.id; save('session');
      renderShell();
      toast(t('auth.welcomeToast', { name: esc(firstName(u.name)) }));
      go('#' + (safeRedirect(f.dataset.r) || '/account'));
    },
    async 'sms-login'(f) {
      const errorBox = $('#sms-auth-err');
      if (errorBox) errorBox.hidden = true;
      const fd = new FormData(f);
      const mobile = sudanPhone(fd.get('phone'));
      const code = String(fd.get('code') || '').trim();
      if (!mobile) { setErr(f, 'phone', t('err.phone')); return; }
      if (!/^\d{4,8}$/.test(code)) { setErr(f, 'code', apiCopy('Enter the SMS code.', 'أدخل رمز الرسالة النصية.')); return; }
      try {
        await API.member.smsLogin(mobile, code);
        await loadBackendAccount(); await loadBackendCart();
        renderShell();
        toast(t('auth.welcomeToast', { name: esc(firstName(S.backendUser && S.backendUser.name)) }));
        go('#' + (safeRedirect(f.dataset.r) || '/account'));
      } catch (error) {
        if (errorBox) { errorBox.hidden = false; errorBox.querySelector('div').textContent = error.message || apiCopy('Sign in failed. Please try again.', 'فشل تسجيل الدخول. حاول مرة أخرى.'); }
      }
    },
    async signup(f) {
      clearErrs(f);
      const fd = new FormData(f);
      const name = String(fd.get('name') || '').trim(), phone = normPhone(fd.get('phone')), email = String(fd.get('email') || '').trim();
      const pw = String(fd.get('password') || ''), pw2 = String(fd.get('confirm') || '');
      let ok = true;
      const err = (k, m) => { ok = false; setErr(f, k, m); };
      if (name.length < 3) err('name', t('err.name'));
      if (!phone) err('phone', t('err.phone'));
      else if (!API_MODE && S.users.some((u) => u.phone === phone)) err('phone', t('err.phoneUsed'));
      if (email && !emailOk(email)) err('email', t('err.email'));
      else if (email && S.users.some((u) => (u.email || '').toLowerCase() === email.toLowerCase())) err('email', t('err.emailUsed'));
      if (pw.length < 6) err('password', t('err.pwShort'));
      if (pw2 !== pw || !pw2) err('confirm', t('err.pwMatch'));
      if (!fd.get('terms')) err('terms', t('err.terms'));
      const smsCode = String(fd.get('code') || '').trim();
      if (API_MODE && !/^\d{4,8}$/.test(smsCode)) err('code', apiCopy('Enter the SMS code.', 'أدخل رمز الرسالة النصية.'));
      if (!ok) { focusFirstErr(f); return; }
      if (API_MODE) {
        const mobilePhone = sudanPhone(fd.get('phone'));
        try {
          await API.member.register({ username: name, password: pw, mobilePhone, code: smsCode });
          toast(apiCopy('Account created. Sign in to continue.', 'تم إنشاء الحساب. سجّل الدخول للمتابعة.'), 'ok');
          go('#/login' + (safeRedirect(f.dataset.r) ? '?r=' + encodeURIComponent(safeRedirect(f.dataset.r)) : ''));
        } catch (error) { toast(error.message || 'Registration failed.', 'err'); }
        return;
      }
      const u = { id: 'u' + Date.now().toString(36), name, phone, email, pass: await hashPw(pw), created: Date.now(), addresses: [] };
      S.users.push(u); save('users');
      S.session = u.id; save('session');
      renderShell();
      toast(t('auth.createdToast', { name: esc(firstName(name)) }));
      go('#' + (safeRedirect(f.dataset.r) || '/account'));
    },
    checkout(f) { submitCheckout(f); },
    'backend-checkout'(f) { return submitBackendCheckout(f); },
    coupon(f) {
      const code = String(new FormData(f).get('code') || '').trim().toUpperCase();
      if (!code) { toast(t('coupon.enter'), 'err'); return; }
      const r = evalCoupon(code, subtotal());
      if (!r.ok && !CFG.coupons[code]) { toast(r.msg, 'err'); return; }
      S.coupon = code; save('coupon');
      if (r.ok) toast(t('coupon.applied', { code: esc(code) })); else toast(r.msg, 'info');
      refreshCartViews();
    },
    review(f) {
      clearErrs(f);
      const fd = new FormData(f);
      const rating = Number(fd.get('rating')), text = String(fd.get('text') || '').trim();
      let ok = true;
      if (!(rating >= 1 && rating <= 5)) { ok = false; setErr(f, 'rating'); }
      if (text.length < 10) { ok = false; setErr(f, 'text'); }
      if (!ok) return;
      const u = currentUser(); if (!u) return;
      const id = cur.path.split('/')[2];
      if (API_MODE) {
        const grade = rating >= 4 ? 'GOOD' : rating === 3 ? 'MODERATE' : 'WORSE';
        return API.member.addReview({ orderItemSn: String(fd.get('orderItemSn') || ''), goodsId: String(fd.get('goodsId') || id), skuId: String(fd.get('skuId') || ''), grade, content: text, deliveryScore: rating, serviceScore: rating, descriptionScore: rating })
          .then(async () => { await loadBackendAccount(); pdTab = 'reviews'; toast(t('rv.thanks')); router(true); })
          .catch((error) => toast(error.message || 'Unable to submit the review.', 'err'));
      }
      S.reviews[id] = userReviews(id).concat([{ name: u.name, rating, text, date: Date.now(), verified: S.orders.some((o) => o.userId === u.id && o.items.some((it) => it.id === id)) }]);
      save('reviews');
      pdTab = 'reviews';
      toast(t('rv.thanks'));
      router(true);
    },
    newsletter(f) {
      const email = String(new FormData(f).get('email') || '').trim();
      if (!emailOk(email)) { toast(t('err.email'), 'err'); return; }
      const list = arr(store.get('newsletter', []));
      if (list.indexOf(email) < 0) list.push(email);
      store.set('newsletter', list);
      f.reset();
      toast(t('foot.subscribed'));
    },
    contact(f) {
      clearErrs(f);
      const fd = new FormData(f);
      const name = String(fd.get('name') || '').trim(), phone = normPhone(fd.get('phone')), msg = String(fd.get('message') || '').trim();
      let ok = true;
      if (name.length < 3) { ok = false; setErr(f, 'name', t('err.name')); }
      if (!phone) { ok = false; setErr(f, 'phone', t('err.phone')); }
      if (msg.length < 10) { ok = false; setErr(f, 'message', t('err.message')); }
      if (!ok) return;
      window.open(waLink(`${t('wa.contact', { name })}\n${t('f.phone')}: ${phone}\n\n${msg}`), '_blank', 'noopener');
      toast(t('contact.sent'));
      f.reset();
    },
    profile(f) {
      clearErrs(f);
      const u = currentUser(); if (!u) return;
      const fd = new FormData(f);
      const name = String(fd.get('name') || '').trim(), phone = normPhone(fd.get('phone')), email = String(fd.get('email') || '').trim();
      let ok = true;
      if (name.length < 3) { ok = false; setErr(f, 'name', t('err.name')); }
      if (API_MODE) {
        if (!ok) return;
        return API.member.updateProfile({ nickName: name, sex: Number(u.raw && u.raw.sex != null ? u.raw.sex : 0), regionId: u.raw && u.raw.regionId || '', region: u.raw && u.raw.region || '' }).then(async () => {
          await loadBackendAccount(); renderShell(); toast(t('acc.saved')); router(true);
        }).catch((error) => toast(error.message || 'Unable to save the profile.', 'err'));
      }
      if (!phone) { ok = false; setErr(f, 'phone', t('err.phone')); }
      else if (S.users.some((x) => x.id !== u.id && x.phone === phone)) { ok = false; setErr(f, 'phone', t('err.phoneUsed')); }
      if (email && !emailOk(email)) { ok = false; setErr(f, 'email', t('err.email')); }
      else if (email && S.users.some((x) => x.id !== u.id && (x.email || '').toLowerCase() === email.toLowerCase())) { ok = false; setErr(f, 'email', t('err.emailUsed')); }
      if (!ok) return;
      u.name = name; u.phone = phone; u.email = email;
      save('users'); renderShell(); toast(t('acc.saved')); router(true);
    },
    async password(f) {
      clearErrs(f);
      const u = currentUser(); if (!u) return;
      const fd = new FormData(f);
      const cp = String(fd.get('current') || ''), np = String(fd.get('password') || ''), np2 = String(fd.get('confirm') || '');
      let ok = true;
      if (API_MODE && !cp) { ok = false; setErr(f, 'current', t('err.pwCurrent')); }
      else if (!API_MODE && (await hashPw(cp)) !== u.pass) { ok = false; setErr(f, 'current', t('err.pwCurrent')); }
      if (np.length < 6) { ok = false; setErr(f, 'password', t('err.pwShort')); }
      if (np2 !== np || !np2) { ok = false; setErr(f, 'confirm', t('err.pwMatch')); }
      if (!ok) return;
      if (API_MODE) {
        try { await API.member.updatePassword(cp, np); f.reset(); toast(t('acc.pwUpdated')); }
        catch (error) { toast(error.message || 'Unable to update the password.', 'err'); }
        return;
      }
      u.pass = await hashPw(np); save('users'); f.reset(); toast(t('acc.pwUpdated'));
    },
    address(f) {
      clearErrs(f);
      const u = currentUser(); if (!u) return;
      const r = readAddress(f);
      if (!r.ok) { focusFirstErr(f); return; }
      if (API_MODE) {
        return saveBackendAddress(r.addr).then(async () => { await loadBackendAccount(); toast(t('acc.addrSaved')); router(true); }).catch((error) => toast(error.message || 'Unable to save the address.', 'err'));
      }
      u.addresses = arr(u.addresses);
      u.addresses.unshift(r.addr); u.addresses = u.addresses.slice(0, 5);
      save('users'); toast(t('acc.addrSaved')); router(true);
    },
    track(f) {
      clearErrs(f);
      const id = String(new FormData(f).get('id') || '').trim().toUpperCase();
      if (API_MODE) {
        if (!currentUser()) { go('#/login?r=' + encodeURIComponent('/track')); return; }
        return API.orders.detail(id).then((detail) => {
          const rawOrder = detail.order || detail.orderVO || detail;
          const mapped = backendOrder(Object.assign({}, rawOrder, { orderItems: detail.orderItems || detail.orderItemList || rawOrder.orderItems }));
          if (!mapped.id) throw new Error(apiCopy('The backend did not return this order.', 'لم يُرجع الخادم هذا الطلب.'));
          S.orders = [mapped].concat(S.orders.filter((order) => order.id !== mapped.id));
          go('#/order/' + mapped.id);
        }).catch((error) => { setErr(f, 'id', error.message || t('track.notFound')); });
      }
      const o = S.orders.find((x) => x.id.toUpperCase() === id);
      if (!o) { setErr(f, 'id', t('track.notFound')); return; }
      go('#/order/' + o.id);
    }
  };

  /* ---------------- Global events ---------------- */
  function applyLang() {
    document.documentElement.lang = S.lang;
    document.documentElement.dir = isAr() ? 'rtl' : 'ltr';
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.closest('.drawer, .modal, .suggest')) { closeDrawers(); closeModal(); closeSuggest(); }
    const el = e.target.closest('[data-act]');
    if (!e.target.closest('.search')) closeSuggest();
    if (!el) return;
    const fn = ACTS[el.dataset.act];
    if (!fn) return;
    if (el.tagName === 'BUTTON' || el.tagName === 'A') e.preventDefault();
    try { const result = fn(el, e); if (result && result.catch) result.catch((err) => { console.error(err); toast(err.message || 'The requested action failed.', 'err'); }); } catch (err) { console.error(err); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (API_MODE && el.matches('[data-cart-check]')) {
      API.cart.checked(el.dataset.cartCheck, el.checked).then(async () => { await loadBackendCart(); refreshCartViews(); }).catch((error) => { el.checked = !el.checked; toast(error.message || 'Unable to update cart selection.', 'err'); });
    } else if (API_MODE && el.id === 'backend-address') {
      refreshBackendCheckout(el.value).catch((error) => toast(error.message || 'Unable to load delivery options.', 'err'));
    } else if (API_MODE && el.id === 'backend-coupon') {
      const nextCoupon = el.value;
      const previousCoupon = backendSelectedCouponId(S.backendTradePreview);
      (async () => {
        if (nextCoupon === previousCoupon) return;
        if (previousCoupon) await API.cart.selectCoupon(previousCoupon, false, 'CART');
        if (nextCoupon) await API.cart.selectCoupon(nextCoupon, true, 'CART');
        S.backendTradePreview = await API.cart.checkout('CART');
        router(true);
      })().catch(async (error) => {
        try { S.backendTradePreview = await API.cart.checkout('CART'); router(true); } catch (refreshError) { /* preserve the original selection error */ }
        toast(error.message || 'Unable to apply this coupon.', 'err');
      });
    } else if (API_MODE && el.matches('input[name="backend-shipping"]')) {
      S.backendSelectedShipping = el.value;
      API.cart.selectShippingMethod(el.value, 'CART').then(async () => { S.backendTradePreview = await API.cart.checkout('CART'); router(true); }).catch((error) => toast(error.message || 'Unable to select delivery method.', 'err'));
    } else if (API_MODE && el.id === 'rv-order-item') {
      const sku = el.selectedOptions[0] && el.selectedOptions[0].dataset.skuId;
      const field = el.form && el.form.querySelector('[name="skuId"]');
      if (field && sku) field.value = sku;
    } else if (el.matches('[data-state-select]')) onStateChange(el);
    else if (el.matches('[data-city-select]')) onCityChange(el);
    else if (el.matches('[data-filter]')) readFilters();
    else if (el.matches('[data-sort]')) { if (LF) { LF.sort = el.value; applyFilters(); } }
    else if (el.matches('input[name="method"]')) {
      CO.method = el.value;
      $$('#co-delivery label.opt').forEach((o) => o.classList.toggle('on', o.querySelector('input').checked));
      renderCoSummary(); renderPayInfo();
    } else if (el.matches('input[name="pay"]')) {
      CO.pay = el.value;
      $$('#co-pay-card label.opt').forEach((o) => o.classList.toggle('on', o.querySelector('input').checked));
      $('#pay-err').hidden = true;
      renderPayInfo();
    }
    const fld = el.closest && el.closest('.field.err'); if (fld) fld.classList.remove('err');
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    const fld = el.closest && el.closest('.field.err'); if (fld) fld.classList.remove('err');
    if (el.id === 'q') renderSuggest(el.value);
  });
  document.addEventListener('focusin', (e) => { if (e.target.id === 'q' && e.target.value) renderSuggest(e.target.value); });
  document.addEventListener('submit', (e) => {
    const f = e.target;
    const k = f.dataset && f.dataset.form;
    if (!k || !FORMS[k]) return;
    e.preventDefault();
    try { const r = FORMS[k](f); if (r && r.catch) r.catch((err) => { console.error(err); toast(err.message || 'The form could not be submitted.', 'err'); }); } catch (err) { console.error(err); toast(err.message || 'The form could not be submitted.', 'err'); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeModal(); closeDrawers(); closeSuggest(); return; }
    if (e.target.id === 'q') {
      const items = $$('#suggest .sg-item');
      if (!items.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        sgIndex = (sgIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((x, i) => x.classList.toggle('hl', i === sgIndex));
      } else if (e.key === 'Enter' && sgIndex >= 0) { e.preventDefault(); items[sgIndex].click(); location.hash = items[sgIndex].getAttribute('href'); }
    }
  });
  $('#overlay').addEventListener('click', closeDrawers);
  $('#totop').addEventListener('click', ACTS.totop);
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      $('#header').classList.toggle('scrolled', y > 8);
      $('#totop').classList.toggle('show', y > 700);
      ticking = false;
    });
  }, { passive: true });
  window.addEventListener('hashchange', () => router());
  window.addEventListener('ff:session-cleared', () => {
    if (!API_MODE) return;
    clearBackendAccount();
    renderShell();
    router();
  });
  window.addEventListener('storage', (e) => {
    if (API_MODE) return;
    if (e.key === 'ff_cart') { S.cart = arr(store.get('cart', [])).filter((l) => PMAP[l.id]); updateCounts(); }
    if (e.key === 'ff_wish') { S.wish = arr(store.get('wish', [])); updateCounts(); }
  });

  /* ---------------- Boot ---------------- */
  applyLang();
  cur = parseHash();
  renderShell();
  router();
})();
