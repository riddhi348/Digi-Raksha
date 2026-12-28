/* Turns the left sidebar into a slide-in drawer on phones/tablets, opened by a burger icon in the top bar. */
(function () {
    const BURGER = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
    const CLOSE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>';
    const DRAWER_CSS = `/* ── Mobile navigation drawer (burger menu) ── */
.menu-btn { display: none; }
.sidebar-backdrop { display: none; }
.sidebar-close { display: none; }

@media (max-width: 1023px) {
  .menu-btn {
    display: inline-flex; align-items: center; justify-content: center;
    width: 40px; height: 40px; border-radius: 12px; flex-shrink: 0;
    border: 1px solid var(--border-light, #d5e3dc); background: transparent;
    color: var(--secondary, #1f7a52); cursor: pointer;
  }
  html.dark .menu-btn { border-color: var(--border-dark, #24493a); color: var(--accent, #3ddc97); }

  .sidebar {
    position: fixed !important; top: 0 !important; left: 0 !important; bottom: 0 !important;
    width: 280px !important; max-width: 85vw; height: 100% !important; min-height: 0;
    z-index: 60 !important;
    transform: translateX(-105%) !important;
    transition: transform 0.25s ease;
    box-shadow: none;
  }
  .sidebar.open { transform: translateX(0) !important; box-shadow: 8px 0 32px rgba(0,0,0,0.25); }

  .sidebar-backdrop {
    display: block; position: fixed; inset: 0; z-index: 55;
    background: rgba(0,0,0,0.45);
    opacity: 0; pointer-events: none; transition: opacity 0.25s ease;
  }
  .sidebar-backdrop.open { opacity: 1; pointer-events: auto; }

  .sidebar-close {
    display: inline-flex; align-items: center; justify-content: center;
    position: absolute; top: 14px; right: 12px; width: 36px; height: 36px;
    border-radius: 10px; border: none; background: transparent; cursor: pointer;
    color: #5a7a6e; z-index: 2;
  }
  html.dark .sidebar-close { color: #7aaa94; }

  /* roomier-than-needed desktop padding is tightened on phones */
  .topbar { padding-left: 14px !important; padding-right: 14px !important; }
  body > div.flex-1 > main, body > div.flex-1 > main.flex-1 { padding: 16px !important; }
  body.nav-open { overflow: hidden; }
}
`;

    function init() {
        const sidebar = document.querySelector('aside.sidebar');
        const topbar = document.querySelector('.topbar') || document.querySelector('body > header');
        if (!sidebar || !topbar || document.getElementById('menu-btn')) return;

        if (!document.getElementById('mobile-nav-css')) {
            const st = document.createElement('style');
            st.id = 'mobile-nav-css';
            st.textContent = DRAWER_CSS;
            document.head.appendChild(st);
        }

        const backdrop = document.createElement('div');
        backdrop.className = 'sidebar-backdrop';
        document.body.appendChild(backdrop);

        const btn = document.createElement('button');
        btn.id = 'menu-btn';
        btn.type = 'button';
        btn.className = 'menu-btn';
        btn.setAttribute('aria-label', 'Open menu');
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = BURGER;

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
        close.innerHTML = CLOSE;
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
