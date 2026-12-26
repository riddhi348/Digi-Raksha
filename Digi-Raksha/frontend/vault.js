/* DigiRaksha vault UI: documents, medical reports, credentials, notes, dashboard.
   Depends on app.js (API_BASE, escapeHtml, clearSession, requireUserSession, formatBytes, USER_TOKEN_KEY). */

const CARD = 'bg-white dark:bg-[#111A16] border border-primary/8 dark:border-accent/8 rounded-2xl';
const INPUT = 'input-field w-full';
const LABEL = 'block text-xs font-bold uppercase tracking-widest text-slate-400 mb-1.5';
const ICON_BTN = 'w-8 h-8 rounded-lg flex items-center justify-center hover:bg-accent/10 transition-colors';

function icon(name, extra = '') {
    return `<span class="material-symbols-rounded text-lg ${extra}">${name}</span>`;
}

// ------------------------------------------------------------------ API
async function vaultApi(path, options = {}) {
    const token = localStorage.getItem(USER_TOKEN_KEY);
    const headers = Object.assign({}, options.headers || {});
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.json !== undefined) {
        headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(options.json);
    }
    let response;
    try {
        response = await fetch(`${API_BASE}/api${path}`, { method: options.method || 'GET', headers, body: options.body });
    } catch (e) {
        throw new Error("Could not reach the server. Is the backend running?");
    }
    if (response.status === 401) {
        clearSession();
        window.location.href = 'signin.html';
        throw new Error('Session expired');
    }
    if (options.raw) {
        if (!response.ok) throw new Error('Request failed');
        return response;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const detail = Array.isArray(data.detail) ? data.detail.map(d => d.msg).join(', ') : data.detail;
        throw new Error(detail || 'Something went wrong');
    }
    return data;
}

function relTime(epoch) {
    const diff = Math.max(0, Math.floor(Date.now() / 1000) - epoch);
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
    if (diff < 86400 * 30) return `${Math.floor(diff / 86400)} d ago`;
    return new Date(epoch * 1000).toLocaleDateString();
}

function toast(message, isError = false) {
    let el = document.getElementById('vault-toast');
    if (!el) {
        el = document.createElement('div');
        el.id = 'vault-toast';
        el.className = 'fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl text-sm font-semibold text-white shadow-lg transition-opacity';
        document.body.appendChild(el);
    }
    el.textContent = message;
    el.style.background = isError ? '#dc2626' : '#059669';
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.opacity = '0'; }, 3500);
}

function setBusy(btn, busy, text) {
    if (!btn) return;
    if (busy) { btn.dataset.orig = btn.innerHTML; btn.innerHTML = text; btn.disabled = true; }
    else { btn.innerHTML = btn.dataset.orig || btn.innerHTML; btn.disabled = false; }
}

function emptyState(text) {
    return `<div class="py-10 text-center text-sm text-slate-400">${escapeHtml(text)}</div>`;
}

// ------------------------------------------------------------------ file downloads
async function fetchFileBlob(kind, id, inline) {
    const res = await vaultApi(`/${kind}/${id}/download${inline ? '?inline=1' : ''}`, { raw: true });
    return res.blob();
}

