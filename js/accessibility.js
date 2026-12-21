(() => {
  'use strict';

  const esc = (v) => (window.AtelierShell ? window.AtelierShell.escapeHtml(v) : String(v ?? ''));

  const form = document.getElementById('sdg-feedback-form');
  const submitBtn = document.getElementById('fb-submit-btn');
  const errEl = document.getElementById('fb-error');
  const successEl = document.getElementById('fb-success');
  const listEl = document.getElementById('fb-public-list');
  const trackInput = document.getElementById('fb-track-input');
  const trackBtn = document.getElementById('fb-track-btn');

  // Wire inline OKU controls on accessibility.html to AtelierShell
  document.querySelectorAll('.inline-oku-actions [data-oku-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!window.AtelierShell) return;
      const key = btn.dataset.okuToggle;
      const prefs = window.AtelierShell.getOkuPrefs();
      window.AtelierShell.setOkuPref(key, !prefs[key]);
    });
  });
  document.querySelectorAll('.inline-oku-actions [data-oku-scale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!window.AtelierShell) return;
      window.AtelierShell.setOkuPref('fontScale', Number(btn.dataset.okuScale));
    });
  });

  const CATEGORY_LABELS = {
    accessibility: 'OKU / Accessibility',
    low_bandwidth: 'Low-Bandwidth',
    furniture_inquiry: 'Furniture Inquiry',
    general: 'General',
  };

  async function loadPublicFeedback(code = '') {
    if (!listEl) return;
    try {
      const qs = code ? `?code=${encodeURIComponent(code)}` : '';
      const resp = await fetch(`/api/feedback${qs}`, { cache: 'no-store' });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not load feedback list');

      const items = data.items || [];
      if (items.length === 0) {
        listEl.innerHTML = `<p class="admin-hint">${code ? `No report found matching tracking code "${esc(code)}".` : 'No community reports submitted yet.'}</p>`;
        return;
      }

      listEl.innerHTML = items
        .map((it) => {
          const dateStr = it.createdAt ? new Date(it.createdAt).toLocaleDateString() : '';
          return `
            <article class="feedback-card">
              <div class="feedback-card-head">
                <span class="feedback-code">${esc(it.trackingCode)}</span>
                <span class="status-badge status-${esc(it.status)}">${esc(it.status.replace('_', ' '))}</span>
              </div>
              <h3 class="feedback-subject">${esc(it.subject)}</h3>
              <div class="feedback-meta">${esc(CATEGORY_LABELS[it.category] || it.category)} · By ${esc(it.reporterName)}${dateStr ? ' · ' + esc(dateStr) : ''}</div>
              <p class="feedback-msg">${esc(it.message)}</p>
              ${
                it.adminResponse
                  ? `<div class="feedback-reply"><strong>Studio Response:</strong> ${esc(it.adminResponse)}</div>`
                  : ''
              }
            </article>
          `;
        })
        .join('');
    } catch (err) {
      listEl.innerHTML = `<p class="form-error-dark">${esc(err.message)}</p>`;
    }
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';
      if (successEl) successEl.textContent = '';
      submitBtn.disabled = true;
      const origLabel = submitBtn.textContent;
      submitBtn.textContent = 'Submitting...';

      try {
        const payload = {
          reporterName: document.getElementById('fb-name').value.trim(),
          reporterEmail: document.getElementById('fb-email').value.trim(),
          category: document.getElementById('fb-category').value,
          pageUrl: (document.getElementById('fb-page')?.value || window.location.pathname).trim(),
          subject: document.getElementById('fb-subject').value.trim(),
          message: document.getElementById('fb-message').value.trim(),
        };
        const resp = await fetch('/api/feedback', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.error || `Error ${resp.status}`);

        form.reset();
        const code = data.item?.trackingCode || '';
        if (successEl) {
          successEl.textContent = `Report submitted! Your tracking code is ${code}.`;
        }
        if (listEl) loadPublicFeedback();
      } catch (err) {
        errEl.textContent = err.message;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = origLabel;
      }
    });
  }

  if (trackBtn && trackInput) {
    trackBtn.addEventListener('click', () => loadPublicFeedback(trackInput.value.trim()));
    trackInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        loadPublicFeedback(trackInput.value.trim());
      }
    });
  }

  if (listEl) loadPublicFeedback();
})();
