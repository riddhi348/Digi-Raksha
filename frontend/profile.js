/* Profile page: details form, profile photo (gallery or live camera), recovery code. Needs app.js + vault.js. */
(function () {
    const $ = (id) => document.getElementById(id);
    let profile = null;

    function renderAvatar() {
        const circle = $('avatar-circle');
        const name = profile.full_name || profile.username;
        if (profile.avatar) {
            circle.innerHTML = `<img src="${profile.avatar}" alt="Profile photo" style="width:100%;height:100%;object-fit:cover">`;
        } else {
            circle.innerHTML = `<span id="avatar-initial">${escapeHtml(getUserInitial(name))}</span>`;
        }
        $('opt-remove').style.display = profile.avatar ? '' : 'none';
    }

    function render() {
        $('profile-display-name').textContent = profile.full_name || profile.username.split('@')[0];
        $('profile-last-updated').textContent = profile.updated_at
            ? `Last updated: ${new Date(profile.updated_at * 1000).toLocaleString()}` : 'Not saved yet';
        $('profile-full-name').value = profile.full_name;
        $('profile-email').value = profile.username;
        $('profile-phone').value = profile.phone;
        $('profile-dob').value = profile.dob;
        $('profile-address').value = profile.address;
        renderAvatar();
    }

    // ---- photo: any image -> square 320px JPEG (keeps it small) -> server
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
            const res = await vaultApi('/profile/avatar', { method: 'PUT', json: { data_url: dataUrl } });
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

    // ---- live camera (desktop). Phones use the native camera through the capture input.
    let stream = null;
    async function openWebcam() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return toast('Camera is not available here. Use "Choose from gallery".', true);
        }
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
        } catch (e) {
            return toast('Camera permission was denied or no camera was found', true);
        }
        $('cam-video').srcObject = stream;
        $('cam-modal').classList.remove('hidden');
    }
    function closeWebcam() {
        if (stream) stream.getTracks().forEach(t => t.stop());
        stream = null;
        $('cam-video').srcObject = null;
        $('cam-modal').classList.add('hidden');
    }

    async function init() {
        if (!requireUserSession()) return;
        try { profile = await vaultApi('/profile'); }
        catch (e) { return toast(e.message, true); }
        render();

        const menu = $('avatar-menu');
        $('avatar-btn').addEventListener('click', (e) => { e.stopPropagation(); menu.classList.toggle('hidden'); });
        document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.classList.add('hidden'); });
        $('opt-gallery').addEventListener('click', () => { menu.classList.add('hidden'); $('file-gallery').click(); });
        $('opt-camera').addEventListener('click', () => {
            menu.classList.add('hidden');
            if (window.matchMedia('(pointer: coarse)').matches) $('file-camera').click();  // phone/tablet camera app
            else openWebcam();                                                              // laptop webcam
        });
        $('opt-remove').addEventListener('click', async () => {
            menu.classList.add('hidden');
            try { await vaultApi('/profile/avatar', { method: 'DELETE' }); profile.avatar = ''; render(); toast('Photo removed'); }
            catch (e) { toast(e.message, true); }
        });
        $('file-gallery').addEventListener('change', (e) => handleFile(e.target));
        $('file-camera').addEventListener('change', (e) => handleFile(e.target));
        $('cam-cancel').addEventListener('click', closeWebcam);
        $('cam-snap').addEventListener('click', () => { const url = imageToAvatar($('cam-video')); closeWebcam(); uploadAvatar(url); });

        $('profile-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = $('profile-save');
            setBusy(btn, true, 'Saving…');
            try {
                profile = Object.assign(profile, await vaultApi('/profile', { method: 'PUT', json: {
                    full_name: $('profile-full-name').value, phone: $('profile-phone').value,
                    dob: $('profile-dob').value, address: $('profile-address').value } }));
                render();
                toast('Profile saved');
            } catch (err) { toast(err.message, true); }
            setBusy(btn, false);
        });

        $('recovery-btn').addEventListener('click', async () => {
            const password = window.prompt('Enter your password to generate a new recovery code.\nThe old code will stop working:');
            if (!password) return;
            try {
                const { recovery_code } = await vaultApi('/account/recovery-code', { method: 'POST', json: { password } });
                showRecoveryCodeModal(recovery_code, null, 'Your new recovery code');
            } catch (err) { toast(err.message, true); }
        });
    }
    document.addEventListener('DOMContentLoaded', init);
})();