async function downloadVaultFile(kind, id, name) {
    try {
        const blob = await fetchFileBlob(kind, id, false);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { toast(e.message, true); }
}

async function viewVaultFile(kind, id) {
    const win = window.open('', '_blank');
    try {
        const blob = await fetchFileBlob(kind, id, true);
        if (win) win.location = URL.createObjectURL(blob);
    } catch (e) { if (win) win.close(); toast(e.message, true); }
}

async function deleteVaultItem(kind, id, label) {
    if (!confirm(`Delete "${label}" permanently?`)) return;
    try {
        await vaultApi(`/${kind}/${id}`, { method: 'DELETE' });
        toast('Deleted');
        window.VAULT_PAGE.reload();
    } catch (e) { toast(e.message, true); }
}

// ------------------------------------------------------------------ shared file picker
function filePicker(prefix) {
    return `
    <div id="${prefix}-drop" class="upload-zone" style="padding:32px 24px">
      <input type="file" id="${prefix}-file" class="hidden" accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.txt,.doc,.docx"/>
      ${icon('cloud_upload', 'text-secondary dark:text-accent !text-4xl')}
      <p class="font-black text-primary dark:text-white mt-2" id="${prefix}-label">Drag &amp; drop or click to choose a file</p>
      <p class="text-xs text-slate-400 mt-1">PDF, JPG, PNG, WEBP, GIF, TXT, DOC, DOCX &middot; up to 20 MB</p>
    </div>`;
}

function bindFilePicker(prefix, onChange) {
    const drop = document.getElementById(`${prefix}-drop`);
    const input = document.getElementById(`${prefix}-file`);
    const label = document.getElementById(`${prefix}-label`);
    const update = () => {
        const f = input.files[0];
        label.textContent = f ? `${f.name} (${formatBytes(f.size)})` : 'Drag & drop or click to choose a file';
        if (onChange) onChange(f);
    };
    drop.addEventListener('click', () => input.click());
    input.addEventListener('change', update);
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.style.borderColor = 'var(--accent)'; });
    drop.addEventListener('dragleave', () => { drop.style.borderColor = ''; });
    drop.addEventListener('drop', e => {
        e.preventDefault(); drop.style.borderColor = '';
        if (e.dataTransfer.files.length) { input.files = e.dataTransfer.files; update(); }
    });
    return input;
}

function fileRow(kind, item, subtitle) {
    const n = escapeHtml(item.name);
    return `
    <div class="flex items-center gap-3 px-5 py-3 border-t border-primary/8 dark:border-accent/8">
      <div class="icon-box shrink-0">${icon('description')}</div>
      <div class="flex-1 min-w-0">
        <p class="font-semibold text-sm text-primary dark:text-white truncate">${n}</p>
        <p class="text-xs text-slate-400 truncate">${subtitle} &middot; ${formatBytes(item.size)} &middot; ${relTime(item.created_at)}</p>
      </div>
      <button class="${ICON_BTN}" title="View" onclick="viewVaultFile('${kind}', ${item.id})">${icon('visibility')}</button>
      <button class="${ICON_BTN}" title="Download" onclick="downloadVaultFile('${kind}', ${item.id}, ${escapeHtml(JSON.stringify(item.name))})">${icon('download')}</button>
      <button class="${ICON_BTN} text-red-400" title="Delete" onclick="deleteVaultItem('${kind}', ${item.id}, ${escapeHtml(JSON.stringify(item.name))})">${icon('delete')}</button>
    </div>`;
}

