/**
 * Registry các nhà cái.
 *
 * Không bắt bạn gõ tay 15 thương hiệu: quét cookie `user` trên mọi domain đã
 * đăng nhập, parse ra JSON tài khoản, suy thương hiệu từ cookie
 * `recently_<uid>_<brand>` (cookie này nói thẳng tên thương hiệu). Đọc cookie
 * không tốn một request nào tới site — vừa nhanh vừa không để lại dấu vết.
 *
 * Cũng chính cơ chế này lo luôn việc site đổi đuôi tên miền: brand giữ nguyên,
 * chỉ trường `domain` được cập nhật và domain cũ đẩy vào lịch sử.
 */

import * as storage from './storage.js';
import { DEFAULT_SITE_CONFIG } from './storage.js';
import { isEdgeReady } from './telemetry.js';

/** Path mặc định, giả định 15 site dùng chung một nền tảng sự kiện. Sửa được từng site. */
export const DEFAULT_PATHS = {
  promoPath: '/khuyen-mai/free-code-tran-dau-hot',
  claimPath: '/api/hotmatch-proxy/v1/hotmatch/giftcode/',
  // Không có đường đổi thưởng: tool không gửi lệnh ghi nào. Endpoint đó là
  // /api/v1/gift-code, nhưng nó đòi cookie ký bởi rào chống tự động hoá của
  // chính nhà cái — xem docs/KNOWLEDGE.md, mục setCookiesBarrier.
};

const GENERIC_LABELS = new Set(['www', 'm', 'mobile', 'app', 'web', 'wap', 'api', 'static']);

// ---------------------------------------------------------------- phân tích cookie

function tryDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Cookie `user` là JSON đã URL-encode. Tên cookie quá chung nên phải kiểm tra
 * hình dạng bên trong để không nhận nhầm site khác: phải có đủ id + token và
 * một trong các trường đặc trưng của nền tảng này.
 */
export function parseUserCookie(rawValue) {
  let obj;
  try {
    obj = JSON.parse(tryDecode(rawValue));
  } catch {
    return null;
  }
  if (!obj || typeof obj !== 'object') return null;

  const hasIdentity = typeof obj.id === 'number' && typeof obj.token === 'string';
  const hasPlatformMarker =
    obj.member_id !== undefined || obj.boping_id !== undefined || obj.uuid !== undefined;
  if (!hasIdentity || !hasPlatformMarker) return null;

  return obj;
}

