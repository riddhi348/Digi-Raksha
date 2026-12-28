// app.js - Central logic for DigiRaksha navigation and state management

/* ══════════════════════════════════════════════
   THEME SYSTEM
══════════════════════════════════════════════ */
const THEMES = [
  { id: 'green',   name: 'Emerald',  accent: '#3DDC97', primary: '#0F3D2E' },
  { id: 'navy',    name: 'Navy',     accent: '#60A5FA', primary: '#1E3A8A' },
  { id: 'purple',  name: 'Purple',   accent: '#A78BFA', primary: '#4C1D95' },
  { id: 'amber',   name: 'Amber',    accent: '#F59E0B', primary: '#1E293B' },
  { id: 'crimson', name: 'Crimson',  accent: '#F87171', primary: '#7F1D1D' },
  { id: 'cyan',    name: 'Cyan',     accent: '#22D3EE', primary: '#134E4A' },
  { id: 'indigo',  name: 'Indigo',   accent: '#14B8A6', primary: '#1E1B4B' },
];

function applyTheme(themeId) {
  themeId = 'green'; // locked to emerald
  document.documentElement.setAttribute('data-theme', themeId);
  localStorage.setItem('digiTheme', themeId);
  // update switcher active state if it exists
  document.querySelectorAll('[data-theme-btn]').forEach(btn => {
    btn.classList.toggle('ring-2', btn.dataset.themeBtn === themeId);
    btn.classList.toggle('ring-offset-2', btn.dataset.themeBtn === themeId);
    btn.classList.toggle('ring-white', btn.dataset.themeBtn === themeId);
    btn.classList.toggle('scale-110', btn.dataset.themeBtn === themeId);
  });
}

function injectThemeSwitcher() {
  if (document.getElementById('theme-switcher-widget')) return;

  const widget = document.createElement('div');
  widget.id = 'theme-switcher-widget';
  widget.style.cssText = `
    position: fixed; bottom: 24px; left: 24px; z-index: 9999;
    display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
  `;

  // Toggle button
  const toggle = document.createElement('button');
  toggle.id = 'theme-switcher-toggle';
  toggle.title = 'Switch Theme';
  toggle.style.cssText = `
    width: 44px; height: 44px; border-radius: 12px;
    background: var(--primary); color: white;
    border: none; cursor: pointer; display: flex;
    align-items: center; justify-content: center;
    box-shadow: 0 4px 20px rgba(0,0,0,0.2);
    transition: all 0.2s; font-size: 20px;
  `;
  toggle.innerHTML = '<span style="font-family:Material Symbols Rounded;font-size:20px;font-variation-settings:\"FILL\" 1,\"wght\" 400,\"GRAD\" 0,\"opsz\" 24">palette</span>';

  // Panel
  const panel = document.createElement('div');
  panel.id = 'theme-switcher-panel';
  panel.style.cssText = `
    background: white; border-radius: 16px;
    padding: 12px; display: none; flex-direction: column; gap: 8px;
    box-shadow: 0 8px 40px rgba(0,0,0,0.15);
    border: 1px solid rgba(0,0,0,0.06);
    min-width: 160px;
  `;

  // Dark mode row
  const darkRow = document.createElement('div');
  darkRow.style.cssText = 'display:flex; align-items:center; justify-content:space-between; padding:6px 4px; border-bottom:1px solid rgba(0,0,0,0.06); margin-bottom:4px;';
  darkRow.innerHTML = `
    <span style="font-size:12px;font-weight:700;color:#666;text-transform:uppercase;letter-spacing:0.05em">Dark Mode</span>
    <button id="theme-dark-toggle" onclick="toggleDarkMode()" style="
      width:36px; height:20px; border-radius:10px; border:none; cursor:pointer;
      background: var(--accent); position:relative; transition:all 0.2s;
    ">
      <span style="
        position:absolute; top:2px; width:16px; height:16px; border-radius:50%;
        background:white; transition:all 0.2s;
        left: ${document.documentElement.classList.contains('dark') ? '18px' : '2px'};
      "></span>
    </button>
  `;
  panel.appendChild(darkRow);

  // Theme label
  const label = document.createElement('div');
  label.style.cssText = 'font-size:11px;font-weight:700;color:#999;text-transform:uppercase;letter-spacing:0.06em;padding:0 4px;';
  label.textContent = 'Color Theme';
  panel.appendChild(label);

  // Theme buttons grid
  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid; grid-template-columns:repeat(4,1fr); gap:6px;';

  const currentTheme = localStorage.getItem('digiTheme') || 'green';
  THEMES.forEach(theme => {
    const btn = document.createElement('button');
    btn.dataset.themeBtn = theme.id;
    btn.title = theme.name;
    btn.style.cssText = `
      width: 28px; height: 28px; border-radius: 8px; border: 2px solid transparent;
      cursor: pointer; transition: all 0.2s; position: relative;
      background: linear-gradient(135deg, ${theme.primary}, ${theme.accent});
      ${theme.id === currentTheme ? 'border-color: #fff; box-shadow: 0 0 0 2px ' + theme.accent + '; transform: scale(1.15);' : ''}
    `;
    btn.onclick = () => {
      applyTheme(theme.id);
      // update toggle indicators
      grid.querySelectorAll('button').forEach(b => {
        b.style.borderColor = 'transparent';
        b.style.boxShadow = 'none';
        b.style.transform = 'scale(1)';
      });
      btn.style.borderColor = '#fff';
      btn.style.boxShadow = `0 0 0 2px ${theme.accent}`;
      btn.style.transform = 'scale(1.15)';
    };
    grid.appendChild(btn);
  });
  panel.appendChild(grid);

  // Theme names row
  const namesRow = document.createElement('div');
  namesRow.style.cssText = 'display:flex; flex-wrap:wrap; gap:4px; padding:4px 0 0;';
  THEMES.forEach(theme => {
    const chip = document.createElement('button');
    chip.textContent = theme.name;
    chip.style.cssText = `
      font-size:10px; font-weight:700; padding:3px 8px; border-radius:6px;
      border:none; cursor:pointer; transition:all 0.2s;
      background: linear-gradient(135deg, ${theme.primary}22, ${theme.accent}22);
      color: ${theme.primary};
    `;
    chip.onclick = () => applyTheme(theme.id);
    namesRow.appendChild(chip);
  });
  panel.appendChild(namesRow);

  toggle.onclick = () => {
    const isOpen = panel.style.display === 'flex';
    panel.style.display = isOpen ? 'none' : 'flex';
  };

  widget.appendChild(panel);
  widget.appendChild(toggle);
  document.body.appendChild(widget);
}

