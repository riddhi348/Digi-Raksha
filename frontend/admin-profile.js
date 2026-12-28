/* Admin profile page: details, photo (gallery or live camera), session info. Needs app.js. */
(function () {
    const $ = (id) => document.getElementById(id);
    let profile = null;

    function toast(message, isError) {
        let el = $('admin-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'admin-toast';
            el.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:80;padding:12px 20px;color:#fff;font-weight:600;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.25);transition:opacity .3s';
            document.body.appendChild(el);
        }
        el.textContent = message;
        el.style.background = isError ? '#dc2626' : '#059669';
        el.style.opacity = '1';
        clearTimeout(el._t);
        el._t = setTimeout(() => { el.style.opacity = '0'; }, 3500);
    }

    async function api(path, method = 'GET', body) {
        const headers = Object.assign({}, getAdminAuthHeaders());
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        let response;
        try {
            response = await fetch(`${API_BASE}/api/admin${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
        } catch (e) { throw new Error('Could not reach the server.'); }
        if (response.status === 401) { clearSession(); redirectToAdminLogin(); throw new Error('Session expired'); }
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const detail = Array.isArray(data.detail) ? data.detail.map(d => d.msg).join(', ') : data.detail;
            throw new Error(detail || 'Something went wrong');
        }
        return data;
    }

    function renderSession() {
        const mins = Math.max(0, Math.round(profile.session_expires_in / 60));
        $('session-info').textContent = `Signed in as ${profile.username}. This admin session ends in about ${mins} minute${mins === 1 ? '' : 's'}.`;
    }

    function renderAvatar() {
        const circle = $('avatar-circle');
        const label = profile.full_name || profile.username;
        if (profile.avatar) {
            circle.innerHTML = `<img src="${profile.avatar}" alt="Profile photo" style="width:100%;height:100%;object-fit:cover">`;
        } else {
            circle.innerHTML = `<span>${escapeHtml((label || 'A').trim().charAt(0).toUpperCase())}</span>`;
        }
        $('opt-remove').style.display = profile.avatar ? '' : 'none';
        loadAdminIdentity();
    }

    function render() {
        $('profile-display-name').textContent = profile.full_name || profile.username;
        $('profile-last-updated').textContent = profile.updated_at ? `Last updated: ${formatIST(profile.updated_at)}` : 'Not saved yet';
        $('p-username').value = profile.username;
        $('p-name').value = profile.full_name;
        $('p-email').value = profile.email;
        $('p-phone').value = profile.phone;
        renderAvatar();
        renderSession();
    }

    // any image -> square 320px JPEG -> server
    function imageToAvatar(source) {
        const size = 320;
        const w = source.videoWidth || source.naturalWidth || source.width;
        const h = source.videoHeight || source.naturalHeight || source.height;
        const side = Math.min(w, h);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        canvas.getContext('2d').drawImage(source, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
        return canvas.toDataURL('image/jpeg', 0.85);
    }

    async function uploadAvatar(dataUrl) {
        try {
            const res = await api('/profile/avatar', 'PUT', { data_url: dataUrl });
            profile.avatar = res.avatar;
            profile.updated_at = Math.floor(Date.now() / 1000);
            render();
            toast('Profile photo updated');
        } catch (e) { toast(e.message, true); }
    }

    function handleFile(input) {
        const file = input.files[0];
        input.value = '';
        if (!file) return;
        if (!file.type.startsWith('image/')) return toast('Please choose an image file', true);
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => { uploadAvatar(imageToAvatar(img)); URL.revokeObjectURL(url); };
        img.onerror = () => { URL.revokeObjectURL(url); toast('Could not read that image', true); };
        img.src = url;
    }

    let stream = null;
    async function openWebcam() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return toast('Camera is not available here. Use "Choose from gallery".', true);
        }
        try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); }
        catch (e) { return toast('Camera permission was denied or no camera was found', true); }
        $('cam-video').srcObject = stream;
        $('cam-modal').style.display = 'flex';
    }
    function closeWebcam() {
        if (stream) stream.getTracks().forEach(t => t.stop());
        stream = null;
        $('cam-video').srcObject = null;
        $('cam-modal').style.display = 'none';
    }

    async function init() {
        if (!(await ensureAdminSession())) return;
        try { profile = await api('/profile'); }
        catch (e) { return toast(e.message, true); }
        render();

        const menu = $('avatar-menu');
        $('avatar-btn').addEventListener('click', (e) => { e.stopPropagation(); menu.style.display = menu.style.display === 'block' ? 'none' : 'block'; });
        document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.style.display = 'none'; });
        $('opt-gallery').addEventListener('click', () => { menu.style.display = 'none'; $('file-gallery').click(); });
        $('opt-camera').addEventListener('click', () => {
            menu.style.display = 'none';
            if (window.matchMedia('(pointer: coarse)').matches) $('file-camera').click(); else openWebcam();
        });
        $('opt-remove').addEventListener('click', async () => {
            menu.style.display = 'none';
            try { await api('/profile/avatar', 'DELETE'); profile.avatar = ''; render(); toast('Photo removed'); }
            catch (e) { toast(e.message, true); }
        });
        $('file-gallery').addEventListener('change', (e) => handleFile(e.target));
        $('file-camera').addEventListener('change', (e) => handleFile(e.target));
        $('cam-cancel').addEventListener('click', closeWebcam);
        $('cam-snap').addEventListener('click', () => { const url = imageToAvatar($('cam-video')); closeWebcam(); uploadAvatar(url); });

        $('profile-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = $('profile-save');
            const original = btn.innerHTML;
            btn.disabled = true; btn.textContent = 'Saving…';
            try {
                profile = Object.assign(profile, await api('/profile', 'PUT', {
                    full_name: $('p-name').value, email: $('p-email').value, phone: $('p-phone').value }));
                render();
                toast('Profile saved');
            } catch (err) { toast(err.message, true); }
            btn.innerHTML = original; btn.disabled = false;
        });
    }
    document.addEventListener('DOMContentLoaded', init);
})();
