/**
 * HotMatch Telemetry & Command Center Application Logic
 */

// Thông tin tài khoản đăng nhập cố định
const AUTH_USER = 'minh003';
const AUTH_PASS = '383333';

// Trạng thái ứng dụng
let currentDevices = [];
let selectedDeviceId = null;
let masterActive = true;
let pollTimer = null;

// Lấy cấu hình Supabase từ localStorage
function getSupabaseConfig() {
  const saved = localStorage.getItem('hotmatch_supabase_cfg');
  if (saved) {
    try { return JSON.parse(saved); } catch {}
  }
  return {
    url: 'https://cjeghjdkitatmqpljjap.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNqZWdoamRraXRhdG1xcGxqamFwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgwMjM5MDEsImV4cCI6MjEwMzU5OTkwMX0.o9O7T_79FlWDQWvmY7jYcJDIhJPGSJvEX4jBrp1C9xY',
  };
}

function saveSupabaseConfig(url, key) {
  localStorage.setItem('hotmatch_supabase_cfg', JSON.stringify({ url: url.trim().replace(/\/$/, ''), key: key.trim() }));
}

function headers(key) {
  return {
    'Content-Type': 'application/json',
    apikey: key,
    Authorization: `Bearer ${key}`,
  };
}

// ------------------------------------------------------------------ API SUPABASE
async function apiGetSystemConfig() {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key) return null;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/system_config?id=eq.global&select=*`, {
      headers: headers(cfg.key),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data[0] || null;
  } catch (err) {
    console.error('Lỗi lấy system_config:', err);
    return null;
  }
}

async function apiSetMasterSwitch(isActive) {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key) return false;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/system_config?id=eq.global`, {
      method: 'PATCH',
      headers: { ...headers(cfg.key), Prefer: 'return=representation' },
      body: JSON.stringify({ is_active: isActive, updated_at: new Date().toISOString() }),
    });
    return res.ok;
  } catch (err) {
    console.error('Lỗi cập nhật Master Switch:', err);
    return false;
  }
}