document.addEventListener('DOMContentLoaded', () => {
    // Initialize dark mode from localStorage
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
    // Initialize theme — locked to Emerald Green
    document.documentElement.setAttribute('data-theme', 'green');
    localStorage.setItem('digiTheme', 'green');
    // No theme switcher injected
});

function toggleDarkMode() {
    document.documentElement.classList.toggle('dark');
    const isDark = document.documentElement.classList.contains('dark');
    localStorage.setItem('darkMode', isDark);
    // update the dark toggle thumb position in the switcher
    const thumb = document.querySelector('#theme-dark-toggle span');
    if (thumb) thumb.style.left = isDark ? '18px' : '2px';
    const toggleBtn = document.getElementById('theme-dark-toggle');
    if (toggleBtn) toggleBtn.style.background = isDark ? 'var(--accent)' : '#ccc';
}

// Navigation functions
function navigateTo(page) {
    window.location.href = page;
}

const isLocalPreview =
    ["127.0.0.1", "localhost"].includes(window.location.hostname) &&
    window.location.port !== "8000";

const API_BASE =
    window.location.protocol === 'file:' || isLocalPreview
        ? "http://127.0.0.1:8000"
        : window.location.origin;

const CURRENT_USER_KEY = 'currentUser';
const USER_ROLE_KEY = 'userRole';
const ADMIN_TOKEN_KEY = 'adminSessionToken';
const USER_TOKEN_KEY = 'userSessionToken';
const ADMIN_PAGE_SIZE = 5;

let adminUsers = [];
let adminFilteredUsers = [];
let adminCurrentPage = 1;
let adminDirectoryFilterMode = 'all';
let adminLogs = [];