// ------------------------------------------------------------------ pages
const PAGES = {
    documents: {
        title: 'Documents',
        render() {
            return `
            <div class="${CARD} p-6 space-y-4">
              <h3 class="font-black text-primary dark:text-white">Upload a document</h3>
              ${filePicker('doc')}
              <div>
                <label class="${LABEL}" for="doc-category">Category</label>
                <select id="doc-category" class="${INPUT}">
                  <option>ID Proof</option><option>Finance</option><option>Education</option>
                  <option>Insurance</option><option>Property</option><option selected>Other</option>
                </select>
              </div>
              <button id="doc-submit" class="btn-primary w-full flex items-center justify-center gap-2">${icon('lock')} Encrypt &amp; Upload</button>
            </div>
            <div class="${CARD} overflow-hidden"><div class="px-5 py-3.5 font-black text-primary dark:text-white">Your documents</div><div id="vault-list">${emptyState('Loading…')}</div></div>`;
        },
        bind() {
            const input = bindFilePicker('doc');
            document.getElementById('doc-submit').addEventListener('click', async (e) => {
                if (!input.files[0]) return toast('Choose a file first', true);
                const fd = new FormData();
                fd.append('file', input.files[0]);
                fd.append('category', document.getElementById('doc-category').value);
                setBusy(e.currentTarget, true, 'Encrypting…');
                try {
                    await vaultApi('/documents', { method: 'POST', body: fd });
                    toast('Document stored securely');
                    input.value = ''; document.getElementById('doc-label').textContent = 'Drag & drop or click to choose a file';
                    this.reload();
                } catch (err) { toast(err.message, true); }
                setBusy(e.currentTarget, false);
            });
        },
        async load() {
            const items = await vaultApi('/documents');
            return items.length ? items.map(i => fileRow('documents', i, escapeHtml(i.category))).join('') : emptyState('No documents yet.');
        }
    },

    medical: {
        title: 'Medical Reports',
        render() {
            return `
            <div class="${CARD} p-6 space-y-4">
              <h3 class="font-black text-primary dark:text-white">Add a medical report</h3>
              ${filePicker('med')}
              <div class="grid sm:grid-cols-2 gap-4">
                <div><label class="${LABEL}" for="med-hospital">Hospital / Clinic *</label><input id="med-hospital" class="${INPUT}" maxlength="150" placeholder="e.g. City Hospital"/></div>
                <div><label class="${LABEL}" for="med-doctor">Doctor</label><input id="med-doctor" class="${INPUT}" maxlength="150" placeholder="e.g. Dr. Sharma"/></div>
                <div><label class="${LABEL}" for="med-date">Report date</label><input id="med-date" type="date" class="${INPUT}"/></div>
              </div>
              <button id="med-submit" class="btn-primary w-full flex items-center justify-center gap-2">${icon('lock')} Encrypt &amp; Upload</button>
            </div>
            <div class="${CARD} overflow-hidden"><div class="px-5 py-3.5 font-black text-primary dark:text-white">Your reports</div><div id="vault-list">${emptyState('Loading…')}</div></div>`;
        },
        bind() {
            const input = bindFilePicker('med');
            document.getElementById('med-submit').addEventListener('click', async (e) => {
                const hospital = document.getElementById('med-hospital').value.trim();
                if (!input.files[0]) return toast('Choose a report file first', true);
                if (!hospital) return toast('Enter the hospital or clinic name', true);
                const fd = new FormData();
                fd.append('file', input.files[0]);
                fd.append('hospital', hospital);
                fd.append('doctor', document.getElementById('med-doctor').value.trim());
                fd.append('report_date', document.getElementById('med-date').value);
                setBusy(e.currentTarget, true, 'Encrypting…');
                try {
                    await vaultApi('/medical', { method: 'POST', body: fd });
                    toast('Report stored securely');
                    input.value = ''; document.getElementById('med-label').textContent = 'Drag & drop or click to choose a file';
                    ['med-hospital', 'med-doctor', 'med-date'].forEach(id => { document.getElementById(id).value = ''; });
                    this.reload();
                } catch (err) { toast(err.message, true); }
                setBusy(e.currentTarget, false);
            });
        },
        async load() {
            const items = await vaultApi('/medical');
            return items.length
                ? items.map(i => fileRow('medical', i, `${escapeHtml(i.hospital)}${i.doctor ? ' · ' + escapeHtml(i.doctor) : ''}${i.report_date ? ' · ' + escapeHtml(i.report_date) : ''}`)).join('')
                : emptyState('No medical reports yet.');
        }
    },

    credentials: {
        title: 'Credentials',
        render() {
            return `
            <div class="${CARD} p-6 space-y-4">
              <h3 class="font-black text-primary dark:text-white">Save a login</h3>
              <div class="grid sm:grid-cols-2 gap-4">
                <div><label class="${LABEL}" for="cred-name">Account / website *</label><input id="cred-name" class="${INPUT}" maxlength="120" placeholder="e.g. Netflix"/></div>
                <div><label class="${LABEL}" for="cred-user">Username / email *</label><input id="cred-user" class="${INPUT}" maxlength="254" autocomplete="off"/></div>
                <div class="sm:col-span-2"><label class="${LABEL}" for="cred-pass">Password *</label>
                  <div class="flex gap-2"><input id="cred-pass" type="password" class="${INPUT}" autocomplete="new-password"/>
                  <button type="button" id="cred-gen" class="${ICON_BTN} border border-primary/8 dark:border-accent/8 shrink-0" style="width:44px;height:44px" title="Generate strong password">${icon('auto_awesome')}</button></div></div>
              </div>
              <button id="cred-submit" class="btn-primary w-full flex items-center justify-center gap-2">${icon('lock')} Encrypt &amp; Save</button>
            </div>
            <div class="${CARD} overflow-hidden"><div class="px-5 py-3.5 font-black text-primary dark:text-white">Saved logins</div><div id="vault-list">${emptyState('Loading…')}</div></div>`;
        },
        bind() {
            document.getElementById('cred-gen').addEventListener('click', () => {
                const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_';
                const bytes = crypto.getRandomValues(new Uint32Array(20));
                const pw = Array.from(bytes, b => chars[b % chars.length]).join('');
                const field = document.getElementById('cred-pass');
                field.value = pw; field.type = 'text';
            });
            document.getElementById('cred-submit').addEventListener('click', async (e) => {
                const account_type = document.getElementById('cred-name').value.trim();
                const account_username = document.getElementById('cred-user').value.trim();
                const account_password = document.getElementById('cred-pass').value;
                if (!account_type || !account_username || !account_password) return toast('Fill in all three fields', true);
                setBusy(e.currentTarget, true, 'Encrypting…');
                try {
                    await vaultApi('/credentials', { method: 'POST', json: { account_type, account_username, account_password } });
                    toast('Login saved securely');
                    ['cred-name', 'cred-user', 'cred-pass'].forEach(id => { document.getElementById(id).value = ''; });
                    document.getElementById('cred-pass').type = 'password';
                    this.reload();
                } catch (err) { toast(err.message, true); }
                setBusy(e.currentTarget, false);
            });
        },
        async load() {
            const items = await vaultApi('/credentials');
            if (!items.length) return emptyState('No saved logins yet.');
            return items.map(i => `
            <div class="flex items-center gap-3 px-5 py-3 border-t border-primary/8 dark:border-accent/8">
              <div class="icon-box shrink-0">${icon('key')}</div>
              <div class="flex-1 min-w-0">
                <p class="font-semibold text-sm text-primary dark:text-white truncate">${escapeHtml(i.account_type)}</p>
                <p class="text-xs text-slate-400 truncate">${escapeHtml(i.account_username)} &middot; <span id="pw-${i.id}" class="font-mono">••••••••</span></p>
              </div>
              <button class="${ICON_BTN}" title="Show / hide password" onclick="toggleCredential(${i.id})">${icon('visibility')}</button>
              <button class="${ICON_BTN}" title="Copy password" onclick="copyCredential(${i.id})">${icon('content_copy')}</button>
              <button class="${ICON_BTN} text-red-400" title="Delete" onclick="deleteVaultItem('credentials', ${i.id}, ${escapeHtml(JSON.stringify(i.account_type))})">${icon('delete')}</button>
            </div>`).join('');
        }
    },

    notes: {
        title: 'Secure Notes',
        render() {
            return `
            <div class="${CARD} p-6 space-y-4">
              <h3 class="font-black text-primary dark:text-white">New secure note</h3>
              <div><label class="${LABEL}" for="note-title">Title</label><input id="note-title" class="${INPUT}" maxlength="200" placeholder="Untitled note"/></div>
              <div><label class="${LABEL}" for="note-body">Note *</label><textarea id="note-body" rows="6" maxlength="20000" class="${INPUT}" placeholder="Write something private…"></textarea>
                <p class="text-xs text-slate-400 mt-1"><span id="note-count">0</span> / 20000</p></div>
              <button id="note-submit" class="btn-primary w-full flex items-center justify-center gap-2">${icon('lock')} Encrypt &amp; Save</button>
            </div>
            <div class="${CARD} overflow-hidden"><div class="px-5 py-3.5 font-black text-primary dark:text-white">Your notes</div><div id="vault-list">${emptyState('Loading…')}</div></div>`;
        },
        bind() {
            const body = document.getElementById('note-body');
            body.addEventListener('input', () => { document.getElementById('note-count').textContent = body.value.length; });
            document.getElementById('note-submit').addEventListener('click', async (e) => {
                const content = body.value.trim();
                if (!content) return toast('Write a note first', true);
                setBusy(e.currentTarget, true, 'Encrypting…');
                try {
                    await vaultApi('/notes', { method: 'POST', json: {
                        title: document.getElementById('note-title').value.trim() || 'Untitled note',
                        content } });
                    toast('Note saved securely');
                    body.value = ''; document.getElementById('note-title').value = ''; document.getElementById('note-count').textContent = '0';
                    this.reload();
                } catch (err) { toast(err.message, true); }
                setBusy(e.currentTarget, false);
            });
        },
        async load() {
            const items = await vaultApi('/notes');
            if (!items.length) return emptyState('No notes yet.');
            return items.map(i => `
            <div class="px-5 py-4 border-t border-primary/8 dark:border-accent/8">
              <div class="flex items-center gap-3">
                <p class="flex-1 font-semibold text-sm text-primary dark:text-white truncate">${escapeHtml(i.title)}</p>
                <span class="text-xs text-slate-400">${relTime(i.created_at)}</span>
                <button class="${ICON_BTN} text-red-400" title="Delete" onclick="deleteVaultItem('notes', ${i.id}, ${escapeHtml(JSON.stringify(i.title))})">${icon('delete')}</button>
              </div>
              <p class="text-sm text-slate-600 dark:text-slate-300 mt-2 whitespace-pre-wrap break-words">${escapeHtml(i.content)}</p>
            </div>`).join('');
        }
    }
};

