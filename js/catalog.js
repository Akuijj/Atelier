(() => {
  'use strict';

  const esc = (v) => (window.AtelierShell ? window.AtelierShell.escapeHtml(v) : String(v ?? ''));

  const searchInput = document.getElementById('cat-search');
  const buildingSelect = document.getElementById('cat-building');
  const sortSelect = document.getElementById('cat-sort');
  const summaryEl = document.getElementById('cat-summary');
  const feedbackEl = document.getElementById('cat-cart-feedback');
  const gridEl = document.getElementById('catalog-grid');
  const paginationEl = document.getElementById('catalog-pagination');

  let state = { q: '', building: 'all', sort: 'featured', page: 1 };
  let buildingsPopulated = false;
  let searchTimer = null;

  function formatPrice(v) {
    return '$' + Number(v || 0).toLocaleString('en-US');
  }

  async function addItemToCart(itemId, btn) {
    btn.disabled = true;
    const orig = btn.textContent;
    btn.textContent = 'Adding...';
    feedbackEl.textContent = '';

    try {
      const resp = await fetch('/api/cart/items', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ furnitureId: itemId, quantity: 1 }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 401) {
        feedbackEl.textContent = 'Please log in on My Account to add items to your cart.';
        window.location.href = 'account.html';
        return;
      }
      if (!resp.ok) throw new Error(data.error || `Error ${resp.status}`);
      btn.textContent = 'Added ✓';
      feedbackEl.textContent = `Added to cart (${data.cart?.totalCount || 1} total items).`;
      setTimeout(() => {
        btn.textContent = orig;
        btn.disabled = false;
      }, 1100);
    } catch (err) {
      feedbackEl.textContent = err.message;
      btn.textContent = orig;
      btn.disabled = false;
    }
  }

  function renderPagination(page, totalPages) {
    paginationEl.innerHTML = '';
    if (totalPages <= 1) return;

    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'admin-btn admin-btn-sm';
    prev.textContent = '← Previous';
    prev.disabled = page <= 1;
    prev.addEventListener('click', () => {
      state.page = Math.max(1, page - 1);
      loadCatalog();
    });

    const info = document.createElement('span');
    info.className = 'admin-save-status';
    info.textContent = `Page ${page} of ${totalPages}`;

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'admin-btn admin-btn-sm';
    next.textContent = 'Next →';
    next.disabled = page >= totalPages;
    next.addEventListener('click', () => {
      state.page = Math.min(totalPages, page + 1);
      loadCatalog();
    });

    paginationEl.appendChild(prev);
    paginationEl.appendChild(info);
    paginationEl.appendChild(next);
  }

  async function loadCatalog() {
    const qs = new URLSearchParams({
      q: state.q,
      building: state.building,
      sort: state.sort,
      page: String(state.page),
      perPage: '12',
    });

    try {
      const resp = await fetch(`/api/catalog?${qs.toString()}`, { cache: 'no-store' });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to load catalog');

      if (!buildingsPopulated && Array.isArray(data.buildings)) {
        buildingsPopulated = true;
        data.buildings.forEach((b) => {
          const opt = document.createElement('option');
          opt.value = b.id;
          opt.textContent = b.purpose ? `${b.name} (${b.purpose})` : b.name;
          buildingSelect.appendChild(opt);
        });
      }

      const items = data.items || [];
      summaryEl.textContent = `Showing ${items.length} of ${data.total} pieces`;
      gridEl.innerHTML = '';

      if (items.length === 0) {
        gridEl.innerHTML = '<div class="admin-panel" style="grid-column:1/-1;text-align:center;"><p class="admin-hint">No furniture pieces match your filter. Try another search keyword or building.</p></div>';
        renderPagination(1, 1);
        return;
      }

      items.forEach((item) => {
        const card = document.createElement('article');
        card.className = 'catalog-card';
        const thumbHtml = item.thumb
          ? `<div class="catalog-card-media"><img src="${esc(item.thumb)}" alt="${esc(item.name)} inside ${esc(item.buildingName)}" loading="lazy" decoding="async" /></div>`
          : '';
        card.innerHTML = `
          ${thumbHtml}
          <div class="catalog-card-body">
            <div class="catalog-card-kicker">${esc(item.buildingName)} · ${esc(item.floorLabel)}</div>
            <h2 class="catalog-card-title">${esc(item.name)}</h2>
            <div class="catalog-card-price">${esc(formatPrice(item.price))}</div>
            ${item.material ? `<div class="catalog-card-spec"><strong>Material:</strong> ${esc(item.material)}</div>` : ''}
            ${item.dimensions ? `<div class="catalog-card-spec"><strong>Dimensions:</strong> ${esc(item.dimensions)}</div>` : ''}
            <p class="catalog-card-desc">${esc(item.description)}</p>
            <div class="catalog-card-actions">
              <button type="button" class="admin-btn admin-btn-sm admin-btn-primary" data-add-id="${esc(item.id)}">Add to Cart</button>
              <a href="floor.html?floor=${encodeURIComponent(item.floorId)}" class="admin-btn admin-btn-sm">View in 3D Room</a>
            </div>
          </div>
        `;
        const addBtn = card.querySelector('[data-add-id]');
        if (addBtn) addBtn.addEventListener('click', () => addItemToCart(item.id, addBtn));
        gridEl.appendChild(card);
      });

      renderPagination(data.page, data.totalPages);
    } catch (err) {
      summaryEl.textContent = err.message;
    }
  }

  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.q = searchInput.value.trim();
      state.page = 1;
      loadCatalog();
    }, 220);
  });

  buildingSelect.addEventListener('change', () => {
    state.building = buildingSelect.value;
    state.page = 1;
    loadCatalog();
  });

  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    state.page = 1;
    loadCatalog();
  });

  loadCatalog();
})();
