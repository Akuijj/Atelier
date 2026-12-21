(() => {
  'use strict';

  const esc = (v) => (window.AtelierShell ? window.AtelierShell.escapeHtml(v) : String(v ?? ''));

  const userEmailEl = document.getElementById('account-user-email');
  const logoutBtn = document.getElementById('account-logout-btn');
  const guestView = document.getElementById('account-guest-view');
  const mainView = document.getElementById('account-main-view');

  const authTabBtns = document.querySelectorAll('[data-acc-auth]');
  const loginForm = document.getElementById('acc-login-form');
  const regForm = document.getElementById('acc-reg-form');
  const loginErr = document.getElementById('acc-login-error');
  const regErr = document.getElementById('acc-reg-error');

  const ordersListEl = document.getElementById('account-orders-list');
  const addressesListEl = document.getElementById('account-addresses-list');
  const cardsListEl = document.getElementById('account-cards-list');

  const toggleAddrBtn = document.getElementById('acc-toggle-addr-btn');
  const addrForm = document.getElementById('acc-addr-form');
  const addrErr = document.getElementById('a-error');

  const toggleCardBtn = document.getElementById('acc-toggle-card-btn');
  const cardForm = document.getElementById('acc-card-form');
  const cardErr = document.getElementById('c-error');

  function formatMoney(v) {
    return '$' + Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function formatDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString();
  }

  async function apiJson(url, options = {}) {
    const resp = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `Error ${resp.status}`);
    return data;
  }

  authTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.accAuth;
      authTabBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.accAuth === mode));
      loginForm.style.display = mode === 'login' ? 'flex' : 'none';
      regForm.style.display = mode === 'register' ? 'flex' : 'none';
    });
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginErr.textContent = '';
    try {
      await apiJson('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('acc-login-email').value.trim(),
          password: document.getElementById('acc-login-password').value,
        }),
      });
      await boot();
    } catch (err) {
      loginErr.textContent = err.message;
    }
  });

  regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    regErr.textContent = '';
    try {
      await apiJson('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: document.getElementById('acc-reg-name').value.trim(),
          email: document.getElementById('acc-reg-email').value.trim(),
          phone: document.getElementById('acc-reg-phone').value.trim(),
          password: document.getElementById('acc-reg-password').value,
        }),
      });
      await boot();
    } catch (err) {
      regErr.textContent = err.message;
    }
  });

  logoutBtn.addEventListener('click', async () => {
    await apiJson('/api/auth/logout', { method: 'POST' });
    await boot();
  });

  toggleAddrBtn.addEventListener('click', () => {
    addrForm.style.display = addrForm.style.display === 'none' ? 'flex' : 'none';
  });
  toggleCardBtn.addEventListener('click', () => {
    cardForm.style.display = cardForm.style.display === 'none' ? 'flex' : 'none';
  });

  addrForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    addrErr.textContent = '';
    try {
      await apiJson('/api/account/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: document.getElementById('a-label').value.trim(),
          recipientName: document.getElementById('a-recipient').value.trim(),
          phone: document.getElementById('a-phone').value.trim(),
          streetLine1: document.getElementById('a-line1').value.trim(),
          city: document.getElementById('a-city').value.trim(),
          postalCode: document.getElementById('a-postal').value.trim(),
          country: document.getElementById('a-country').value.trim(),
          isDefault: true,
        }),
      });
      addrForm.reset();
      addrForm.style.display = 'none';
      await loadAccountData();
    } catch (err) {
      addrErr.textContent = err.message;
    }
  });

  cardForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    cardErr.textContent = '';
    try {
      await apiJson('/api/account/cards', {
        method: 'POST',
        body: JSON.stringify({
          cardholderName: document.getElementById('c-holder').value.trim(),
          cardNumber: document.getElementById('c-number').value.trim(),
          expMonth: Number(document.getElementById('c-month').value),
          expYear: Number(document.getElementById('c-year').value),
          cvv: document.getElementById('c-cvv').value.trim(),
          isDefault: true,
        }),
      });
      cardForm.reset();
      cardForm.style.display = 'none';
      await loadAccountData();
    } catch (err) {
      cardErr.textContent = err.message;
    }
  });

  async function loadAccountData() {
    const [ordRes, addrRes, cardRes] = await Promise.all([
      apiJson('/api/account/orders'),
      apiJson('/api/account/addresses'),
      apiJson('/api/account/cards'),
    ]);

    // Orders
    ordersListEl.innerHTML = '';
    if (!ordRes.orders.length) {
      ordersListEl.innerHTML = '<p class="admin-hint">No orders yet. Explore any floor in the building to shop!</p>';
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'data-table-wrap';
      wrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Date</th>
              <th>Items</th>
              <th>Delivery</th>
              <th>Payment</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${ordRes.orders
              .map(
                (o) => `
              <tr>
                <td style="font-family:var(--font-mono);font-size:0.78rem;">${esc(o.orderNumber)}</td>
                <td>${esc(formatDate(o.createdAt))}</td>
                <td>${o.items.map((i) => `${esc(i.quantity)}× ${esc(i.name)} (${esc(i.floorLabel)})`).join('<br/>')}</td>
                <td>${esc(o.shippingAddress.recipientName)}<br/><span class="admin-hint">${esc(o.shippingAddress.streetLine1)}, ${esc(o.shippingAddress.city)}</span></td>
                <td>${esc(o.paymentMethod.brand)} •••• ${esc(o.paymentMethod.last4)}</td>
                <td style="font-family:var(--font-mono);">${esc(formatMoney(o.total))}</td>
                <td><span class="status-pill status-${esc(o.status)}">${esc(o.status)}</span></td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
      ordersListEl.appendChild(wrap);
    }

    // Addresses
    addressesListEl.innerHTML = '';
    if (!addrRes.addresses.length) {
      addressesListEl.innerHTML = '<p class="admin-hint">No delivery addresses saved yet.</p>';
    } else {
      addrRes.addresses.forEach((a) => {
        const div = document.createElement('div');
        div.className = 'saved-card-item';
        div.innerHTML = `
          <div>
            <strong>${esc(a.label)} — ${esc(a.recipientName)}</strong>
            <div class="admin-hint">${esc(a.streetLine1)}, ${esc(a.city)} ${esc(a.postalCode)}, ${esc(a.country)} · ${esc(a.phone)}</div>
          </div>
          <button type="button" class="admin-btn admin-btn-sm admin-btn-danger">Delete</button>
        `;
        div.querySelector('button').addEventListener('click', async () => {
          await apiJson(`/api/account/addresses/${a.id}`, { method: 'DELETE' });
          await loadAccountData();
        });
        addressesListEl.appendChild(div);
      });
    }

    // Cards
    cardsListEl.innerHTML = '';
    if (!cardRes.cards.length) {
      cardsListEl.innerHTML = '<p class="admin-hint">No payment cards saved yet.</p>';
    } else {
      cardRes.cards.forEach((c) => {
        const div = document.createElement('div');
        div.className = 'saved-card-item';
        div.innerHTML = `
          <div>
            <strong>${esc(c.brand)} •••• ${esc(c.last4)}</strong>
            <div class="admin-hint">${esc(c.cardholderName)} · Exp ${esc(String(c.expMonth).padStart(2, '0'))}/${esc(c.expYear)}</div>
          </div>
          <button type="button" class="admin-btn admin-btn-sm admin-btn-danger">Delete</button>
        `;
        div.querySelector('button').addEventListener('click', async () => {
          await apiJson(`/api/account/cards/${c.id}`, { method: 'DELETE' });
          await loadAccountData();
        });
        cardsListEl.appendChild(div);
      });
    }
  }

  async function boot() {
    const me = await apiJson('/api/auth/me');
    if (!me.authenticated) {
      guestView.style.display = 'block';
      mainView.style.display = 'none';
      logoutBtn.style.display = 'none';
      userEmailEl.textContent = 'Sign In or Create Account';
      return;
    }

    guestView.style.display = 'none';
    mainView.style.display = 'flex';
    logoutBtn.style.display = 'inline-block';
    userEmailEl.textContent = `${me.user.fullName} · ${me.user.email}`;
    await loadAccountData();
  }

  boot().catch(console.error);
})();