const revealTimers = {};
async function toggleCredential(id) {
    const el = document.getElementById(`pw-${id}`);
    if (el.dataset.shown === '1') { el.textContent = '••••••••'; el.dataset.shown = '0'; return; }
    try {
        const { password } = await vaultApi(`/credentials/${id}/reveal`);
        el.textContent = password; el.dataset.shown = '1';
        clearTimeout(revealTimers[id]);
        revealTimers[id] = setTimeout(() => { el.textContent = '••••••••'; el.dataset.shown = '0'; }, 15000);
    } catch (e) { toast(e.message, true); }
}

async function copyCredential(id) {
    try {
        const { password } = await vaultApi(`/credentials/${id}/reveal`);
        await navigator.clipboard.writeText(password);
        toast('Password copied');
    } catch (e) { toast(e.message || 'Could not copy', true); }
}

function initVaultPage() {
    if (!requireUserSession()) return;
    const main = document.getElementById('vault-main');
    if (!main) return;
    const page = PAGES[main.dataset.kind];
    main.innerHTML = `<div class="max-w-3xl space-y-6">${page.render()}</div>`;
    const reload = async () => {
        const list = document.getElementById('vault-list');
        try { list.innerHTML = await page.load(); }
        catch (e) { list.innerHTML = emptyState(e.message); }
    };
    page.reload = reload;
    window.VAULT_PAGE = page;
    page.bind();
    reload();
}