// ---------------------------------------------------------------- recovery code popup
function showRecoveryCodeModal(code, onDone, title) {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;';
    overlay.innerHTML = `
      <div style="background:var(--card-light,#fff);color:#0b2a1f;max-width:440px;width:100%;border-radius:20px;padding:28px;font-family:'Plus Jakarta Sans',sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.35)">
        <h3 style="font-size:20px;font-weight:900;margin:0 0 6px">${escapeHtml(title || 'Your recovery code')}</h3>
        <p style="font-size:14px;margin:0 0 16px;color:#4b6358">Save this code now. If you forget your password, it is the <b>only way</b> to get back in. It is shown only once.</p>
        <div style="position:relative">
          <div id="rc-code" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:22px;font-weight:800;letter-spacing:1px;text-align:center;padding:16px 52px 16px 16px;border-radius:14px;background:#eaf7f0;border:2px dashed #2f9e6e;user-select:none"></div>
          <button id="rc-eye" type="button" aria-label="Show recovery code" title="Show / hide"
                  style="position:absolute;right:10px;top:50%;transform:translateY(-50%);width:36px;height:36px;border:none;background:transparent;cursor:pointer;color:#0b3d2b;display:flex;align-items:center;justify-content:center"></button>
        </div>
        <div style="display:flex;gap:10px;margin-top:14px">
          <button id="rc-copy" type="button" style="flex:1;padding:11px;border-radius:12px;border:1px solid #2f9e6e;background:transparent;font-weight:700;cursor:pointer;color:#0b2a1f">Copy</button>
          <button id="rc-save" type="button" style="flex:1;padding:11px;border-radius:12px;border:1px solid #2f9e6e;background:transparent;font-weight:700;cursor:pointer;color:#0b2a1f">Download .txt</button>
        </div>
        <label style="display:flex;gap:8px;align-items:center;margin:16px 0 12px;font-size:13px;cursor:pointer"><input id="rc-ok" type="checkbox"> I have saved my recovery code somewhere safe</label>
        <button id="rc-done" type="button" disabled style="width:100%;padding:13px;border-radius:12px;border:none;background:#0b3d2b;color:#fff;font-weight:800;cursor:pointer;opacity:.5">Continue</button>
      </div>`;
    document.body.appendChild(overlay);
    const $ = (id) => overlay.querySelector('#' + id);
    const EYE_ON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    const EYE_OFF = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
    const masked = code.replace(/[A-Za-z0-9]/g, '\u2022');
    let visible = false;
    const paint = () => {
        $('rc-code').textContent = visible ? code : masked;
        $('rc-code').style.userSelect = visible ? 'all' : 'none';
        $('rc-eye').innerHTML = visible ? EYE_OFF : EYE_ON;
        $('rc-eye').setAttribute('aria-label', visible ? 'Hide recovery code' : 'Show recovery code');
    };
    $('rc-eye').onclick = () => { visible = !visible; paint(); };
    paint();
    $('rc-copy').onclick = async () => {
        try { await navigator.clipboard.writeText(code); $('rc-copy').textContent = 'Copied!'; }
        catch (e) { $('rc-copy').textContent = 'Select and copy it manually'; }
    };
    $('rc-save').onclick = () => {
        const blob = new Blob([`DigiRaksha recovery code\n${code}\n\nKeep this file private.`], { type: 'text/plain' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'digiraksha-recovery-code.txt';
        document.body.appendChild(a); a.click(); a.remove();
    };
    $('rc-ok').onchange = () => { $('rc-done').disabled = !$('rc-ok').checked; $('rc-done').style.opacity = $('rc-ok').checked ? '1' : '.5'; };
    $('rc-done').onclick = () => { overlay.remove(); if (onDone) onDone(); };
}

async function handleForgotPassword(event) {
    event.preventDefault();
    const form = event.target;
    const btn = form.querySelector('button[type="submit"]');
    const email = form.querySelector('#email').value.trim();
    const recovery = form.querySelector('#recovery').value.trim();
    const pw = form.querySelector('#password').value;
    if (pw !== form.querySelector('#password2').value) { alert('The two passwords do not match.'); return; }
    const original = btn.innerHTML;
    btn.innerHTML = 'Resetting...'; btn.disabled = true;
    try {
        const response = await fetch(`${API_BASE}/api/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: email, recovery_code: recovery, new_password: pw })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const detail = Array.isArray(data.detail) ? data.detail.map(d => d.msg).join(', ') : data.detail;
            alert(detail || 'Could not reset the password.');
            btn.innerHTML = original; btn.disabled = false;
            return;
        }
        alert('Password changed. Please sign in with your new password.\nYour recovery code stays the same.');
        window.location.href = 'signin.html';
    } catch (error) {
        alert("Could not connect to the server.");
        btn.innerHTML = original; btn.disabled = false;
    }
}

// ---------------------------------------------------------------- user session
function clearSession() {
    localStorage.removeItem(CURRENT_USER_KEY);
    localStorage.removeItem(USER_ROLE_KEY);
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(USER_TOKEN_KEY);
}

function storeSession(data) {
    localStorage.setItem(CURRENT_USER_KEY, data.username);
    localStorage.setItem(USER_ROLE_KEY, data.role);
    if (data.role === 'admin') {
        localStorage.setItem(ADMIN_TOKEN_KEY, data.token || '');
        localStorage.removeItem(USER_TOKEN_KEY);
    } else {
        localStorage.setItem(USER_TOKEN_KEY, data.token || '');
        localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
}

function requireUserSession() {
    const username = localStorage.getItem(CURRENT_USER_KEY);
    if (!username || !localStorage.getItem(USER_TOKEN_KEY)) {
        window.location.href = 'signin.html';
        return null;
    }
    return username;
}

async function handleLogout() {
    const token = localStorage.getItem(USER_TOKEN_KEY);
    try {
        if (token) {
            await fetch(`${API_BASE}/api/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
        }
    } catch (e) { /* signing out locally anyway */ }
    clearSession();
    window.location.href = 'logout.html';
}

async function deleteCurrentAccount(event) {
    if (event) event.preventDefault();
    const username = requireUserSession();
    if (!username) return;
    const password = window.prompt('This permanently deletes your account and ALL vault data.\nEnter your password to confirm:');
    if (!password) return;
    try {
        const response = await fetch(`${API_BASE}/api/account/delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(USER_TOKEN_KEY)}` },
            body: JSON.stringify({ password })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            alert(data.detail || 'Could not delete the account.');
            return;
        }
        clearSession();
        alert('Account deleted successfully.');
        window.location.href = 'signup.html';
    } catch (error) {
        alert('Could not connect to the backend to delete the account.');
    }
}

function getAdminAuthHeaders() {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    return token ? { Authorization: `Bearer ${token}` } : {};
}

function redirectToAdminLogin() {
    window.location.href = 'admin-signin.html';
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getUserInitial(username) {
    return (username || 'U').trim().charAt(0).toUpperCase() || 'U';
}

function buildAdminSecurityKey(user) {
    const suffix = String(user.id).padStart(3, '0');
    return `USR-${suffix}`;
}

// All dates are stored in UTC and always shown in Indian Standard Time (IST).
function formatIST(value, withSeconds = false) {
    let date = null;
    if (typeof value === 'number') {
        date = new Date(value * 1000);                     // epoch seconds
    } else if (value) {
        const text = String(value).trim();
        // legacy values like "2026-12-28 07:35:00" are UTC without a marker
        date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : text.replace(' ', 'T') + 'Z');
    }
    if (!date || Number.isNaN(date.getTime())) {
        return 'Not available';
    }
    const options = {
        timeZone: 'Asia/Kolkata',
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true
    };
    if (withSeconds) options.second = '2-digit';
    return `${date.toLocaleString('en-IN', options)} IST`;
}

function formatAdminCreatedAt(value) {
    return formatIST(value);
}

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

function formatBytes(bytes) {
    if (!bytes) return '0 KB';
    const units = ['B', 'KB', 'MB', 'GB'];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const value = bytes / Math.pow(1024, index);
    return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

async function handleUserLogin(event) {
    event.preventDefault();
    const btn = event.target.querySelector('button[type="submit"]') || event.target;
    const originalText = btn.innerHTML;
    btn.innerHTML = 'Authenticating...';
    btn.disabled = true;
    
    const email = event.target.querySelector('#email').value;
    const password = event.target.querySelector('#password').value;

    try {
        const response = await fetch(`${API_BASE}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: email, password: password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            storeSession(data);
            if (data.role === 'admin') {
                window.location.href = 'admin dashboard.html';
            } else {
                window.location.href = 'user dashboard.html';
            }
        } else {
            alert(data.detail || "Login failed");
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    } catch (error) {
        alert("Could not connect to backend. Make sure it's running.");
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

async function handleAdminLogin(event) {
    event.preventDefault();
    const btn = event.target.querySelector('button[type="submit"]') || event.target;
    const originalText = btn.innerHTML;
    btn.innerHTML = 'Authenticating...';
    btn.disabled = true;

    const email = event.target.querySelector('#email').value;
    const password = event.target.querySelector('#password').value;

    try {
        const response = await fetch(`${API_BASE}/api/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: email, password: password })
        });

        const data = await response.json();

        if (response.ok) {
            storeSession(data);
            window.location.href = 'admin dashboard.html';
        } else {
            alert(data.detail || "Admin login failed");
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    } catch (error) {
        alert("Could not connect to backend. Make sure it's running.");
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

async function handleAdminLogout() {
    try {
        const headers = getAdminAuthHeaders();
        if (headers.Authorization) {
            await fetch(`${API_BASE}/api/admin/logout`, {
                method: 'POST',
                headers
            });
        }
    } catch (error) {
        console.warn("Admin logout request failed", error);
    } finally {
        clearSession();
        setTimeout(() => {
            window.location.href = 'admin logout.html';
        }, 300);
    }
}

async function handleUserSignup(event) {
    event.preventDefault();
    const btn = event.target.querySelector('button[type="submit"]') || event.target;
    const originalText = btn.innerHTML;
    btn.innerHTML = 'Creating Account...';
    btn.disabled = true;

    const email = event.target.querySelector('#email').value;
    const password = event.target.querySelector('#password').value;

    try {
        const response = await fetch(`${API_BASE}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: email, password: password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showRecoveryCodeModal(data.recovery_code, () => { window.location.href = 'signin.html'; },
                'Account created!');
        } else {
            alert(data.detail || "Registration failed");
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    } catch (error) {
        alert("Could not connect to backend. Make sure it's running.");
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

// Mock actions for UI simulation
// Data submission handlers calling Backend
// Dashboard Init
// Fills the admin avatar(s) and name everywhere they appear (dashboard header, sidebar, profile page).
async function loadAdminIdentity() {
    try {
        const response = await fetch(`${API_BASE}/api/admin/profile`, { headers: getAdminAuthHeaders() });
        if (!response.ok) return null;
        const profile = await response.json();
        const label = profile.full_name || profile.username;
        document.querySelectorAll('[data-admin-avatar]').forEach((el) => {
            if (profile.avatar) {
                el.innerHTML = `<img src="${profile.avatar}" alt="" style="width:100%;height:100%;object-fit:cover">`;
            } else {
                el.textContent = (label || 'A').trim().charAt(0).toUpperCase();
            }
        });
        document.querySelectorAll('[data-admin-name]').forEach((el) => { el.textContent = label; });
        return profile;
    } catch (error) {
        return null;
    }
}

async function initAdminDashboard() {
    const authenticated = await ensureAdminSession();
    if (!authenticated) return;

    bindAdminDashboardActions();
    loadAdminIdentity();
    await refreshAdminDashboardData();
}

async function ensureAdminSession() {
    const role = localStorage.getItem(USER_ROLE_KEY);
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);

    if (role !== 'admin' || !token) {
        clearSession();
        redirectToAdminLogin();
        return false;
    }

    try {
        const response = await fetch(`${API_BASE}/api/admin/session`, {
            headers: getAdminAuthHeaders()
        });

        if (!response.ok) {
            clearSession();
            redirectToAdminLogin();
            return false;
        }

        return true;
    } catch (error) {
        alert("Could not verify the admin session. Make sure the backend is running.");
        clearSession();
        redirectToAdminLogin();
        return false;
    }
}

function bindAdminDashboardActions() {
    const bindings = [
        ['admin-support-btn', openAdminSupport],
        ['admin-docs-btn', openAdminDocs],
        ['admin-provision-user-btn', () => navigateTo('signup.html')],
        ['admin-refresh-btn', refreshAdminDashboardData],
        ['admin-filter-btn', cycleAdminDirectoryFilter],
        ['admin-export-btn', exportAdminUsers],
        ['admin-export-logs-btn', exportAdminLogs],
        ['admin-prev-page', () => changeAdminPage(-1)],
        ['admin-next-page', () => changeAdminPage(1)],
        ['admin-page-current', () => goToAdminPage(adminCurrentPage)],
        ['admin-page-next', () => goToAdminPage(adminCurrentPage + 1)],
        ['admin-privacy-link', openAdminDocs],
        ['admin-security-link', openAdminDocs]
    ];

    bindings.forEach(([id, handler]) => {
        const element = document.getElementById(id);
        if (element && !element.dataset.bound) {
            element.dataset.bound = 'true';
            element.addEventListener('click', handler);
        }
    });

    const searchInput = document.getElementById('admin-user-search');
    if (searchInput && !searchInput.dataset.bound) {
        searchInput.dataset.bound = 'true';
        searchInput.addEventListener('input', () => applyAdminDirectoryFilters(true));
    }

    bindAdminNavigation();
}

function bindAdminNavigation() {
    document.querySelectorAll('[data-admin-nav]').forEach((item) => {
        if (item.dataset.bound) return;
        item.dataset.bound = 'true';
        item.addEventListener('click', (event) => {
            event.preventDefault();
            showAdminSection(item.dataset.adminNav);
        });
    });
    if (!window.__adminHashBound) {
        window.__adminHashBound = true;
        window.addEventListener('hashchange', () => showAdminSection(location.hash.slice(1), false));
    }
    showAdminSection(location.hash.slice(1) || 'overview', false);
}

function getAdminNavClasses(active) {
    return active
        ? 'flex items-center gap-3 px-4 py-3 bg-emerald-900 text-white dark:bg-emerald-500 dark:text-slate-950 rounded-sm font-medium font-public-sans text-sm tracking-wide duration-200 ease-in-out'
        : 'flex items-center gap-3 px-4 py-3 text-slate-600 dark:text-slate-400 hover:text-emerald-900 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 font-public-sans text-sm tracking-wide duration-200 ease-in-out';
}

function setActiveAdminNav(sectionId) {
    document.querySelectorAll('[data-admin-nav]').forEach((item) => {
        item.className = getAdminNavClasses(item.dataset.adminNav === sectionId);
    });
}

const ADMIN_VIEWS = {
    'overview': {
        title: 'Overview',
        subtitle: 'A summary of users, storage and recent security activity.',
        show: ['storage-metrics', 'user-management', 'security-logs'], search: true
    },
    'user-management': {
        title: 'User Management',
        subtitle: 'View registered accounts and remove users who should no longer have access.',
        show: ['user-management'], search: true
    },
    'storage-metrics': {
        title: 'Storage Metrics',
        subtitle: 'How many items are stored across the vault.',
        show: ['storage-metrics'], search: false
    },
    'security-logs': {
        title: 'Security Logs',
        subtitle: 'Audit trail of admin sign-ins and account actions.',
        show: ['security-logs'], search: false
    }
};

function showAdminSection(viewId, updateHash = true) {
    const view = ADMIN_VIEWS[viewId] || ADMIN_VIEWS['overview'];
    const id = ADMIN_VIEWS[viewId] ? viewId : 'overview';
    ['storage-metrics', 'user-management', 'security-logs'].forEach((sectionId) => {
        const el = document.getElementById(sectionId);
        if (el) el.style.display = view.show.includes(sectionId) ? '' : 'none';
    });
    const title = document.getElementById('admin-view-title');
    const subtitle = document.getElementById('admin-view-subtitle');
    const searchWrap = document.getElementById('admin-search-wrap');
    if (title) title.textContent = view.title;
    if (subtitle) subtitle.textContent = view.subtitle;
    if (searchWrap) searchWrap.style.display = view.search ? '' : 'none';
    setActiveAdminNav(id);
    if (updateHash && window.history && history.replaceState) history.replaceState(null, '', '#' + id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
function scrollAdminSection(sectionId) {
    showAdminSection(sectionId);
}
function updateAdminActiveNavFromScroll() { /* tabs replaced scroll-spy */ }

function openAdminSupport() {
    window.location.href = 'mailto:support@digiraksha.local?subject=DigiRaksha%20Admin%20Support';
}

function openAdminDocs(event) {
    if (event) event.preventDefault();
    navigateTo('README.md');
}

async function refreshAdminDashboardData() {
    await Promise.all([
        loadAdminStats(),
        loadAdminUsers(),
        loadAdminLogs()
    ]);
}

async function loadAdminStats() {
    try {
        const response = await fetch(`${API_BASE}/api/admin/stats`, {
            headers: getAdminAuthHeaders()
        });
        if (response.ok) {
            const data = await response.json();
            const statUsers = document.getElementById('stat-users');
            const statDocuments = document.getElementById('stat-documents');
            const statCredentials = document.getElementById('stat-credentials');
            const statMedical = document.getElementById('stat-medical');
            const statNotes = document.getElementById('stat-notes');
            const storageUtilization = document.getElementById('storage-utilization');
            const storageBar = document.getElementById('storage-bar');
            if (statUsers) statUsers.innerText = data.total_users;
            if (statDocuments) statDocuments.innerText = data.total_documents;
            if (statCredentials) statCredentials.innerText = data.total_credentials;
            if (statMedical) statMedical.innerText = data.total_medical;
            if (statNotes) statNotes.innerText = data.total_notes;
            if (storageUtilization) storageUtilization.innerText = `${data.storage_utilization}%`;
            if (storageBar) storageBar.style.width = `${data.storage_utilization}%`;
        } else if (response.status === 401) {
            clearSession();
            redirectToAdminLogin();
        }
    } catch (error) {
        console.error("Failed to fetch admin stats", error);
    }
}

async function loadAdminUsers() {
    try {
        const response = await fetch(`${API_BASE}/api/admin/users`, {
            headers: getAdminAuthHeaders()
        });

        if (response.ok) {
            adminUsers = await response.json();
            applyAdminDirectoryFilters(true);
        } else if (response.status === 401) {
            clearSession();
            redirectToAdminLogin();
        }
    } catch (error) {
        console.error("Failed to fetch admin users", error);
    }
}

async function loadAdminLogs() {
    try {
        const response = await fetch(`${API_BASE}/api/admin/logs`, {
            headers: getAdminAuthHeaders()
        });
        if (response.ok) {
            adminLogs = await response.json();
            renderAdminLogs();
        } else if (response.status === 401) {
            clearSession();
            redirectToAdminLogin();
        }
    } catch (error) {
        console.error("Failed to fetch admin logs", error);
    }
}

function cycleAdminDirectoryFilter() {
    const order = ['all', 'a-m', 'n-z'];
    const currentIndex = order.indexOf(adminDirectoryFilterMode);
    adminDirectoryFilterMode = order[(currentIndex + 1) % order.length];
    applyAdminDirectoryFilters(true);

    const filterLabel = {
        'all': 'All users',
        'a-m': 'A-M usernames',
        'n-z': 'N-Z usernames'
    };
    const button = document.getElementById('admin-filter-btn');
    if (button) {
        button.title = `Filter: ${filterLabel[adminDirectoryFilterMode]}`;
    }
}

function applyAdminDirectoryFilters(resetPage = false) {
    const searchInput = document.getElementById('admin-user-search');
    const term = (searchInput?.value || '').trim().toLowerCase();

    adminFilteredUsers = adminUsers.filter((user) => {
        const username = (user.username || '').toLowerCase();
        const key = buildAdminSecurityKey(user).toLowerCase();
        const idText = String(user.id);

        const matchesSearch =
            !term ||
            username.includes(term) ||
            key.includes(term) ||
            idText.includes(term);

        if (!matchesSearch) return false;
        if (adminDirectoryFilterMode === 'a-m') {
            return username.charAt(0) < 'n';
        }
        if (adminDirectoryFilterMode === 'n-z') {
            return username.charAt(0) >= 'n';
        }
        return true;
    });

    if (resetPage) {
        adminCurrentPage = 1;
    }

    renderAdminUsers();
}

function renderAdminUsers() {
    const tbody = document.getElementById('admin-users-body');
    const summary = document.getElementById('admin-directory-summary');
    if (!tbody) return;

    const totalPages = Math.max(1, Math.ceil(adminFilteredUsers.length / ADMIN_PAGE_SIZE));
    adminCurrentPage = Math.min(adminCurrentPage, totalPages);
    adminCurrentPage = Math.max(1, adminCurrentPage);

    const startIndex = (adminCurrentPage - 1) * ADMIN_PAGE_SIZE;
    const pageUsers = adminFilteredUsers.slice(startIndex, startIndex + ADMIN_PAGE_SIZE);

    if (pageUsers.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="px-6 py-10 text-center text-on-surface-variant">
                    No users match the current search or filter.
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = pageUsers.map((user) => {
            const safeUsername = escapeHtml(user.username);
            const encodedUsername = encodeURIComponent(user.username);
            const userInitial = getUserInitial(user.username);
            const securityKey = buildAdminSecurityKey(user);
            const displayName = escapeHtml((user.username || '').split('@')[0] || user.username);
            return `
                <tr class="hover:bg-secondary/5 transition-colors group">
                    <td class="px-6 py-4">
                        <div class="flex items-center gap-3">
                            <div class="w-2 h-8 bg-secondary scale-y-0 group-hover:scale-y-100 transition-transform origin-top -ml-6 mr-3"></div>
                            <div class="w-8 h-8 rounded-full bg-secondary/15 text-secondary flex items-center justify-center font-semibold text-xs">${escapeHtml(userInitial)}</div>
                            <div>
                                <div class="font-semibold text-primary">${displayName}</div>
                                <div class="text-caption text-outline text-[11px] uppercase tracking-tighter">ID: ${escapeHtml(securityKey)}</div>
                            </div>
                        </div>
                    </td>
                    <td class="px-6 py-4 text-on-surface-variant">${safeUsername}</td>
                    <td class="px-6 py-4">
                        <div class="flex items-center gap-2 font-mono text-sm text-outline">
                            <span class="material-symbols-outlined text-sm text-secondary" data-icon="tag">tag</span>
                            ${escapeHtml(securityKey)}
                        </div>
                    </td>
                    <td class="px-6 py-4 text-on-surface-variant">${escapeHtml(formatAdminCreatedAt(user.created_at))}</td>
                    <td class="px-6 py-4 text-right">
                        <div class="flex items-center justify-end gap-2">
                        <button type="button" onclick="copyAdminUsername(decodeURIComponent(this.dataset.username))" data-username="${encodedUsername}" class="text-outline hover:text-primary transition-colors" title="Copy username">
                            <span class="material-symbols-outlined" data-icon="content_copy">content_copy</span>
                        </button>
                        <button type="button" onclick="deleteAdminUser(decodeURIComponent(this.dataset.username))" data-username="${encodedUsername}" class="text-outline hover:text-red-600 transition-colors" title="Delete user">
                            <span class="material-symbols-outlined" data-icon="delete">delete</span>
                        </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    if (summary) {
        const start = adminFilteredUsers.length ? startIndex + 1 : 0;
        const end = Math.min(startIndex + ADMIN_PAGE_SIZE, adminFilteredUsers.length);
        summary.innerText = `Showing ${start}-${end} of ${adminFilteredUsers.length} users`;
    }

    updateAdminPagination(totalPages);
}

async function copyAdminUsername(username) {
    try {
        await navigator.clipboard.writeText(username);
        alert(`Copied ${username} to the clipboard.`);
    } catch (error) {
        alert(`User: ${username}`);
    }
}

async function deleteAdminUser(username) {
    const confirmed = window.confirm(`Delete ${username} and all associated vault data?`);
    if (!confirmed) return;

    try {
        const response = await fetch(`${API_BASE}/api/admin/users/${encodeURIComponent(username)}`, {
            method: 'DELETE',
            headers: getAdminAuthHeaders()
        });
        const data = await response.json();
        if (!response.ok) {
            alert(data.detail || 'Could not delete the user.');
            return;
        }
        alert(data.message || 'User deleted successfully.');
        await refreshAdminDashboardData();
    } catch (error) {
        alert('Could not connect to the backend to delete the user.');
    }
}

function renderAdminLogs() {
    const logList = document.getElementById('admin-log-list');
    if (!logList) return;

    if (!adminLogs.length) {
        logList.innerHTML = '<div class="px-6 py-5 text-on-surface-variant">No audit events recorded yet.</div>';
        return;
    }

    logList.innerHTML = adminLogs.map((entry) => {
        const badgeClass = entry.status === 'success'
            ? 'bg-emerald-100 text-emerald-900'
            : 'bg-red-100 text-red-900';
        return `
            <div class="px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                    <div class="font-semibold text-primary">${escapeHtml(entry.action.replace(/_/g, ' '))}</div>
                    <div class="text-sm text-on-surface-variant">Actor: ${escapeHtml(entry.actor)} | Target: ${escapeHtml(entry.target)}</div>
                </div>
                <div class="flex items-center gap-3">
                    <span class="text-sm text-outline">${escapeHtml(formatIST(entry.timestamp, true))}</span>
                    <span class="px-2 py-1 text-xs font-bold uppercase rounded ${badgeClass}">${escapeHtml(entry.status)}</span>
                </div>
            </div>
        `;
    }).join('');
}

function updateAdminPagination(totalPages) {
    const prevButton = document.getElementById('admin-prev-page');
    const currentButton = document.getElementById('admin-page-current');
    const nextPageButton = document.getElementById('admin-page-next');
    const nextButton = document.getElementById('admin-next-page');

    if (prevButton) prevButton.disabled = adminCurrentPage <= 1;
    if (nextButton) nextButton.disabled = adminCurrentPage >= totalPages;
    if (currentButton) currentButton.innerText = String(adminCurrentPage);

    if (nextPageButton) {
        if (adminCurrentPage < totalPages) {
            nextPageButton.innerText = String(adminCurrentPage + 1);
            nextPageButton.disabled = false;
            nextPageButton.classList.remove('hidden');
        } else {
            nextPageButton.disabled = true;
            nextPageButton.classList.add('hidden');
        }
    }
}

function changeAdminPage(offset) {
    const totalPages = Math.max(1, Math.ceil(adminFilteredUsers.length / ADMIN_PAGE_SIZE));
    goToAdminPage(Math.min(totalPages, Math.max(1, adminCurrentPage + offset)));
}

function goToAdminPage(page) {
    const totalPages = Math.max(1, Math.ceil(adminFilteredUsers.length / ADMIN_PAGE_SIZE));
    if (page < 1 || page > totalPages) return;
    adminCurrentPage = page;
    renderAdminUsers();
}

function exportAdminUsers() {
    const rows = adminFilteredUsers.map((user) => {
        return [
            user.id,
            `"${String(user.username).replace(/"/g, '""')}"`,
            `"${String(buildAdminSecurityKey(user)).replace(/"/g, '""')}"`,
            `"${String(formatAdminCreatedAt(user.created_at)).replace(/"/g, '""')}"`
        ].join(',');
    });

    const csv = [
        'id,username,security_key,created_at',
        ...rows
    ].join('\n');

    downloadTextFile('admin-users.csv', csv, 'text/csv;charset=utf-8');
}

function exportAdminLogs() {
    const rows = adminLogs.map((entry) => {
        return [
            `"${String(formatIST(entry.timestamp, true)).replace(/"/g, '""')}"`,
            `"${String(entry.action).replace(/"/g, '""')}"`,
            `"${String(entry.actor).replace(/"/g, '""')}"`,
            `"${String(entry.target).replace(/"/g, '""')}"`,
            `"${String(entry.status).replace(/"/g, '""')}"`
        ].join(',');
    });

    const csv = [
        'timestamp,action,actor,target,status',
        ...rows
    ].join('\n');

    downloadTextFile('admin-audit-logs.csv', csv, 'text/csv;charset=utf-8');
}

