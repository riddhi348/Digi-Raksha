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

const PROFILE_STORAGE_PREFIX = 'digirakshaProfile:';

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
        localStorage.removeItem(getProfileStorageKey(username));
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
    return `VLT-${suffix}-AR`;
}

function formatAdminCreatedAt(value) {
    const date = value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) {
        return 'Not available';
    }
    return date.toLocaleString(undefined, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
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

function getProfileStorageKey(username) {
    return `${PROFILE_STORAGE_PREFIX}${username}`;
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
            alert("Registration successful! Please login.");
            window.location.href = 'signin.html';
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
function initUserProfilePage() {
    const username = requireUserSession();
    if (!username) return;

    const storedProfileRaw = localStorage.getItem(getProfileStorageKey(username));
    let profile = {
        fullName: username.split('@')[0],
        email: username,
        phone: '',
        dob: '',
        address: ''
    };

    if (storedProfileRaw) {
        try {
            profile = { ...profile, ...JSON.parse(storedProfileRaw) };
        } catch (error) {
            console.warn('Invalid stored profile data', error);
        }
    }

    const fields = {
        fullName: document.getElementById('profile-full-name'),
        email: document.getElementById('profile-email'),
        phone: document.getElementById('profile-phone'),
        dob: document.getElementById('profile-dob'),
        address: document.getElementById('profile-address')
    };

    Object.entries(fields).forEach(([key, element]) => {
        if (element) element.value = profile[key] || '';
    });

    const title = document.getElementById('profile-display-name');
    if (title) {
        title.innerText = profile.fullName || username.split('@')[0];
    }
    const avatar = document.getElementById('profile-avatar-initial');
    if (avatar) avatar.innerText = getUserInitial(profile.fullName || username);
    const updated = document.getElementById('profile-last-updated');
    if (updated) {
        updated.innerText = profile.updatedAt
            ? `Last updated: ${new Date(profile.updatedAt).toLocaleString()}`
            : 'Not saved yet';
    }
}

function saveUserProfile(event) {
    if (event) event.preventDefault();
    const username = requireUserSession();
    if (!username) return;

    const profile = {
        fullName: document.getElementById('profile-full-name')?.value?.trim() || username.split('@')[0],
        email: document.getElementById('profile-email')?.value?.trim() || username,
        phone: document.getElementById('profile-phone')?.value?.trim() || '',
        dob: document.getElementById('profile-dob')?.value || '',
        address: document.getElementById('profile-address')?.value?.trim() || '',
        updatedAt: Date.now()
    };

    localStorage.setItem(getProfileStorageKey(username), JSON.stringify(profile));
    const title = document.getElementById('profile-display-name');
    if (title) title.innerText = profile.fullName;
    initUserProfilePage();
    alert('Profile saved on this device.');
}

// Dashboard Init
async function initAdminDashboard() {
    const authenticated = await ensureAdminSession();
    if (!authenticated) return;

    bindAdminDashboardActions();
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
    const navItems = document.querySelectorAll('[data-admin-nav]');
    navItems.forEach((item) => {
        if (item.dataset.bound) return;
        item.dataset.bound = 'true';
        item.addEventListener('click', (event) => {
            event.preventDefault();
            scrollAdminSection(item.dataset.adminNav);
        });
    });

    const main = document.getElementById('admin-main-content');
    if (main && !main.dataset.navBound) {
        main.dataset.navBound = 'true';
        main.addEventListener('scroll', updateAdminActiveNavFromScroll, { passive: true });
    }

    updateAdminActiveNavFromScroll();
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

function scrollAdminSection(sectionId) {
    const main = document.getElementById('admin-main-content');
    const section = document.getElementById(sectionId);
    if (!main || !section) return;

    const targetTop = Math.max(0, section.offsetTop - 24);
    main.scrollTo({
        top: targetTop,
        behavior: 'smooth'
    });
    setActiveAdminNav(sectionId);
}

function updateAdminActiveNavFromScroll() {
    const main = document.getElementById('admin-main-content');
    if (!main) return;

    const sections = ['overview', 'storage-metrics', 'user-management', 'security-logs']
        .map((id) => document.getElementById(id))
        .filter(Boolean);

    const currentPosition = main.scrollTop + 80;
    let activeSection = sections[0]?.id || 'overview';

    sections.forEach((section) => {
        if (section.offsetTop <= currentPosition) {
            activeSection = section.id;
        }
    });

    setActiveAdminNav(activeSection);
}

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
                            <span class="material-symbols-outlined text-sm text-secondary" data-icon="vpn_key">vpn_key</span>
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
                    <span class="text-sm text-outline">${escapeHtml(entry.timestamp)}</span>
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
            `"${String(entry.timestamp).replace(/"/g, '""')}"`,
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