// ------------------------------------------------------------------ dashboard
const ACTIVITY_STYLE = {
    document: ['article', 'rgba(37,99,168,0.12)', 'text-blue-500', 'Document', 'documents.html'],
    medical: ['health_metrics', 'rgba(220,38,38,0.1)', 'text-red-500', 'Medical', 'medical reports.html'],
    credential: ['key', 'rgba(127,74,27,0.12)', 'text-amber-600', 'Credential', 'credentials.html'],
    note: ['edit_note', 'rgba(107,27,127,0.1)', 'text-purple-500', 'Note', 'notes.html'],
};

async function initDashboard() {
    const username = requireUserSession();
    if (!username) return;
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.innerText = text; };
    set('greeting-name', `Hello ${username.split('@')[0]}`);
    set('profile-initial', getUserInitial(username));
    try {
        const prof = await vaultApi('/profile');
        if (prof.full_name) set('greeting-name', `Hello ${prof.full_name.split(' ')[0]}`);
        const badge = document.getElementById('profile-initial');
        if (badge && prof.avatar) {
            badge.innerHTML = `<img src="${prof.avatar}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`;
            badge.style.overflow = 'hidden'; badge.style.padding = '0';
        }
    } catch (e) { /* non-fatal */ }
    try {
        const s = await vaultApi('/stats');
        set('docs-count', `${s.documents} Items`);
        set('meds-count', `${s.medical_reports} Reports`);
        set('creds-count', `${s.credentials} Logins`);
        set('notes-count', `${s.notes} Notes`);
        const items = await vaultApi('/activity');
        const list = document.getElementById('recent-activity-list');
        if (list) {
            list.innerHTML = items.length ? items.map(i => {
                const [ic, bg, color, label, href] = ACTIVITY_STYLE[i.kind];
                return `<a href="${href}" class="activity-row">
                  <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style="background:${bg}">${icon(ic, color)}</div>
                  <div class="flex-1 min-w-0"><p class="font-semibold text-sm text-primary dark:text-white truncate">${escapeHtml(i.title)}</p>
                  <p class="text-xs text-slate-400">${relTime(i.created_at)}</p></div>
                  <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 shrink-0">${label}</span></a>`;
            }).join('') : emptyState('Nothing here yet. Add your first document, report, login or note.');
        }
    } catch (e) { console.error(e); }
}

document.addEventListener('DOMContentLoaded', initVaultPage);