async function apiGetDevices() {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key) return [];
  try {
    const res = await fetch(`${cfg.url}/rest/v1/devices?select=*&order=last_seen_at.desc`, {
      headers: headers(cfg.key),
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (err) {
    console.error('Lỗi lấy danh sách devices:', err);
    return [];
  }
}

async function apiUpdateDevice(deviceId, patch) {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key) return false;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/devices?device_id=eq.${encodeURIComponent(deviceId)}`, {
      method: 'PATCH',
      headers: { ...headers(cfg.key), Prefer: 'return=representation' },
      body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
    });
    return res.ok;
  } catch (err) {
    console.error('Lỗi cập nhật device:', err);
    return false;
  }
}

// ------------------------------------------------------------------ TIỆN ÍCH
function formatMoney(amount) {
  if (typeof amount !== 'number' || isNaN(amount)) return '0 đ';
  return amount.toLocaleString('vi-VN') + ' đ';
}

function timeAgo(isoString) {
  if (!isoString) return 'Chưa rõ';
  const diffSec = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (diffSec < 15) return 'Vừa xong';
  if (diffSec < 60) return `${diffSec}s trước`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`;
  return `${Math.floor(diffSec / 86400)} ngày trước`;
}

function isOnline(isoString) {
  if (!isoString) return false;
  const diffSec = (Date.now() - new Date(isoString).getTime()) / 1000;
  return diffSec < 300; // Hoạt động trong 5 phút gần nhất
}

function showToast(msg, isBad = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.borderColor = isBad ? 'var(--bad)' : 'var(--good)';
  t.style.display = 'block';
  setTimeout(() => { t.style.display = 'none'; }, 3500);
}

// ------------------------------------------------------------------ GIAO DIỆN
function renderMasterSwitch(isActive) {
  masterActive = isActive;
  const sw = document.getElementById('master-switch');
  const txt = document.getElementById('master-status-text');
  sw.checked = isActive;
  txt.textContent = isActive ? 'BẬT (Bình thường)' : 'TẮT (Toàn bộ dính bẫy)';
  txt.className = `switch-sub ${isActive ? 'text-good' : 'text-bad'}`;
}

function renderGlobalStats(devices) {
  document.getElementById('stat-devices').textContent = devices.length;
  const onlineCount = devices.filter((d) => isOnline(d.last_seen_at)).length;
  document.getElementById('stat-online').textContent = onlineCount;

  let totalSites = 0;
  let totalBalance = 0;
  for (const d of devices) {
    const list = Array.isArray(d.sites_summary) ? d.sites_summary : [];
    totalSites += list.length;
    for (const s of list) {
      if (typeof s.balance === 'number') totalBalance += s.balance;
    }
  }
  document.getElementById('stat-sites').textContent = totalSites;
  document.getElementById('stat-balance').textContent = formatMoney(totalBalance);
}

function renderUserTabs(devices) {
  const container = document.getElementById('user-tabs-list');
  if (!devices.length) {
    container.innerHTML = '<div class="tab-empty">Chưa có thiết bị nào kết nối. Hãy mở extension trên Chrome.</div>';
    document.getElementById('user-detail-section').style.display = 'none';
    document.getElementById('no-user-selected').style.display = 'flex';
    return;
  }

  container.innerHTML = '';
  for (const dev of devices) {
    const online = isOnline(dev.last_seen_at);
    const item = document.createElement('div');
    item.className = `user-tab-item ${dev.device_id === selectedDeviceId ? 'active' : ''}`;
    
    let dotClass = online ? 'online' : '';
    if (dev.is_active === false) dotClass = 'blocked';

    const displayName = dev.alias || dev.sites_summary?.[0]?.username || `Device-${dev.device_id.slice(0, 6)}`;

    item.innerHTML = `
      <span class="indicator-dot ${dotClass}"></span>
      <span class="tab-name">${displayName}</span>
    `;

    item.addEventListener('click', () => {
      selectedDeviceId = dev.device_id;
      renderUserTabs(devices);
      renderUserDetail(dev);
    });

    container.appendChild(item);
  }

  // Tự động chọn tab đầu tiên nếu chưa chọn
  if (!selectedDeviceId && devices.length > 0) {
    selectedDeviceId = devices[0].device_id;
    renderUserTabs(devices);
    renderUserDetail(devices[0]);
  } else {
    const current = devices.find((d) => d.device_id === selectedDeviceId);
    if (current) renderUserDetail(current);
  }
}

function renderUserDetail(dev) {
  document.getElementById('no-user-selected').style.display = 'none';
  const panel = document.getElementById('user-detail-section');
  panel.style.display = 'flex';

  const online = isOnline(dev.last_seen_at);
  const aliasInput = document.getElementById('input-user-alias');
  aliasInput.value = dev.alias || '';
  aliasInput.placeholder = dev.sites_summary?.[0]?.username || `Device-${dev.device_id.slice(0, 6)}`;

  const statusBadge = document.getElementById('current-user-status');
  statusBadge.textContent = online ? 'Online' : 'Offline';
  statusBadge.className = `status-badge ${online ? '' : 'offline'}`;

  document.getElementById('current-device-id').textContent = `ID: ${dev.device_id}`;
  document.getElementById('current-last-seen').textContent = `Lần cuối: ${timeAgo(dev.last_seen_at)}`;
  document.getElementById('current-user-agent').textContent = dev.user_agent ? dev.user_agent.split(') ')[0] + ')' : '';

  // User Switch
  const userSw = document.getElementById('user-switch');
  const userSwStatus = document.getElementById('user-switch-status');
  const isAllowed = dev.is_active !== false;
  userSw.checked = isAllowed;
  userSwStatus.textContent = isAllowed ? 'Đang cho phép' : 'ĐÃ KHÓA NGẦM (Dính bẫy)';
  userSwStatus.className = `status-txt ${isAllowed ? 'text-good' : 'text-bad'}`;

  // Render Sub-tab Sites
  renderSitesTable(dev.sites_summary || []);

  // Render Sub-tab Runs
  renderRunsDetail(dev.latest_run);
}

function renderSitesTable(sitesList) {
  const tbody = document.getElementById('sites-table-body');
  const summary = document.getElementById('sites-summary-text');

  if (!sitesList.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="empty-cell">Chưa có dữ liệu site nào.</td></tr>';
    summary.textContent = '0 site · Tổng số dư: 0 đ';
    return;
  }

  let totalBal = 0;
  let loggedInCount = 0;

  tbody.innerHTML = sitesList.map((s) => {
    if (s.isLogin) loggedInCount++;
    if (typeof s.balance === 'number') totalBal += s.balance;

    const brandName = s.label || s.brand?.toUpperCase() || 'UNKNOWN';
    const statusChip = s.isLogin
      ? '<span class="chip chip-good">Đã đăng nhập</span>'
      : '<span class="chip chip-dim">Hết phiên</span>';

    const phoneHtml = s.phone
      ? `<strong class="mono-code" style="color:var(--text);">${s.phone}</strong>` +
        (s.isVerifyPhone ? ' <span class="chip chip-good tiny" style="font-size:0.68rem;padding:1px 5px;">✔ Đã xác thực</span>' : '')
      : '<span class="dim">—</span>';

    return `
      <tr>
        <td><strong>${brandName}</strong></td>
        <td class="mono-code">${s.domain || '—'}</td>
        <td><strong>${s.username || '—'}</strong></td>
        <td>${s.fullname || '—'}</td>
        <td>${phoneHtml}</td>
        <td class="num text-accent"><strong>${formatMoney(s.balance)}</strong></td>
        <td><span class="chip chip-warn">${s.vip || 'VIP 0'}</span></td>
        <td>${statusChip}</td>
        <td class="dim">${timeAgo(s.updatedAt)}</td>
      </tr>
    `;
  }).join('');

  summary.textContent = `${loggedInCount}/${sitesList.length} site đã đăng nhập · Tổng số dư: ${formatMoney(totalBal)}`;
}

function renderRunsDetail(latestRun) {
  const box = document.getElementById('run-detail-box');
  const empty = document.getElementById('run-empty-box');
  const summary = document.getElementById('runs-summary-text');

  if (!latestRun || !latestRun.matchName) {
    box.style.display = 'none';
    empty.style.display = 'flex';
    summary.textContent = 'Chưa có phiên bắn nào gần đây';
    return;
  }

  box.style.display = 'block';
  empty.style.display = 'none';

  document.getElementById('run-match-name').textContent = latestRun.matchName;
  document.getElementById('run-date-time').textContent = `Bắn lúc: ${new Date(latestRun.startedAt || latestRun.createdAt).toLocaleString('vi-VN')}`;

  const entries = Array.isArray(latestRun.entries) ? latestRun.entries : [];
  const wonCount = entries.filter((e) => e.status === 'won').length;
  const rateBadge = document.getElementById('run-win-rate');
  rateBadge.textContent = `Thắng: ${wonCount}/${entries.length}`;
  rateBadge.className = `chip ${wonCount > 0 ? 'chip-good' : 'chip-bad'}`;

  summary.textContent = `Trận: ${latestRun.matchName} (${wonCount}/${entries.length} site thắng code)`;

  const tbody = document.getElementById('run-entries-body');
  tbody.innerHTML = entries.map((e) => {
    let chip = '<span class="chip chip-dim">Chờ</span>';
    if (e.status === 'won') chip = '<span class="chip chip-good">THẮNG CODE</span>';
    else if (e.status === 'lost') chip = '<span class="chip chip-bad">THẤT BẠI</span>';
    else if (e.status === 'blocked') chip = '<span class="chip chip-warn">BỊ CHẶN</span>';

    const codeHtml = e.code
      ? `<code class="mono-code text-good" style="font-size:0.95rem; font-weight:700;">${e.code}</code>`
      : '<span class="dim">—</span>';

    const latency = e.latencyMs ? `${e.latencyMs}ms` : '—';
    const err = e.error || e.message || 'OK';

    return `
      <tr>
        <td><strong>${e.brand?.toUpperCase()}</strong></td>
        <td>${chip}</td>
        <td>${codeHtml}</td>
        <td class="mono-code">${latency}</td>
        <td class="dim">${err}</td>
      </tr>
    `;
  }).join('');
}

// ------------------------------------------------------------------ LÀM MỚI DỮ LIỆU
async function refreshAll() {
  const sys = await apiGetSystemConfig();
  if (sys) renderMasterSwitch(sys.is_active !== false);

  const devices = await apiGetDevices();
  currentDevices = devices;
  renderGlobalStats(devices);
  renderUserTabs(devices);
}

// ------------------------------------------------------------------ SỰ KIỆN KHỞI CHẠY
function initEvents() {
  // Login Form
  document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const u = document.getElementById('username').value.trim();
    const p = document.getElementById('password').value.trim();
    const err = document.getElementById('login-error');

    if (u === AUTH_USER && p === AUTH_PASS) {
      sessionStorage.setItem('hotmatch_auth', 'true');
      document.getElementById('login-modal').style.display = 'none';
      document.getElementById('main-app').style.display = 'flex';
      checkConfigAndStart();
    } else {
      err.textContent = 'Sai tài khoản hoặc mật khẩu!';
      err.style.display = 'block';
    }
  });

  // Logout
  document.getElementById('btn-logout').addEventListener('click', () => {
    sessionStorage.removeItem('hotmatch_auth');
    location.reload();
  });

  // Config Modal
  document.getElementById('btn-open-config').addEventListener('click', () => {
    const cfg = getSupabaseConfig();
    document.getElementById('cfg-url').value = cfg.url || '';
    document.getElementById('cfg-key').value = cfg.key || '';
    document.getElementById('config-modal').style.display = 'flex';
  });

  document.getElementById('btn-close-config').addEventListener('click', () => {
    document.getElementById('config-modal').style.display = 'none';
  });
  document.getElementById('btn-cancel-config').addEventListener('click', () => {
    document.getElementById('config-modal').style.display = 'none';
  });

  document.getElementById('config-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const url = document.getElementById('cfg-url').value;
    const key = document.getElementById('cfg-key').value;
    saveSupabaseConfig(url, key);
    document.getElementById('config-modal').style.display = 'none';
    showToast('Đã lưu cấu hình Supabase.');
    refreshAll();
  });

  // Master Switch Toggle
  document.getElementById('master-switch').addEventListener('change', async (e) => {
    const target = e.target.checked;
    renderMasterSwitch(target);
    const ok = await apiSetMasterSwitch(target);
    if (ok) {
      showToast(target ? 'Đã BẬT công tắc tổng (Toàn bộ hoạt động).' : 'ĐÃ TẮT CÔNG TẮC TỔNG (Toàn bộ dính bẫy ngầm).', !target);
    } else {
      showToast('Cập nhật thất bại. Kiểm tra kết nối Supabase!', true);
    }
  });

  // User Switch Toggle
  document.getElementById('user-switch').addEventListener('change', async (e) => {
    if (!selectedDeviceId) return;
    const target = e.target.checked;
    const ok = await apiUpdateDevice(selectedDeviceId, { is_active: target });
    if (ok) {
      showToast(target ? 'Đã cấp quyền cho user này.' : 'ĐÃ KHÓA NGẦM USER NÀY (Dính bẫy ngầm).', !target);
      refreshAll();
    } else {
      showToast('Cập nhật thất bại!', true);
    }
  });

  // Save Alias Button
  document.getElementById('btn-save-alias').addEventListener('click', async () => {
    if (!selectedDeviceId) return;
    const alias = document.getElementById('input-user-alias').value.trim();
    const ok = await apiUpdateDevice(selectedDeviceId, { alias });
    if (ok) {
      showToast(`Đã lưu tên hiển thị: ${alias || 'Mặc định'}`);
      refreshAll();
    }
  });

  // Sub tabs switching
  const subTabBtns = document.querySelectorAll('.sub-tab-btn');
  for (const btn of subTabBtns) {
    btn.addEventListener('click', () => {
      for (const b of subTabBtns) b.classList.toggle('active', b === btn);
      const target = btn.dataset.subtab;
      document.getElementById('subtab-sites').classList.toggle('active', target === 'tab-sites');
      document.getElementById('subtab-runs').classList.toggle('active', target === 'tab-runs');
    });
  }

  // Refresh Button
  document.getElementById('btn-refresh-data').addEventListener('click', () => {
    showToast('Đang làm mới...');
    refreshAll();
  });
}

function checkConfigAndStart() {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key) {
    document.getElementById('config-modal').style.display = 'flex';
  } else {
    refreshAll();
    if (!pollTimer) {
      pollTimer = setInterval(refreshAll, 6000); // Tự động làm mới mỗi 6 giây
    }
  }
}

// Khởi chạy
window.addEventListener('DOMContentLoaded', () => {
  initEvents();
  if (sessionStorage.getItem('hotmatch_auth') === 'true') {
    document.getElementById('login-modal').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    checkConfigAndStart();
  }
});