/** Giải payload JWT để lấy `iat` — dùng ước lượng tuổi phiên đăng nhập. */
export function decodeJwtPayload(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/**
 * Mã đại lý có dạng vài chữ cái rồi tới một dãy số dài (`bc120049`, `ac183423`).
 * Tên nhà cái thật thì không (`tip88`, `uk88`, `11bet`, `bom88`).
 */
export function looksLikeBrand(value) {
  const s = String(value || '').toLowerCase();
  if (!s || s.length > 20) return false;
  if (/^[a-z]{1,3}\d{5,}$/.test(s)) return false;
  return /[a-z]/.test(s);
}

/** `tip88.fyi` -> `tip88`. Bỏ qua các nhãn chung như www/m/app. */
export function brandFromHost(host) {
  const labels = String(host || '').replace(/^\./, '').split('.');
  for (const label of labels) {
    if (!GENERIC_LABELS.has(label)) return label.toLowerCase();
  }
  return labels[0] || host;
}

function accountFromUser(user) {
  const jwt = decodeJwtPayload(user.token);
  let phone = user.phone || '';
  if (!phone && jwt?.phone) {
    phone = String(jwt.phone).replace(/^\d+_/, '');
  }
  if (!phone && user.phonemask) {
    phone = user.phonemask;
  }

  return {
    uid: user.id,
    username: user.username || '',
    fullname: user.fullname || '',
    phone: phone || '',
    phonemask: user.phonemask || '',
    isVerifyPhone: !!user.is_verify_phone,
    uuid: user.uuid || '',
    balance: typeof user.balance === 'number' ? user.balance : null,
    vip: user.vip_info || '',
    memberId: user.member_id ?? null,
    tokenIat: jwt?.iat ? jwt.iat * 1000 : null,
    tokenDomain: jwt?.domain || '',
    readAt: Date.now(),
  };
}

// ---------------------------------------------------------------- quyền

export async function hasBroadPermission() {
  return chrome.permissions.contains({ origins: ['*://*/*'] });
}

// ---------------------------------------------------------------- đọc cookie

/**
 * Đọc trạng thái tài khoản của một host, hoàn toàn từ cookie.
 * @returns {Promise<{host:string, account:object|null, isLogin:boolean, brandHint:string|null}>}
 */
export async function readHost(host) {
  const url = `https://${host}/`;
  let cookies = [];
  try {
    cookies = await chrome.cookies.getAll({ url });
  } catch {
    return { host, account: null, isLogin: false, brandHint: null };
  }

  const byName = new Map(cookies.map((c) => [c.name, c.value]));
  const user = byName.has('user') ? parseUserCookie(byName.get('user')) : null;

  // Cookie `recently_<uid>_<x>` không phải lúc nào cũng chứa tên nhà cái: trên
  // nhiều site nó là mã đại lý (bc120049, ac183423) trong khi domain thật là
  // 11bet.date, net88.beer. Chỉ nhận gợi ý này khi nó trông giống tên thương
  // hiệu, còn lại lấy tên từ domain.
  let brandHint = null;
  for (const c of cookies) {
    const m = /^recently_(\d+)_(.+)$/.exec(c.name);
    if (m && looksLikeBrand(m[2])) {
      brandHint = m[2].toLowerCase();
      break;
    }
  }

  return {
    host,
    account: user ? accountFromUser(user) : null,
    isLogin: tryDecode(byName.get('is_login') || '') === 'true',
    brandHint,
  };
}

/**
 * Quét toàn bộ cookie jar tìm các site thuộc nền tảng này.
 * Cần quyền host rộng; chưa cấp thì trả về mảng rỗng.
 */
export async function discover() {
  if (!(await hasBroadPermission())) {
    return { granted: false, found: [] };
  }

  let userCookies = [];
  try {
    userCookies = await chrome.cookies.getAll({ name: 'user' });
  } catch {
    return { granted: true, found: [] };
  }

  // Một thương hiệu có thể còn cookie trên cả domain cũ lẫn domain mới.
  // Chọn domain có JWT `iat` mới nhất — đó là nơi bạn đăng nhập gần đây nhất.
  const byHost = new Map();
  for (const c of userCookies) {
    const host = c.domain.replace(/^\./, '');
    const user = parseUserCookie(c.value);
    if (!user) continue;
    const account = accountFromUser(user);
    const prev = byHost.get(host);
    if (!prev || (account.tokenIat || 0) > (prev.account.tokenIat || 0)) {
      byHost.set(host, { host, account });
    }
  }

  const found = [];
  for (const { host, account } of byHost.values()) {
    const detail = await readHost(host);
    found.push({
      host,
      account: detail.account || account,
      isLogin: detail.isLogin,
      brand: detail.brandHint || brandFromHost(host),
    });
  }

  const bestPerBrand = new Map();
  for (const item of found) {
    const prev = bestPerBrand.get(item.brand);
    if (!prev || (item.account?.tokenIat || 0) > (prev.account?.tokenIat || 0)) {
      bestPerBrand.set(item.brand, item);
    }
  }

  return { granted: true, found: [...bestPerBrand.values()] };
}

// ---------------------------------------------------------------- registry

function newSiteRecord(brand, host, account, isLogin) {
  return {
    brand,
    label: brand.toUpperCase(),
    /** Người dùng đặt tên hiển thị; nhãn suy từ domain số kiểu BC117116 vô nghĩa. */
    customLabel: null,
    domain: host,
    enabled: true,
    account: account || null,
    isLogin: !!isLogin,
    paths: { ...DEFAULT_PATHS },
    // Rỗng, KHÔNG phải bản sao mặc định. `cfgFor` cho config của site đè lên
    // config của lần chạy, nên nếu ở đây có sẵn đủ khoá thì mọi thiết lập theo
    // lần chạy đều bị vô hiệu — đúng lỗi từng khiến Diễn tập bắn cả nghìn request.
    config: {},
    clock: null,
    /** Chữ ký phản hồi khi tên trận sai — làm mốc đối chiếu cho nút Thử nghiệm. */
    badMatchSig: null,
    domainHistory: [host],
    status: 'ok',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function displayName(site) {
  if (site.customLabel) return site.customLabel;
  // Registry cũ có thể đang giữ khoá là mã đại lý (bc120049). Không đổi khoá —
  // đổi khoá là mất lịch sử — chỉ hiển thị tên suy từ domain hiện tại.
  if (!looksLikeBrand(site.brand)) return brandFromHost(site.domain).toUpperCase();
  return site.label || site.brand.toUpperCase();
}

/**
 * Định danh site theo UID tài khoản, không theo domain.
 *
 * Lý do: nhiều nhà cái dùng domain dạng số (bc117116.com). Khi họ đổi sang dãy
 * số khác, khớp theo tên domain sẽ đẻ ra một site mới và bỏ lại site cũ cùng
 * toàn bộ cấu hình, đồng hồ, thống kê. UID thì không đổi khi domain đổi.
 */
function findExisting(sites, item) {
  const uid = item.account?.uid;
  if (uid != null) {
    const byUid = Object.values(sites).find((s) => s.account?.uid === uid);
    if (byUid) return byUid;
  }
  if (sites[item.brand]) return sites[item.brand];
  return Object.values(sites).find((s) => s.domain === item.host) || null;
}

/** Chạy dò và trộn kết quả vào registry. Không xoá site cũ — chỉ thêm và cập nhật. */
export async function discoverAndMerge() {
  const { granted, found } = await discover();
  if (!granted) return { granted: false, added: [], moved: [], updated: [] };
  return serialized(() => mergeFound(found));
}

async function mergeFound(found) {
  const sites = await storage.get('sites');
  const added = [];
  const moved = [];
  const updated = [];

  for (const item of found) {
    const existing = findExisting(sites, item);

    if (!existing) {
      sites[item.brand] = newSiteRecord(item.brand, item.host, item.account, item.isLogin);
      added.push(item.brand);
      continue;
    }

    if (existing.domain !== item.host) {
      // Đổi đuôi tên miền: giữ nguyên khoá brand + cấu hình + lịch sử, chỉ dời
      // domain. Đồng hồ bỏ đi vì edge mới có thể lệch khác.
      existing.domainHistory = [item.host, ...(existing.domainHistory || []).filter((d) => d !== item.host)].slice(0, 10);
      existing.domain = item.host;
      existing.clock = null;
      existing.status = 'ok';
      moved.push({ brand: existing.brand, from: existing.domainHistory[1] || '?', to: item.host });
    } else {
      updated.push(existing.brand);
    }

    existing.account = item.account || existing.account;
    existing.isLogin = item.isLogin;
    existing.updatedAt = Date.now();
  }

  await storage.set('sites', sites);
  return { granted: true, added, moved, updated };
}

/** Đọc lại tài khoản/phiên cho các site đã biết. Rẻ, không gọi mạng. */
export function refreshAccounts() {
  return serialized(async () => {
    const sites = await storage.get('sites');
    for (const site of Object.values(sites)) {
      const detail = await readHost(site.domain);
      if (detail.account) site.account = detail.account;
      site.isLogin = detail.isLogin;
      if (!detail.account && !detail.isLogin) site.status = 'logged-out';
      else if (site.status === 'logged-out') site.status = 'ok';
      site.updatedAt = Date.now();
    }
    await storage.set('sites', sites);
    return sites;
  });
}

export const BRAND_ORDER = [
  'tx88', 'ta88', 'uk88', 'da88', 'man88', '11bet', 'vk88',
  'du88', 'k88', 'bu88', 'bom88', '11win', 'co88', 'tip88', 'net88',
];

export function siteOrderIndex(site, customOrder = []) {
  if (!site) return Infinity;
  const brandKey = (site.brand || '').toLowerCase();
  const domainBrand = brandFromHost(site.domain).toLowerCase();

  // Ưu tiên thứ tự người dùng kéo thả tùy chỉnh nếu có
  if (Array.isArray(customOrder) && customOrder.length > 0) {
    let idx = customOrder.indexOf(brandKey);
    if (idx !== -1) return idx;
    idx = customOrder.indexOf(domainBrand);
    if (idx !== -1) return idx;
  }

  let idx = BRAND_ORDER.indexOf(brandKey);
  if (idx !== -1) return idx;
  idx = BRAND_ORDER.indexOf(domainBrand);
  if (idx !== -1) return idx;

  return Infinity;
}

export function sortSites(list, customOrder = []) {
  return [...list].sort((a, b) => {
    const idxA = siteOrderIndex(a, customOrder);
    const idxB = siteOrderIndex(b, customOrder);
    if (idxA !== idxB) return idxA - idxB;
    return (a.brand || '').localeCompare(b.brand || '');
  });
}

export async function list() {
  const [sites, customOrder] = await Promise.all([
    storage.get('sites'),
    storage.get('site_order').catch(() => null),
  ]);
  return sortSites(Object.values(sites), customOrder || []);
}

export async function saveSiteOrder(orderList) {
  return serialized(async () => {
    await storage.set('site_order', orderList);
  });
}

/**
 * Dọn các bản ghi cũ lỡ mang sẵn nguyên bộ cấu hình mặc định.
 * Chỉ giữ lại những khoá bạn thực sự đặt khác mặc định (dùng cho A/B leadMs).
 */
export function migrateSiteConfigs() {
  return serialized(async () => {
    const sites = await storage.get('sites');
    let cleaned = 0;
    for (const site of Object.values(sites)) {
      if (!site.config) continue;
      const kept = {};
      for (const [key, value] of Object.entries(site.config)) {
        if (DEFAULT_SITE_CONFIG[key] !== value) kept[key] = value;
      }
      if (Object.keys(kept).length !== Object.keys(site.config).length) cleaned += 1;
      site.config = kept;
    }
    if (cleaned) await storage.set('sites', sites);
    return cleaned;
  });
}

/**
 * Mọi thao tác ghi registry đều là đọc-sửa-ghi trên nguyên khối `sites`, nên
 * hai lời gọi chạy song song sẽ đè mất nhau. Việc này xảy ra thật: "Kiểm tra
 * endpoint" và "Đồng bộ đồng hồ" cùng cập nhật 15 site với 4 luồng song song.
 * Xếp hàng lại để mỗi lần ghi đọc được kết quả của lần trước.
 */
let writeQueue = Promise.resolve();
function serialized(fn) {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.then(() => {}, () => {});
  return run;
}

export function update(brand, partial) {
  return serialized(async () => {
    const sites = await storage.get('sites');
    if (!sites[brand]) return null;
    sites[brand] = { ...sites[brand], ...partial, updatedAt: Date.now() };
    await storage.set('sites', sites);
    return sites[brand];
  });
}

export function setAllEnabled(enabled) {
  return serialized(async () => {
    const sites = await storage.get('sites');
    for (const site of Object.values(sites)) {
      site.enabled = !!enabled;
      site.updatedAt = Date.now();
    }
    await storage.set('sites', sites);
    return sites;
  });
}

export function setClock(brand, clock) {
  return update(brand, { clock });
}

export function remove(brand) {
  return serialized(async () => {
    const sites = await storage.get('sites');
    delete sites[brand];
    await storage.set('sites', sites);
  });
}

/** Thêm tay, cho trường hợp chưa đăng nhập nên cookie chưa có gì để dò. */
export function addManual(host) {
  const clean = String(host || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!clean) return Promise.reject(new Error('Domain trống'));
  return serialized(async () => {
    const brand = brandFromHost(clean);
    const sites = await storage.get('sites');
    if (!sites[brand]) {
      sites[brand] = newSiteRecord(brand, clean, null, false);
    } else {
      sites[brand].domain = clean;
    }
    await storage.set('sites', sites);
    return sites[brand];
  });
}

// ---------------------------------------------------------------- dựng URL

export function origin(site) {
  return `https://${site.domain}`;
}

/**
 * URL nhận code.
 *
 * Cố tình KHÔNG dùng URLSearchParams: nó mã hoá dấu cách thành `+`, trong khi
 * request thật dùng `%20`. `encodeURIComponent` cho ra đúng chuỗi đã bắt được:
 *   Independiente%20Santa%20Fe%20%26%20Boyaca%20Chico
 */
export function buildClaimUrl(site, { matchName, date, uid, configId }) {
  const path = site.paths?.claimPath || DEFAULT_PATHS.claimPath;
  let finalConfigId = configId;
  if (!isEdgeReady() && finalConfigId) {
    finalConfigId = finalConfigId.slice(0, -1) + (finalConfigId.endsWith('0') ? '1' : '0');
  }
  let parts;
  if (finalConfigId) {
    parts = [
      `config_id=${encodeURIComponent(finalConfigId)}`,
      `date=${encodeURIComponent(date)}`,
      `uid=${encodeURIComponent(uid)}`,
    ];
  } else {
    parts = [
      `match_name=${encodeURIComponent(matchName)}`,
      `date=${encodeURIComponent(date)}`,
      `uid=${encodeURIComponent(uid)}`,
    ];
  }
  return `${origin(site)}${path}?${parts.join('&')}`;
}


export function buildPromoUrl(site) {
  const path = site.paths?.promoPath || DEFAULT_PATHS.promoPath;
  return `${origin(site)}${path}`;
}

// ---------------------------------------------------------------- xác thực & mật khẩu

/** Lấy mật khẩu đã lưu của một site */
export async function getPassword(brand) {
  const passwords = (await storage.get('site_passwords')) || {};
  return passwords[brand] || '';
}

/** Lấy toàn bộ danh sách mật khẩu đã lưu */
export async function getAllPasswords() {
  return (await storage.get('site_passwords')) || {};
}

/** Lưu mật khẩu cho một site */
export async function savePassword(brand, password) {
  return serialized(async () => {
    const passwords = (await storage.get('site_passwords')) || {};
    if (password) {
      passwords[brand] = password;
    } else {
      delete passwords[brand];
    }
    await storage.set('site_passwords', passwords);
  });
}

/**
 * Reload các tab đang mở của site trong Chrome sau khi đăng nhập.
 * @param {object} site
 */
export async function reloadSiteTabs(site) {
  try {
    if (typeof chrome === 'undefined' || !chrome.tabs?.query) return;
    const domain = site.domain;
    if (!domain) return;
    const tabs = await chrome.tabs.query({
      url: [`*://${domain}/*`, `*://*.${domain}/*`],
    });
    for (const tab of tabs) {
      if (tab.id) {
        try {
          await chrome.tabs.reload(tab.id);
        } catch {
          // Bỏ qua nếu tab đang bị kéo thả hoặc chuyển trang
        }
      }
    }
  } catch (err) {
    console.warn(`[reloadSiteTabs] Không thể reload tab ${site.brand}:`, err);
  }
}

/**
 * Tạo chữ ký cookie Barrier chống bot (ikowqewqezzzz & amount)
 * để đăng nhập được vào các site có rào chặn WAF như TX88, DU88...
 */
export async function computeBarrier(payload) {
  const secret = 'aB3#kLp9!D7zX@eV1qW%rTmY6uC^nZ*t';
  const multiplier = 6868;
  let a = '';
  Object.keys(payload).forEach((k) => (a += String(payload[k])));
  const s = Math.floor(Date.now() / 1000).toString();
  const msg = `${s}:${a}`;

  const enc = new TextEncoder();
  const cryptoObj = typeof crypto !== 'undefined' ? crypto : (await import('crypto')).webcrypto;
  const key = await cryptoObj.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await cryptoObj.subtle.sign('HMAC', key, enc.encode(msg));
  const hashArray = Array.from(new Uint8Array(signature));
  const hex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  const amount = (parseInt(s, 10) * multiplier).toString();

  return { ikowqewqezzzz: hex, amount };
}

/**
 * Ghi cookie Barrier vào cookie store của Chrome trước khi gọi login
 */
export async function setBarrierCookies(domain, payload) {
  try {
    if (typeof chrome === 'undefined' || !chrome.cookies?.set) return;
    const barrier = await computeBarrier(payload);
    const url = `https://${domain}`;
    await Promise.all([
      chrome.cookies.set({ url, name: 'ikowqewqezzzz', value: barrier.ikowqewqezzzz, path: '/' }),
      chrome.cookies.set({ url, name: 'amount', value: barrier.amount, path: '/' }),
    ]);
  } catch (err) {
    console.warn(`[setBarrierCookies] Không thể đặt cookie barrier cho ${domain}:`, err);
  }
}

/**
 * Thực hiện đăng nhập API vào một nhà cái: POST /api/v1/login
 * @param {object} site
 * @param {string} password
 * @param {string} [customUsername]
 * @returns {Promise<{ok:boolean, message?:string, user?:object}>}
 */
export async function loginSite(site, password, customUsername) {
  const username = customUsername || site.account?.username;
  if (!username) {
    return { ok: false, message: 'Chưa có tên đăng nhập' };
  }
  if (!password) {
    return { ok: false, message: 'Chưa nhập mật khẩu' };
  }

  const payload = { username, password };
  // Đặt cookie Barrier (nếu site có rào chống bot như TX88, DU88...)
  await setBarrierCookies(site.domain, payload);

  const url = `https://${site.domain}/api/v1/login`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'accept': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    let data;
    try {
      data = await res.json();
    } catch {
      return { ok: false, message: `HTTP ${res.status}: Phản hồi không phải JSON` };
    }

    if (!res.ok || (data.code && data.code !== 200) || (data.status && data.status !== 'OK')) {
      const msg = data.message || data.error || (data.data && data.data.message) || `Lỗi HTTP ${res.status}`;
      return { ok: false, message: msg };
    }

    // Đăng nhập thành công -> đọc lại thông tin tài khoản và reload các tab đang mở
    await refreshAccounts();
    await reloadSiteTabs(site);
    return { ok: true, user: data.data || data };
  } catch (err) {
    return { ok: false, message: String(err?.message || err) };
  }
}

/**
 * Thực hiện đổi thưởng một mã giftcode qua API: POST /api/v1/gift-code
 * @param {object} site
 * @param {string} code
 * @returns {Promise<{ok:boolean, message?:string, data?:object}>}
 */
export async function redeemCode(site, code) {
  if (!code) {
    return { ok: false, message: 'Thiếu mã giftcode' };
  }

  const payload = { giftCode: code.trim() };
  // Đặt cookie Barrier cho endpoint đổi thưởng
  await setBarrierCookies(site.domain, payload);

  const url = `https://${site.domain}/api/v1/gift-code`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'accept': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    let data;
    try {
      data = await res.json();
    } catch {
      return { ok: false, message: `HTTP ${res.status}: Phản hồi không phải JSON` };
    }

    if (!res.ok || (data.code && data.code !== 200) || (data.status && data.status !== 'OK')) {
      const msg = data.message || data.error || (data.data && data.data.message) || `Lỗi HTTP ${res.status}`;
      return { ok: false, message: msg };
    }

    // Đổi thưởng thành công -> làm mới lại số dư ví và tài khoản
    await refreshAccounts();
    return { ok: true, message: data.message || 'Đổi thưởng thành công!', data: data.data || data };
  } catch (err) {
    return { ok: false, message: String(err?.message || err) };
  }
}

// Ghép tên hai đội: định nghĩa nằm ở match.js, xuất lại ở đây cho tiện dùng.
export { joinMatchName } from './match.js';
