/* Turns the left sidebar into a slide-in drawer on phones/tablets, opened by a burger icon in the top bar. */
(function () {
    function init() {
        const sidebar = document.querySelector('aside.sidebar');
        const topbar = document.querySelector('.topbar');
        if (!sidebar || !topbar || document.getElementById('menu-btn')) return;

        const backdrop = document.createElement('div');
        backdrop.className = 'sidebar-backdrop';
        document.body.appendChild(backdrop);

        const btn = document.createElement('button');
        btn.id = 'menu-btn';
        btn.type = 'button';
        btn.className = 'menu-btn';
        btn.setAttribute('aria-label', 'Open menu');
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = '<span class="material-symbols-rounded">menu</span>';

        const left = topbar.firstElementChild;
        const wrap = document.createElement('div');
        wrap.className = 'flex items-center gap-3';
        topbar.insertBefore(wrap, left);
        wrap.appendChild(btn);
        if (left) wrap.appendChild(left);

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'sidebar-close';
        close.setAttribute('aria-label', 'Close menu');
        close.innerHTML = '<span class="material-symbols-rounded">close</span>';
        sidebar.appendChild(close);

        const set = (open) => {
            sidebar.classList.toggle('open', open);
            backdrop.classList.toggle('open', open);
            document.body.classList.toggle('nav-open', open);
            btn.setAttribute('aria-expanded', String(open));
        };
        btn.addEventListener('click', () => set(!sidebar.classList.contains('open')));
        close.addEventListener('click', () => set(false));
        backdrop.addEventListener('click', () => set(false));
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
        sidebar.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
        window.matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) set(false); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
