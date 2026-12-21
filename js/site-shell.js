(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // 1. HTML ESCAPING HELPER (100% XSS PROTECTION)
  // ---------------------------------------------------------------------------
  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ---------------------------------------------------------------------------
  // 2. AUTOMATIC DOUBLE-SUBMIT CSRF HEADER INJECTION FOR SAME-ORIGIN MUTATIONS
  // ---------------------------------------------------------------------------
  function getCookie(name) {
    const parts = (document.cookie || '').split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      if (part.slice(0, idx).trim() === name) {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }
    return '';
  }

  function getCsrfToken() {
    return getCookie('atelier_csrf');
  }

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async function patchedFetch(input, init = {}) {
    const method = String((init && init.method) || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const urlStr = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    const isSameOrigin = urlStr.startsWith('/') || urlStr.startsWith(window.location.origin);

    if (isSameOrigin && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
      let token = getCsrfToken();
      if (!token) {
        try {
          const r = await nativeFetch('/api/csrf', { credentials: 'same-origin' });
          const d = await r.json().catch(() => ({}));
          token = d.csrfToken || getCsrfToken();
        } catch {
          // ignore
        }
      }
      const nextInit = { ...init };
      const headers = new Headers(nextInit.headers || (input instanceof Request ? input.headers : undefined));
      if (token && !headers.has('X-CSRF-Token')) {
        headers.set('X-CSRF-Token', token);
      }
      nextInit.headers = headers;
      return nativeFetch(input, nextInit);
    }
    return nativeFetch(input, init);
  };

  // ---------------------------------------------------------------------------
  // 3. MODAL KEYBOARD FOCUS TRAP UTILITY (WCAG 2.1)
  // ---------------------------------------------------------------------------
  const FOCUSABLE_SEL =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function handleFocusTrap(container, event) {
    if (event.key !== 'Tab' || !container) return;
    const focusables = Array.from(container.querySelectorAll(FOCUSABLE_SEL)).filter(
      (el) => el.offsetParent !== null
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey) {
      if (document.activeElement === first || !container.contains(document.activeElement)) {
        event.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !container.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  }

  // ---------------------------------------------------------------------------
  // 4. PERSISTENT DAY / NIGHT THEME & OKU ACCESSIBILITY PREFERENCES
  // ---------------------------------------------------------------------------
  const THEME_KEY = 'atelier_theme';
  const MOON_SVG =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  const SUN_SVG =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';

  function loadTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  }

  let currentTheme = loadTheme();

  function applyTheme(theme) {
    currentTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = currentTheme;
    try {
      localStorage.setItem(THEME_KEY, currentTheme);
    } catch {
      // ignore
    }
    syncThemeButtons();
  }

  function toggleTheme() {
    applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
  }

  function syncThemeButtons() {
    const isDark = currentTheme === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Switch to Day Mode' : 'Switch to Night Mode');
      btn.title = isDark ? 'Switch to Day Mode' : 'Switch to Night Mode';
      btn.classList.toggle('is-active', isDark);
      const iconHost = btn.querySelector('.theme-icon');
      const labelHost = btn.querySelector('.theme-label');
      if (iconHost) iconHost.innerHTML = isDark ? SUN_SVG : MOON_SVG;
      if (labelHost) labelHost.textContent = isDark ? 'Day' : 'Night';
    });
  }

  applyTheme(currentTheme);

  const PREFS_KEY = 'atelier_oku_prefs';
  const DEFAULT_PREFS = { contrast: false, fontScale: 100, reducedMotion: false, liteMode: false };

  function loadOkuPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      const parsed = JSON.parse(raw);
      return {
        contrast: Boolean(parsed.contrast),
        fontScale: [100, 115, 130].includes(Number(parsed.fontScale)) ? Number(parsed.fontScale) : 100,
        reducedMotion: Boolean(parsed.reducedMotion),
        liteMode: Boolean(parsed.liteMode),
      };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function applyOkuPrefs(prefs) {
    const root = document.documentElement;
    root.dataset.okuContrast = prefs.contrast ? 'high' : 'normal';
    root.dataset.okuMotion = prefs.reducedMotion ? 'reduced' : 'normal';
    root.dataset.okuLite = prefs.liteMode ? 'on' : 'off';
    root.style.fontSize = `${prefs.fontScale}%`;
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent('atelier:oku-change', { detail: prefs }));
  }

  let currentPrefs = loadOkuPrefs();
  applyOkuPrefs(currentPrefs);

  function setOkuPref(key, value) {
    currentPrefs = { ...currentPrefs, [key]: value };
    applyOkuPrefs(currentPrefs);
    syncOkuControls();
  }

  function resetOkuPrefs() {
    currentPrefs = { ...DEFAULT_PREFS };
    applyOkuPrefs(currentPrefs);
    syncOkuControls();
  }

  function syncOkuControls() {
    document.querySelectorAll('[data-oku-toggle]').forEach((btn) => {
      const key = btn.dataset.okuToggle;
      const active = Boolean(currentPrefs[key]);
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-active', active);
    });
    document.querySelectorAll('[data-oku-scale]').forEach((btn) => {
      const active = Number(btn.dataset.okuScale) === currentPrefs.fontScale;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-active', active);
    });
  }

  // ---------------------------------------------------------------------------
  // 5. SHARED NAVIGATION HEADER, FOOTER & FLOATING OKU WIDGET
  // ---------------------------------------------------------------------------
  const NAV_LINKS = [
    { href: 'index.html', label: 'Buildings', match: ['', 'index.html'] },
    { href: 'catalog.html', label: 'Catalog', match: ['catalog.html', 'catalog'] },
    { href: 'about.html', label: 'About', match: ['about.html', 'about'] },
    { href: 'accessibility.html', label: 'Accessibility', match: ['accessibility.html', 'accessibility'] },
    { href: 'contact.html', label: 'Contact', match: ['contact.html', 'contact'] },
  ];

  function currentPageKey() {
    const p = (window.location.pathname || '/').split('/').filter(Boolean).pop() || '';
    return p.toLowerCase();
  }

  function buildSiteHeader() {
    const host = document.getElementById('atelier-site-header');
    if (!host) return;
    const cur = currentPageKey();
    const linksHtml = NAV_LINKS.map((item) => {
      const isActive = item.match.includes(cur);
      return `<a href="${item.href}" class="site-nav-link${isActive ? ' is-active' : ''}"${isActive ? ' aria-current="page"' : ''}>${item.label}</a>`;
    }).join('');

    host.innerHTML = `
      <header class="site-header">
        <div class="site-header-inner">
          <a href="index.html" class="atelier-brand-lockup" aria-label="Atelier Architectural Furniture Store Home">
            <span class="atelier-mark" aria-hidden="true">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>
            </span>
            <span class="atelier-wordmark">ATELIER</span>
          </a>

          <nav class="site-nav" id="site-primary-nav" aria-label="Primary navigation">
            ${linksHtml}
            <button type="button" class="site-nav-link theme-toggle-btn" data-theme-toggle aria-pressed="false" aria-label="Switch to Night Mode">
              <span class="theme-icon">${MOON_SVG}</span>
              <span class="theme-label">Night</span>
            </button>
            <a href="account.html" class="site-nav-link site-nav-auth" id="site-nav-auth-link"${cur === 'account.html' ? ' aria-current="page"' : ''}>Log In</a>
          </nav>

          <button type="button" class="site-menu-toggle" id="site-menu-toggle" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="site-primary-nav">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
          </button>
        </div>
      </header>
    `;

    const toggleBtn = document.getElementById('site-menu-toggle');
    const navEl = document.getElementById('site-primary-nav');
    if (toggleBtn && navEl) {
      toggleBtn.addEventListener('click', () => {
        const open = navEl.classList.toggle('is-open');
        toggleBtn.setAttribute('aria-expanded', String(open));
      });
    }
  }

  function buildSiteFooter() {
    const host = document.getElementById('atelier-site-footer');
    if (!host) return;
    host.innerHTML = `
      <footer class="site-footer">
        <div class="site-footer-inner">
          <div class="site-footer-brand">
            <span class="atelier-wordmark">ATELIER</span>
            <p class="site-footer-tagline">Interactive Architectural Furniture Store · Designed for low-bandwidth &amp; inclusive SDG 9.c access.</p>
          </div>
          <nav class="site-footer-links" aria-label="Footer navigation">
            <a href="index.html">Buildings</a>
            <a href="catalog.html">Furniture Catalog</a>
            <a href="about.html">About</a>
            <a href="accessibility.html">SDG 9.c &amp; Accessibility</a>
            <a href="contact.html">Contact</a>
            <a href="account.html">My Account</a>
          </nav>
          <div class="site-footer-meta">
            <span>© ${new Date().getFullYear()} Atelier Architecture &amp; Living · BIC21203 Web Development</span>
          </div>
        </div>
      </footer>
    `;
  }

  function mountOkuWidget() {
    if (document.getElementById('oku-widget-root')) return;
    const wrap = document.createElement('div');
    wrap.id = 'oku-widget-root';
    wrap.className = 'oku-widget';
    wrap.innerHTML = `
      <button type="button" class="oku-fab" id="oku-fab-btn" aria-label="Open OKU Accessibility & Low-Bandwidth Options" aria-expanded="false" aria-controls="oku-panel">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2"/><path d="M5 9h14"/><path d="M12 9v12"/><path d="m8 21 4-7 4 7"/></svg>
        <span>Accessibility</span>
      </button>
      <div class="oku-panel" id="oku-panel" role="dialog" aria-label="OKU Accessibility & Low-Bandwidth Controls" hidden>
        <div class="oku-panel-head">
          <span class="oku-panel-title">OKU &amp; Low-Bandwidth</span>
          <button type="button" class="oku-close-btn" id="oku-close-btn" aria-label="Close accessibility panel">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div class="oku-group">
          <span class="oku-group-label">Text Size</span>
          <div class="oku-scale-row">
            <button type="button" class="oku-chip" data-oku-scale="100" aria-pressed="true">100%</button>
            <button type="button" class="oku-chip" data-oku-scale="115" aria-pressed="false">115%</button>
            <button type="button" class="oku-chip" data-oku-scale="130" aria-pressed="false">130%</button>
          </div>
        </div>
        <div class="oku-group">
          <button type="button" class="oku-toggle-btn" data-theme-toggle aria-pressed="false">Night Mode (Dark Theme)</button>
          <button type="button" class="oku-toggle-btn" data-oku-toggle="contrast" aria-pressed="false">High-Contrast Mode</button>
          <button type="button" class="oku-toggle-btn" data-oku-toggle="reducedMotion" aria-pressed="false">Reduce Motion</button>
          <button type="button" class="oku-toggle-btn" data-oku-toggle="liteMode" aria-pressed="false">Low-Bandwidth Lite Mode</button>
        </div>
        <div class="oku-panel-foot">
          <a href="accessibility.html" class="oku-hub-link">SDG 9.c Hub &amp; Feedback →</a>
          <button type="button" class="oku-reset-btn" id="oku-reset-btn">Reset</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const fab = document.getElementById('oku-fab-btn');
    const panel = document.getElementById('oku-panel');
    const closeBtn = document.getElementById('oku-close-btn');
    const resetBtn = document.getElementById('oku-reset-btn');

    function setOpen(open) {
      panel.hidden = !open;
      fab.setAttribute('aria-expanded', String(open));
      if (open) closeBtn.focus({ preventScroll: true });
    }

    fab.addEventListener('click', () => setOpen(panel.hidden));
    closeBtn.addEventListener('click', () => {
      setOpen(false);
      fab.focus({ preventScroll: true });
    });
    resetBtn.addEventListener('click', resetOkuPrefs);

    wrap.addEventListener('keydown', (e) => {
      if (!panel.hidden && e.key === 'Escape') {
        setOpen(false);
        fab.focus({ preventScroll: true });
      } else if (!panel.hidden) {
        handleFocusTrap(panel, e);
      }
    });

    wrap.querySelectorAll('[data-oku-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.okuToggle;
        setOkuPref(key, !currentPrefs[key]);
      });
    });

    wrap.querySelectorAll('[data-oku-scale]').forEach((btn) => {
      btn.addEventListener('click', () => setOkuPref('fontScale', Number(btn.dataset.okuScale)));
    });

    syncOkuControls();
  }

  async function syncAuthNavLinks() {
    const authLinks = document.querySelectorAll('#site-nav-auth-link, [data-auth-nav-link]');
    if (!authLinks.length) return;
    try {
      const resp = await nativeFetch('/api/auth/me', { credentials: 'same-origin' });
      const data = await resp.json().catch(() => ({}));
      if (data.authenticated && data.user) {
        authLinks.forEach((a) => {
          a.textContent = data.user.role === 'admin' ? 'Admin' : 'My Account';
          a.href = data.user.role === 'admin' ? 'admin.html' : 'account.html';
        });
      }
    } catch {
      // keep default Log In link
    }
  }

  function mountTopbarThemeToggle() {
    // Also place a matching Night/Day toggle inside Admin & Account topbars
    const barActions = document.querySelector('.admin-topbar .admin-topbar-actions');
    if (!barActions || barActions.querySelector('[data-theme-toggle]')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-btn admin-btn-sm theme-toggle-btn';
    btn.setAttribute('data-theme-toggle', '');
    btn.innerHTML = `<span class="theme-icon">${MOON_SVG}</span><span class="theme-label">Night</span>`;
    barActions.insertBefore(btn, barActions.firstChild);
  }

  function wireThemeToggles() {
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      if (btn.dataset.themeBound) return;
      btn.dataset.themeBound = '1';
      btn.addEventListener('click', toggleTheme);
    });
    syncThemeButtons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    buildSiteHeader();
    buildSiteFooter();
    mountTopbarThemeToggle();
    mountOkuWidget();
    wireThemeToggles();
    syncAuthNavLinks();
  });

  window.AtelierShell = {
    escapeHtml,
    getCsrfToken,
    handleFocusTrap,
    getTheme: () => currentTheme,
    setTheme: applyTheme,
    toggleTheme,
    getOkuPrefs: () => ({ ...currentPrefs }),
    setOkuPref,
    resetOkuPrefs,
    syncOkuControls,
  };
})();
