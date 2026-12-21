(() => {
  'use strict';

  const SUPPORTS_BITMAP = typeof window.createImageBitmap === 'function';
  const SUPPORTS_WEBCODECS = Boolean(
    window.isSecureContext &&
      typeof window.VideoDecoder === 'function' &&
      typeof window.EncodedVideoChunk === 'function'
  );

  const esc = (v) => (window.AtelierShell ? window.AtelierShell.escapeHtml(v) : String(v ?? ''));

  const params = new URLSearchParams(window.location.search);
  const floorId = params.get('floor') || '1';

  const loaderEl = document.getElementById('loader');
  const loaderBar = document.getElementById('loader-bar');
  const loaderText = document.getElementById('loader-text');

  const canvas = document.getElementById('walkthrough-canvas');
  let ctx = null;
  function ensure2DContext() {
    if (!ctx) {
      ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    }
    return ctx;
  }
  const hotspotsLayer = document.getElementById('hotspots-layer');
  const continueBtn = document.getElementById('pause-continue-btn');
  const progressFillEl = document.getElementById('walkthrough-progress-fill');
  const roomPillEl = document.getElementById('walkthrough-room-pill');
  const cartStepperEl = document.getElementById('cart-stepper');
  let lastHudLabel = '';
  let lastModalOpener = null;

  const modalBackdrop = document.getElementById('product-modal-backdrop');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const modalName = document.getElementById('modal-product-name');
  const modalPrice = document.getElementById('modal-product-price');
  const modalMetaList = document.getElementById('modal-meta-list');
  const modalDesc = document.getElementById('modal-product-desc');
  const modalCartBtn = document.getElementById('modal-cart-btn');

  // Auth modal elements
  const authBackdrop = document.getElementById('auth-modal-backdrop');
  const authCloseBtn = document.getElementById('auth-close-btn');
  const authModalTitle = document.getElementById('auth-modal-title');
  const authTabBtns = document.querySelectorAll('[data-auth-tab]');
  const authRegForm = document.getElementById('auth-register-form');
  const authLoginForm = document.getElementById('auth-login-form');
  const authRegErr = document.getElementById('auth-reg-error');
  const authLoginErr = document.getElementById('auth-login-error');

  // Cart & Checkout overlay elements
  const cartOverlay = document.getElementById('cart-review-overlay');
  const cartOverlayTitle = document.getElementById('cart-overlay-title');
  const cartCountEl = document.getElementById('cart-review-count');
  const cartItemsList = document.getElementById('cart-items-list');
  const cartTotalVal = document.getElementById('cart-total-val');
  const proceedCheckoutBtn = document.getElementById('proceed-checkout-btn');
  const cartAccountLink = document.getElementById('cart-account-link');
  const cartReplayBtn = document.getElementById('cart-replay-btn');

  const cartStepReview = document.getElementById('cart-step-review');
  const cartStepCheckout = document.getElementById('cart-step-checkout');
  const cartStepConfirmed = document.getElementById('cart-step-confirmed');

  const checkoutAddressList = document.getElementById('checkout-address-list');
  const toggleAddAddressBtn = document.getElementById('toggle-add-address-btn');
  const addAddressForm = document.getElementById('checkout-add-address-form');
  const addrErrorEl = document.getElementById('addr-error');

  const checkoutCardList = document.getElementById('checkout-card-list');
  const toggleAddCardBtn = document.getElementById('toggle-add-card-btn');
  const addCardForm = document.getElementById('checkout-add-card-form');
  const cardErrorEl = document.getElementById('card-error');

  const checkoutErrorEl = document.getElementById('checkout-error');
  const checkoutTotalVal = document.getElementById('checkout-total-val');
  const checkoutBackBtn = document.getElementById('checkout-back-btn');
  const placeOrderBtn = document.getElementById('place-order-btn');

  const confirmOrderNum = document.getElementById('confirm-order-number');
  const confirmOrderSummary = document.getElementById('confirm-order-summary');
  const confirmReplayBtn = document.getElementById('confirm-replay-btn');

  // Auth & PostgreSQL Cart/Checkout State
  let currentUser = null;
  let serverCart = { items: [], totalCount: 0, subtotal: 0 };
  let savedAddresses = [];
  let savedCards = [];
  let selectedAddressId = null;
  let selectedCardId = null;
  let authOpen = false;
  let pendingAfterAuth = null; // callback run immediately once signed in/registered

  // ---------------------------------------------------------------------------
  // STATE
  // ---------------------------------------------------------------------------
  let floorConfig = null;
  let floorMode = 'video'; // 'photos' | 'video'
  let hotspotsByStop = new Map();
  let pauseStops = []; // [{ id: number, progress: number }]
  const passedStops = new Set();

  // Virtual scroll timeline (0.0 -> 1.0) with 2-stage C1-smooth camera damping
  const MOTION_FEEL_PRESETS = {
    architectural_flow: { pxPerRoom: 620, stage1: 11.5, stage2: 8.2 },
    gallery_calm: { pxPerRoom: 800, stage1: 8.5, stage2: 5.8 },
    cinema_dolly: { pxPerRoom: 690, stage1: 9.6, stage2: 6.4 },
    snappy_editorial: { pxPerRoom: 480, stage1: 15.0, stage2: 11.5 },
  };
  let targetProgress = 0;
  let midProgress = 0;
  let currentProgress = 0;
  let virtualDistancePx = 3200;
  let stage1Damping = MOTION_FEEL_PRESETS.architectural_flow.stage1;
  let stage2Damping = MOTION_FEEL_PRESETS.architectural_flow.stage2;
  let liveVelocity = 0;
  let panX = 0.5; // Horizontal look-around (0..1) on portrait mobile viewports

  // Magnetic pause & modal state
  let lockingStop = null;
  let pausedStop = null;
  let pauseEnteredAt = 0;
  let pauseScrollAccum = 0;
  const PAUSE_CATCH_MS = 260;
  const PAUSE_SCROLL_RELEASE_PX = 120;
  let modalOpen = false;
  let modalViewedDuringPause = false;
  let activeProduct = null;
  let cartVisible = false;
  let lastTimestamp = performance.now();

  // Mode A: Real-time 60/120fps WebGL2 (or Canvas 2D fallback) photo walkthrough state
  let photoGL = null;
  let activeGLCrop = null;
  let photoRoomCount = 0;
  let photoBitmaps = []; // [{ bitmap, focal }] (kept only for Canvas 2D fallback)
  let activePhotoTransform = { sx: 0, sy: 0, sw: 1600, sh: 900, iw: 1600, ih: 900 };
  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerX = 0;
  let pointerY = 0;

  // Mode B1: Hardware-accelerated WebCodecs All-Intra MP4 player
  let webcodecsPlayer = null;
  // Mode B2: Automatic Sliding-Window ImageBitmap fallback
  let videoSeq = null;
  let lastDrawnVideoIndex = -1;

  // ---------------------------------------------------------------------------
  // UTILITIES
  // ---------------------------------------------------------------------------
  function padFrame(n) {
    return String(n).padStart(4, '0');
  }

  function formatPrice(val) {
    const num = Number(val);
    if (Number.isNaN(num)) return String(val || '');
    return '$' + num.toLocaleString('en-US');
  }

  function smoothstep(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  // ---------------------------------------------------------------------------
  // ZERO-DEPENDENCY ISO-BMFF (MP4) ALL-INTRA DEMUXER + WEBCODECS DECODER
  // ---------------------------------------------------------------------------
  function parseAllIntraMp4(buffer) {
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);

    function readType(offset) {
      return String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3]
      );
    }

    function findBoxes(start, end, targetType) {
      const results = [];
      let pos = start;
      while (pos + 8 <= end) {
        let size = view.getUint32(pos);
        const type = readType(pos + 4);
        let headerLen = 8;
        if (size === 1 && pos + 16 <= end) {
          const hi = view.getUint32(pos + 8);
          const lo = view.getUint32(pos + 12);
          size = hi * 4294967296 + lo;
          headerLen = 16;
        } else if (size === 0) {
          size = end - pos;
        }
        if (size < headerLen || pos + size > end) break;
        if (type === targetType) {
          results.push({ start: pos, dataStart: pos + headerLen, end: pos + size });
        }
        pos += size;
      }
      return results;
    }

    const moov = findBoxes(0, bytes.length, 'moov')[0];
    if (!moov) throw new Error('MP4 moov box not found');

    const traks = findBoxes(moov.dataStart, moov.end, 'trak');
    let stbl = null;
    let timescale = 24000;

    for (const trak of traks) {
      const mdia = findBoxes(trak.dataStart, trak.end, 'mdia')[0];
      if (!mdia) continue;
      const minf = findBoxes(mdia.dataStart, mdia.end, 'minf')[0];
      if (!minf) continue;
      const candidateStbl = findBoxes(minf.dataStart, minf.end, 'stbl')[0];
      if (!candidateStbl) continue;
      const stsd = findBoxes(candidateStbl.dataStart, candidateStbl.end, 'stsd')[0];
      if (!stsd) continue;
      const avc1 = findBoxes(stsd.dataStart + 8, stsd.end, 'avc1')[0];
      if (avc1) {
        stbl = candidateStbl;
        const mdhd = findBoxes(mdia.dataStart, mdia.end, 'mdhd')[0];
        if (mdhd) {
          const ver = bytes[mdhd.dataStart];
          timescale = view.getUint32(mdhd.dataStart + (ver === 1 ? 20 : 12)) || 24000;
        }
        break;
      }
    }

    if (!stbl) throw new Error('No H.264 (avc1) video track found in MP4');

    const stsd = findBoxes(stbl.dataStart, stbl.end, 'stsd')[0];
    const avc1 = findBoxes(stsd.dataStart + 8, stsd.end, 'avc1')[0];
    const width = view.getUint16(avc1.dataStart + 24);
    const height = view.getUint16(avc1.dataStart + 26);

    // VisualSampleEntry has 78 bytes of fixed fields before child boxes (avcC)
    const avcC = findBoxes(avc1.dataStart + 78, avc1.end, 'avcC')[0];
    if (!avcC) throw new Error('MP4 avcC box not found');
    const description = bytes.slice(avcC.dataStart, avcC.end);
    const hex = (b) => b.toString(16).padStart(2, '0');
    const codec = `avc1.${hex(description[1])}${hex(description[2])}${hex(description[3])}`;

    // Sample sizes (stsz)
    const stsz = findBoxes(stbl.dataStart, stbl.end, 'stsz')[0];
    if (!stsz) throw new Error('MP4 stsz box not found');
    const fixedSize = view.getUint32(stsz.dataStart + 4);
    const sampleCount = view.getUint32(stsz.dataStart + 8);
    const sizes = new Uint32Array(sampleCount);
    if (fixedSize !== 0) {
      sizes.fill(fixedSize);
    } else {
      for (let i = 0; i < sampleCount; i++) {
        sizes[i] = view.getUint32(stsz.dataStart + 12 + i * 4);
      }
    }

    // Chunk offsets (stco or co64)
    const chunkOffsets = [];
    const stco = findBoxes(stbl.dataStart, stbl.end, 'stco')[0];
    const co64 = findBoxes(stbl.dataStart, stbl.end, 'co64')[0];
    if (stco) {
      const count = view.getUint32(stco.dataStart + 4);
      for (let i = 0; i < count; i++) {
        chunkOffsets.push(view.getUint32(stco.dataStart + 8 + i * 4));
      }
    } else if (co64) {
      const count = view.getUint32(co64.dataStart + 4);
      for (let i = 0; i < count; i++) {
        const hi = view.getUint32(co64.dataStart + 8 + i * 8);
        const lo = view.getUint32(co64.dataStart + 12 + i * 8);
        chunkOffsets.push(hi * 4294967296 + lo);
      }
    } else {
      throw new Error('MP4 stco/co64 box not found');
    }

    // Sample-to-chunk mapping (stsc)
    const stsc = findBoxes(stbl.dataStart, stbl.end, 'stsc')[0];
    if (!stsc) throw new Error('MP4 stsc box not found');
    const stscCount = view.getUint32(stsc.dataStart + 4);
    const stscEntries = [];
    for (let i = 0; i < stscCount; i++) {
      const base = stsc.dataStart + 8 + i * 12;
      stscEntries.push({
        firstChunk: view.getUint32(base),
        samplesPerChunk: view.getUint32(base + 4),
      });
    }

    // Reconstruct exact O(1) byte offset & size table for every keyframe
    const samples = new Array(sampleCount);
    let sampleIdx = 0;
    const frameDurUs = Math.round(1e6 / 24);

    for (let chunkIdx = 0; chunkIdx < chunkOffsets.length && sampleIdx < sampleCount; chunkIdx++) {
      const chunkNum = chunkIdx + 1;
      let spc = stscEntries[0].samplesPerChunk;
      for (let e = 0; e < stscEntries.length; e++) {
        if (stscEntries[e].firstChunk <= chunkNum) spc = stscEntries[e].samplesPerChunk;
        else break;
      }

      let offset = chunkOffsets[chunkIdx];
      for (let s = 0; s < spc && sampleIdx < sampleCount; s++) {
        const size = sizes[sampleIdx];
        samples[sampleIdx] = {
          offset,
          size,
          timestamp: sampleIdx * frameDurUs,
          duration: frameDurUs,
        };
        offset += size;
        sampleIdx += 1;
      }
    }

    return { bytes, codec, description, width, height, timescale, samples };
  }

  class WebCodecsMp4Player {
    constructor(parsed, onDrawFrame) {
      this.parsed = parsed;
      this.onDrawFrame = onDrawFrame;
      this.frameCount = parsed.samples.length;
      this.lastSubmittedIdx = -1;
      this.pendingIdx = -1;
      this.decoder = null;
      this.ready = false;
    }

    async init() {
      const config = {
        codec: this.parsed.codec,
        description: this.parsed.description,
        codedWidth: this.parsed.width,
        codedHeight: this.parsed.height,
        hardwareAcceleration: 'prefer-hardware',
        optimizeForLatency: true,
      };

      const support = await VideoDecoder.isConfigSupported(config);
      if (!support.supported) {
        throw new Error(`WebCodecs codec unsupported: ${this.parsed.codec}`);
      }

      this.decoder = new VideoDecoder({
        output: (videoFrame) => {
          this.onDrawFrame(videoFrame);
          videoFrame.close(); // Immediate GPU VRAM release!
          if (this.pendingIdx !== -1 && this.pendingIdx !== this.lastSubmittedIdx) {
            const next = this.pendingIdx;
            this.pendingIdx = -1;
            this.requestFrame(next);
          }
        },
        error: (err) => {
          console.warn('WebCodecs decoder error:', err);
        },
      });

      this.decoder.configure(config);
      this.ready = true;
    }

    requestFrame(frameNum) {
      if (!this.ready || !this.decoder || this.decoder.state !== 'configured') return;
      const idx = Math.max(0, Math.min(this.frameCount - 1, frameNum - 1));
      if (idx === this.lastSubmittedIdx) return;

      // Backpressure hygiene: never build a backlog during rapid wheel flicks
      if (this.decoder.decodeQueueSize >= 2) {
        this.pendingIdx = frameNum;
        return;
      }

      const sample = this.parsed.samples[idx];
      if (!sample) return;
      this.lastSubmittedIdx = idx;

      const chunk = new EncodedVideoChunk({
        type: 'key',
        timestamp: sample.timestamp,
        duration: sample.duration,
        data: this.parsed.bytes.subarray(sample.offset, sample.offset + sample.size),
      });
      this.decoder.decode(chunk);
    }

    dispose() {
      this.ready = false;
      if (this.decoder && this.decoder.state !== 'closed') {
        try {
          this.decoder.close();
        } catch {
          // ignore
        }
      }
      this.decoder = null;
    }
  }

  async function fetchArrayBufferWithProgress(url, onProgress) {
    const resp = await fetch(url, { cache: 'force-cache' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
    const total = parseInt(resp.headers.get('Content-Length') || '0', 10);

    if (!resp.body || !total) {
      const buf = await resp.arrayBuffer();
      if (onProgress) onProgress(100);
      return buf;
    }

    const reader = resp.body.getReader();
    const chunks = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      if (onProgress) onProgress((received / total) * 100);
    }

    const merged = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return merged.buffer;
  }

  // ---------------------------------------------------------------------------
  // SLIDING-WINDOW IMAGEBITMAP CACHE (AUTOMATIC FALLBACK FOR VIDEO FLOORS)
  // ---------------------------------------------------------------------------
  class VideoSequenceCache {
    constructor(frameDir, frameCount, windowRadius = 9) {
      this.frameDir = frameDir;
      this.frameCount = frameCount;
      this.windowRadius = windowRadius;
      this.cache = new Map();
      this.pending = new Map();
      this.prefetchedUrls = new Set();
    }

    urlFor(frameNum) {
      return `${this.frameDir}/frame_${padFrame(frameNum)}.webp`;
    }

    async decodeFrame(frameNum) {
      const url = this.urlFor(frameNum);
      if (SUPPORTS_BITMAP) {
        const resp = await fetch(url, { cache: 'force-cache' });
        if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
        const blob = await resp.blob();
        return await createImageBitmap(blob);
      }
      return await new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
      });
    }

    ensureWindow(centerFrame, onCenterReady) {
      const center = Math.max(1, Math.min(this.frameCount, centerFrame));
      const start = Math.max(1, center - this.windowRadius);
      const end = Math.min(this.frameCount, center + this.windowRadius);

      for (const [idx, bmp] of this.cache.entries()) {
        if (idx < start || idx > end) {
          if (bmp && typeof bmp.close === 'function') bmp.close();
          this.cache.delete(idx);
        }
      }

      const indices = [];
      for (let i = start; i <= end; i++) indices.push(i);
      indices.sort((a, b) => Math.abs(a - center) - Math.abs(b - center));

      for (const idx of indices) {
        if (this.cache.has(idx) || this.pending.has(idx)) continue;
        const p = this.decodeFrame(idx)
          .then((bmp) => {
            this.pending.delete(idx);
            if (Math.abs(idx - center) <= this.windowRadius + 4) {
              this.cache.set(idx, bmp);
              if (idx === center && onCenterReady) onCenterReady(idx);
            } else if (bmp && typeof bmp.close === 'function') {
              bmp.close();
            }
          })
          .catch(() => {
            this.pending.delete(idx);
          });
        this.pending.set(idx, p);
      }
    }

    getNearest(frameNum) {
      if (this.cache.has(frameNum)) return this.cache.get(frameNum);
      for (let offset = 1; offset <= this.windowRadius + 4; offset++) {
        if (this.cache.has(frameNum - offset)) return this.cache.get(frameNum - offset);
        if (this.cache.has(frameNum + offset)) return this.cache.get(frameNum + offset);
      }
      return null;
    }

    async preloadInitial(count, onProgress) {
      const target = Math.min(count, this.frameCount);
      let done = 0;
      const tasks = [];
      for (let i = 1; i <= target; i++) {
        tasks.push(
          this.decodeFrame(i)
            .then((bmp) => {
              this.cache.set(i, bmp);
              done += 1;
              if (onProgress) onProgress(done, target);
            })
            .catch(() => {
              done += 1;
              if (onProgress) onProgress(done, target);
            })
        );
      }
      await Promise.all(tasks);
    }

    warmHttpCacheInBackground(startFrom) {
      let cursor = startFrom;
      const concurrency = 4;
      const worker = async () => {
        while (cursor <= this.frameCount) {
          const idx = cursor;
          cursor += 1;
          const url = this.urlFor(idx);
          if (this.prefetchedUrls.has(url)) continue;
          this.prefetchedUrls.add(url);
          try {
            const resp = await fetch(url, { cache: 'force-cache' });
            await resp.arrayBuffer();
          } catch {
            // ignore
          }
        }
      };
      for (let i = 0; i < concurrency; i++) worker();
    }

    disposeAll() {
      for (const bmp of this.cache.values()) {
        if (bmp && typeof bmp.close === 'function') bmp.close();
      }
      this.cache.clear();
    }
  }

  // ---------------------------------------------------------------------------
  // AUTH, POSTGRESQL CART & ONLINE CHECKOUT
  // ---------------------------------------------------------------------------
  async function apiJson(url, options = {}) {
    const resp = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const err = new Error(data.error || `Request failed (${resp.status})`);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  async function refreshAuthAndCart() {
    try {
      const me = await apiJson('/api/auth/me');
      currentUser = me.authenticated ? me.user : null;
      if (currentUser) {
        const res = await apiJson('/api/cart');
        serverCart = res.cart;
      } else {
        serverCart = { items: [], totalCount: 0, subtotal: 0 };
      }
    } catch {
      currentUser = null;
      serverCart = { items: [], totalCount: 0, subtotal: 0 };
    }
  }

  function switchAuthTab(tab) {
    authTabBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.authTab === tab));
    authRegForm.style.display = tab === 'register' ? 'flex' : 'none';
    authLoginForm.style.display = tab === 'login' ? 'flex' : 'none';
    authModalTitle.textContent = tab === 'register' ? 'Sign Up to Shop' : 'Log In to Shop';
    authRegErr.textContent = '';
    authLoginErr.textContent = '';
  }

  function openAuthModal(defaultTab = 'register', onSuccess = null) {
    pendingAfterAuth = onSuccess;
    authOpen = true;
    switchAuthTab(defaultTab);
    authBackdrop.classList.add('is-open');
  }

  function closeAuthModal() {
    authOpen = false;
    authBackdrop.classList.remove('is-open');
  }

  authTabBtns.forEach((btn) => btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab)));
  authCloseBtn.addEventListener('click', () => {
    pendingAfterAuth = null;
    closeAuthModal();
  });
  authBackdrop.addEventListener('click', (e) => {
    if (e.target === authBackdrop) {
      pendingAfterAuth = null;
      closeAuthModal();
    }
  });

  async function handleAuthSuccess(user) {
    currentUser = user;
    const res = await apiJson('/api/cart');
    serverCart = res.cart;
    const cb = pendingAfterAuth;
    pendingAfterAuth = null;
    closeAuthModal();
    if (typeof cb === 'function') {
      await cb();
    }
    if (cartVisible) {
      renderCartReview();
    }
  }

  authRegForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    authRegErr.textContent = '';
    try {
      const data = await apiJson('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: document.getElementById('reg-name').value.trim(),
          email: document.getElementById('reg-email').value.trim(),
          phone: document.getElementById('reg-phone').value.trim(),
          password: document.getElementById('reg-password').value,
        }),
      });
      await handleAuthSuccess(data.user);
    } catch (err) {
      authRegErr.textContent = err.message;
    }
  });

  authLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    authLoginErr.textContent = '';
    try {
      const data = await apiJson('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('login-email').value.trim(),
          password: document.getElementById('login-password').value,
        }),
      });
      await handleAuthSuccess(data.user);
    } catch (err) {
      authLoginErr.textContent = err.message;
    }
  });

  async function addToCart(item) {
    const res = await apiJson('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ furnitureId: item.id, quantity: 1 }),
    });
    serverCart = res.cart;
    if (cartVisible) renderCartReview();
  }

  async function updateCartQty(furnitureId, nextQty) {
    try {
      const res = await apiJson(`/api/cart/items/${encodeURIComponent(furnitureId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity: nextQty }),
      });
      serverCart = res.cart;
      renderCartReview();
    } catch (err) {
      console.error(err);
    }
  }

  function showCartStep(step) {
    cartStepReview.style.display = step === 'review' ? 'flex' : 'none';
    cartStepCheckout.style.display = step === 'checkout' ? 'flex' : 'none';
    cartStepConfirmed.style.display = step === 'confirmed' ? 'flex' : 'none';
    if (step === 'review') cartOverlayTitle.textContent = 'Your Cart';
    else if (step === 'checkout') cartOverlayTitle.textContent = 'Online Checkout';
    else cartOverlayTitle.textContent = 'Thank You';
    if (cartStepperEl) {
      const order = ['review', 'checkout', 'confirmed'];
      const curIdx = order.indexOf(step);
      cartStepperEl.querySelectorAll('.cart-step-pill').forEach((pill) => {
        const idx = order.indexOf(pill.dataset.step);
        pill.classList.toggle('is-active', idx === curIdx);
        pill.classList.toggle('is-done', idx >= 0 && idx < curIdx);
      });
    }
  }

  function renderCartReview() {
    showCartStep('review');
    cartItemsList.innerHTML = '';

    if (!currentUser) {
      cartCountEl.textContent = 'Guest';
      cartTotalVal.textContent = '$0';
      cartAccountLink.style.display = 'none';
      proceedCheckoutBtn.textContent = 'Sign Up / Log In';
      proceedCheckoutBtn.disabled = false;

      const empty = document.createElement('div');
      empty.className = 'cart-empty';
      empty.textContent = 'Sign up or log in to add furniture to your cart and place orders.';
      cartItemsList.appendChild(empty);
      return;
    }

    cartAccountLink.style.display = 'inline-block';
    const items = serverCart.items || [];
    cartCountEl.textContent = `${serverCart.totalCount} ${serverCart.totalCount === 1 ? 'item' : 'items'}`;
    cartTotalVal.textContent = formatPrice(serverCart.subtotal);
    checkoutTotalVal.textContent = formatPrice(serverCart.subtotal);

    proceedCheckoutBtn.textContent = 'Proceed to Checkout';
    proceedCheckoutBtn.disabled = items.length === 0;

    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'cart-empty';
      empty.textContent =
        'No furniture items selected yet. Scroll back up and click a glowing glass hotspot to add pieces to your cart.';
      cartItemsList.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'cart-item-row';

      const info = document.createElement('div');
      info.className = 'cart-item-info';

      const name = document.createElement('div');
      name.className = 'cart-item-name';
      name.textContent = item.name;

      const sub = document.createElement('div');
      sub.className = 'cart-item-sub';
      sub.textContent = `${item.floorLabel} · ${formatPrice(item.unitPrice)} each`;

      info.appendChild(name);
      info.appendChild(sub);

      const controls = document.createElement('div');
      controls.className = 'cart-item-controls';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'cart-qty-btn';
      minusBtn.textContent = '−';
      minusBtn.setAttribute('aria-label', `Remove one ${item.name}`);
      minusBtn.addEventListener('click', () => updateCartQty(item.furnitureId, item.quantity - 1));

      const qtySpan = document.createElement('span');
      qtySpan.textContent = String(item.quantity);

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'cart-qty-btn';
      plusBtn.textContent = '+';
      plusBtn.setAttribute('aria-label', `Add one ${item.name}`);
      plusBtn.addEventListener('click', () => updateCartQty(item.furnitureId, item.quantity + 1));

      const price = document.createElement('div');
      price.className = 'cart-item-price';
      price.textContent = formatPrice(item.lineTotal);

      controls.appendChild(minusBtn);
      controls.appendChild(qtySpan);
      controls.appendChild(plusBtn);
      controls.appendChild(price);

      row.appendChild(info);
      row.appendChild(controls);
      cartItemsList.appendChild(row);
    });
  }

  function renderCheckoutSelectors() {
    // Delivery Addresses
    checkoutAddressList.innerHTML = '';
    if (savedAddresses.length === 0) {
      addAddressForm.style.display = 'flex';
      selectedAddressId = null;
    } else {
      if (!savedAddresses.some((a) => a.id === selectedAddressId)) {
        selectedAddressId = savedAddresses[0].id;
      }
      savedAddresses.forEach((a) => {
        const card = document.createElement('label');
        card.className = `selectable-card${a.id === selectedAddressId ? ' is-selected' : ''}`;
        card.innerHTML = `
          <input type="radio" name="checkout-addr" value="${esc(a.id)}" ${a.id === selectedAddressId ? 'checked' : ''} />
          <div>
            <div class="selectable-card-title">${esc(a.label)} — ${esc(a.recipientName)}</div>
            <div class="selectable-card-sub">${esc(a.streetLine1)}, ${esc(a.city)}${a.stateRegion ? ', ' + esc(a.stateRegion) : ''} ${esc(a.postalCode)} · ${esc(a.country)} · ${esc(a.phone)}</div>
          </div>
        `;
        card.querySelector('input').addEventListener('change', () => {
          selectedAddressId = a.id;
          renderCheckoutSelectors();
        });
        checkoutAddressList.appendChild(card);
      });
    }

    // Payment Cards
    checkoutCardList.innerHTML = '';
    if (savedCards.length === 0) {
      addCardForm.style.display = 'flex';
      selectedCardId = null;
    } else {
      if (!savedCards.some((c) => c.id === selectedCardId)) {
        selectedCardId = savedCards[0].id;
      }
      savedCards.forEach((c) => {
        const card = document.createElement('label');
        card.className = `selectable-card${c.id === selectedCardId ? ' is-selected' : ''}`;
        const exp = `${String(c.expMonth).padStart(2, '0')}/${c.expYear}`;
        card.innerHTML = `
          <input type="radio" name="checkout-card" value="${esc(c.id)}" ${c.id === selectedCardId ? 'checked' : ''} />
          <div>
            <div class="selectable-card-title">${esc(c.brand)} •••• ${esc(c.last4)}</div>
            <div class="selectable-card-sub">${esc(c.cardholderName)} · Expires ${esc(exp)}</div>
          </div>
        `;
        card.querySelector('input').addEventListener('change', () => {
          selectedCardId = c.id;
          renderCheckoutSelectors();
        });
        checkoutCardList.appendChild(card);
      });
    }
  }

  async function openCheckoutStep() {
    checkoutErrorEl.textContent = '';
    const [addrRes, cardRes] = await Promise.all([
      apiJson('/api/account/addresses'),
      apiJson('/api/account/cards'),
    ]);
    savedAddresses = addrRes.addresses || [];
    savedCards = cardRes.cards || [];
    addAddressForm.style.display = savedAddresses.length === 0 ? 'flex' : 'none';
    addCardForm.style.display = savedCards.length === 0 ? 'flex' : 'none';
    checkoutTotalVal.textContent = formatPrice(serverCart.subtotal);
    renderCheckoutSelectors();
    showCartStep('checkout');
  }

  proceedCheckoutBtn.addEventListener('click', () => {
    if (!currentUser) {
      openAuthModal('register', () => renderCartReview());
      return;
    }
    if (!serverCart.items.length) return;
    openCheckoutStep().catch((err) => {
      console.error(err);
    });
  });

  checkoutBackBtn.addEventListener('click', () => renderCartReview());

  toggleAddAddressBtn.addEventListener('click', () => {
    addAddressForm.style.display = addAddressForm.style.display === 'none' ? 'flex' : 'none';
    addrErrorEl.textContent = '';
  });

  toggleAddCardBtn.addEventListener('click', () => {
    addCardForm.style.display = addCardForm.style.display === 'none' ? 'flex' : 'none';
    cardErrorEl.textContent = '';
  });

  addAddressForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    addrErrorEl.textContent = '';
    try {
      const res = await apiJson('/api/account/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: document.getElementById('addr-label').value.trim(),
          recipientName: document.getElementById('addr-recipient').value.trim(),
          phone: document.getElementById('addr-phone').value.trim(),
          streetLine1: document.getElementById('addr-line1').value.trim(),
          city: document.getElementById('addr-city').value.trim(),
          stateRegion: document.getElementById('addr-state').value.trim(),
          postalCode: document.getElementById('addr-postal').value.trim(),
          country: document.getElementById('addr-country').value.trim(),
          deliveryNotes: document.getElementById('addr-notes').value.trim(),
          isDefault: true,
        }),
      });
      savedAddresses = res.addresses || [];
      selectedAddressId = res.address.id;
      addAddressForm.reset();
      document.getElementById('addr-label').value = 'Home';
      addAddressForm.style.display = 'none';
      renderCheckoutSelectors();
    } catch (err) {
      addrErrorEl.textContent = err.message;
    }
  });

  addCardForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    cardErrorEl.textContent = '';
    try {
      const res = await apiJson('/api/account/cards', {
        method: 'POST',
        body: JSON.stringify({
          cardholderName: document.getElementById('card-holder').value.trim(),
          cardNumber: document.getElementById('card-number').value.trim(),
          expMonth: Number(document.getElementById('card-exp-month').value),
          expYear: Number(document.getElementById('card-exp-year').value),
          cvv: document.getElementById('card-cvv').value.trim(),
          isDefault: true,
        }),
      });
      savedCards = res.cards || [];
      selectedCardId = res.card.id;
      addCardForm.reset();
      addCardForm.style.display = 'none';
      renderCheckoutSelectors();
    } catch (err) {
      cardErrorEl.textContent = err.message;
    }
  });

  placeOrderBtn.addEventListener('click', async () => {
    checkoutErrorEl.textContent = '';
    if (!selectedAddressId) {
      checkoutErrorEl.textContent = 'Please add and select a delivery address first.';
      return;
    }
    if (!selectedCardId) {
      checkoutErrorEl.textContent = 'Please add and select a payment card first.';
      return;
    }
    placeOrderBtn.disabled = true;
    placeOrderBtn.textContent = 'Processing...';
    try {
      const res = await apiJson('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({ addressId: selectedAddressId, paymentMethodId: selectedCardId }),
      });
      serverCart = { items: [], totalCount: 0, subtotal: 0 };
      const order = res.order;
      confirmOrderNum.textContent = `${order.orderNumber} · ${formatPrice(order.total)}`;
      confirmOrderSummary.textContent = `Paid with ${order.paymentMethod.brand} •••• ${order.paymentMethod.last4}. Delivering to ${order.shippingAddress.recipientName}, ${order.shippingAddress.streetLine1}, ${order.shippingAddress.city}.`;
      cartCountEl.textContent = 'Paid ✓';
      showCartStep('confirmed');
    } catch (err) {
      checkoutErrorEl.textContent = err.message;
    } finally {
      placeOrderBtn.disabled = false;
      placeOrderBtn.textContent = 'Pay & Place Order';
    }
  });

  // ---------------------------------------------------------------------------
  // CANVAS PROJECTION & RENDERING
  // ---------------------------------------------------------------------------
  function getCanvasViewportBox() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cw = canvas.width || 1280;
    const ch = canvas.height || 720;
    const scale = Math.max(vw / cw, vh / ch);
    const dw = cw * scale;
    const dh = ch * scale;
    const dx = dw > vw ? (vw - dw) * panX : (vw - dw) * 0.5;
    const dy = (vh - dh) * 0.5;
    return { dx, dy, dw, dh };
  }

  function applyHorizontalPan(deltaX) {
    const vw = window.innerWidth;
    if (floorMode === 'photos' && photoGL && activeGLCrop) {
      const overflowX = activeGLCrop.visW < 0.999 ? vw / activeGLCrop.visW - vw : 0;
      if (overflowX <= 4) return;
      panX = clamp01(panX - deltaX / overflowX);
      renderPhotosFrame(currentProgress);
      repositionActiveHotspots();
      return;
    }

    const box = getCanvasViewportBox();
    const overflowX = box.dw - vw;
    if (overflowX <= 4) return;
    panX = clamp01(panX - deltaX / overflowX);
    canvas.style.objectPosition = `${(panX * 100).toFixed(2)}% 50%`;
    repositionActiveHotspots();
  }

  function projectHotspotToScreen(xPercent, yPercent) {
    if (floorMode === 'photos' && photoGL && activeGLCrop) {
      const hx = xPercent / 100;
      const hy = yPercent / 100;
      const coverX = (hx - activeGLCrop.originX) / activeGLCrop.size;
      const coverY = (hy - activeGLCrop.originY) / activeGLCrop.size;
      return {
        x: ((coverX - activeGLCrop.offX) / activeGLCrop.visW) * activeGLCrop.vw,
        y: ((coverY - activeGLCrop.offY) / activeGLCrop.visH) * activeGLCrop.vh,
      };
    }

    const box = getCanvasViewportBox();

    if (floorMode === 'photos') {
      const { sx, sy, sw, sh, iw, ih } = activePhotoTransform;
      const imgX = (xPercent / 100) * iw;
      const imgY = (yPercent / 100) * ih;
      const normX = (imgX - sx) / sw;
      const normY = (imgY - sy) / sh;
      return { x: box.dx + normX * box.dw, y: box.dy + normY * box.dh };
    }

    return {
      x: box.dx + (xPercent / 100) * box.dw,
      y: box.dy + (yPercent / 100) * box.dh,
    };
  }

  function repositionActiveHotspots() {
    hotspotsLayer.querySelectorAll('.hotspot-btn').forEach((btn) => {
      const pos = projectHotspotToScreen(parseFloat(btn.dataset.x), parseFloat(btn.dataset.y));
      btn.style.left = `${pos.x}px`;
      btn.style.top = `${pos.y}px`;
    });
  }

  function computePhotoCrop(bitmap, scale, focal) {
    const iw = bitmap.width;
    const ih = bitmap.height;
    const sw = iw / scale;
    const sh = ih / scale;
    const fx = focal[0] ?? 0.5;
    const fy = focal[1] ?? 0.5;
    const cx = iw * 0.5 + (fx - 0.5) * (iw - sw);
    const cy = ih * 0.5 + (fy - 0.5) * (ih - sh);
    const sx = Math.max(0, Math.min(iw - sw, cx - sw * 0.5));
    const sy = Math.max(0, Math.min(ih - sh, cy - sh * 0.5));
    return { sx, sy, sw, sh, iw, ih };
  }

  function renderPhotosFrame(progress) {
    if (photoGL) {
      activeGLCrop = photoGL.render(progress, panX, pointerX, pointerY, liveVelocity);
      return;
    }

    const n = photoBitmaps.length;
    if (n === 0) return;

    const c2d = ensure2DContext();
    const cw = canvas.width;
    const ch = canvas.height;
    const seg = progress * n;
    const roomIdx = Math.min(n - 1, Math.floor(seg));
    const local = roomIdx === n - 1 ? clamp01(seg - roomIdx) : seg - roomIdx;

    const curr = photoBitmaps[roomIdx];
    const TRANSITION_START = 0.72;

    c2d.globalAlpha = 1;
    c2d.fillStyle = '#12110f';
    c2d.fillRect(0, 0, cw, ch);

    if (roomIdx < n - 1 && local >= TRANSITION_START) {
      const t = (local - TRANSITION_START) / (1 - TRANSITION_START);
      const alpha = smoothstep(t);
      const outScale = 1.11 + 0.14 * alpha;
      const inScale = 1.05 - 0.025 * alpha;

      const outCrop = computePhotoCrop(curr.bitmap, outScale, curr.focal);
      c2d.drawImage(curr.bitmap, outCrop.sx, outCrop.sy, outCrop.sw, outCrop.sh, 0, 0, cw, ch);

      const next = photoBitmaps[roomIdx + 1];
      const inCrop = computePhotoCrop(next.bitmap, inScale, next.focal);
      c2d.globalAlpha = alpha;
      c2d.drawImage(next.bitmap, inCrop.sx, inCrop.sy, inCrop.sw, inCrop.sh, 0, 0, cw, ch);
      c2d.globalAlpha = 1;

      activePhotoTransform = alpha > 0.5 ? inCrop : outCrop;
    } else {
      const eased = smoothstep(local / TRANSITION_START);
      const scale = 1.025 + 0.085 * eased;
      const crop = computePhotoCrop(curr.bitmap, scale, curr.focal);
      c2d.drawImage(curr.bitmap, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, cw, ch);
      activePhotoTransform = crop;
    }
  }

  function renderVideoFrame(progress) {
    const total = webcodecsPlayer ? webcodecsPlayer.frameCount : floorConfig.frameCount;
    const frameNum = Math.max(1, Math.min(total, Math.round(1 + progress * (total - 1))));

    if (webcodecsPlayer && webcodecsPlayer.ready) {
      webcodecsPlayer.requestFrame(frameNum);
      return;
    }

    if (!videoSeq) return;
    videoSeq.ensureWindow(frameNum, (readyIdx) => {
      const curTarget = Math.round(1 + currentProgress * (total - 1));
      if (readyIdx === curTarget) lastDrawnVideoIndex = -1;
    });

    if (frameNum === lastDrawnVideoIndex) return;
    const bmp = videoSeq.getNearest(frameNum);
    if (!bmp) return;

    ensure2DContext().drawImage(bmp, 0, 0, canvas.width, canvas.height);
    if (videoSeq.cache.has(frameNum)) lastDrawnVideoIndex = frameNum;
  }

  // ---------------------------------------------------------------------------
  // HOTSPOTS, PAUSE STOPS & PRODUCT MODAL
  // ---------------------------------------------------------------------------
  function showHotspotsForStop(stopId) {
    hotspotsLayer.innerHTML = '';
    const items = hotspotsByStop.get(stopId) || [];

    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot-btn';
      btn.dataset.x = String(item.x);
      btn.dataset.y = String(item.y);
      btn.setAttribute('aria-label', `${item.name} — ${formatPrice(item.price)}`);

      const pos = projectHotspotToScreen(item.x, item.y);
      btn.style.left = `${pos.x}px`;
      btn.style.top = `${pos.y}px`;

      const core = document.createElement('span');
      core.className = 'hotspot-core';
      btn.appendChild(core);

      const tip = document.createElement('span');
      tip.className = 'hotspot-tooltip';
      const tipName = document.createElement('span');
      tipName.className = 'ht-name';
      tipName.textContent = item.name || 'Furniture Piece';
      const tipPrice = document.createElement('span');
      tipPrice.className = 'ht-price';
      tipPrice.textContent = formatPrice(item.price);
      tip.appendChild(tipName);
      tip.appendChild(tipPrice);
      btn.appendChild(tip);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openProductModal(item);
      });

      hotspotsLayer.appendChild(btn);
      requestAnimationFrame(() => {
        btn.classList.add('is-visible', 'is-shimmer');
      });
    });
  }

  function clearHotspots() {
    hotspotsLayer.innerHTML = '';
  }

  function activatePause(stop) {
    pausedStop = stop;
    lockingStop = null;
    pauseEnteredAt = performance.now();
    pauseScrollAccum = 0;
    modalViewedDuringPause = false;
    currentProgress = stop.progress;
    midProgress = stop.progress;
    targetProgress = stop.progress;

    if (floorMode === 'photos') renderPhotosFrame(currentProgress);
    else {
      lastDrawnVideoIndex = -1;
      if (webcodecsPlayer) webcodecsPlayer.lastSubmittedIdx = -1;
      renderVideoFrame(currentProgress);
    }

    showHotspotsForStop(stop.id);
    continueBtn.classList.add('is-visible');
  }

  function releasePause(direction = 'down') {
    const active = pausedStop || lockingStop;
    if (!active) return;

    pausedStop = null;
    lockingStop = null;
    pauseScrollAccum = 0;
    modalViewedDuringPause = false;
    continueBtn.classList.remove('is-visible');
    clearHotspots();

    const nudge =
      floorMode === 'photos'
        ? 0.24 / Math.max(1, photoRoomCount || photoBitmaps.length)
        : Math.min(0.045, 3 / Math.max(1, floorConfig.frameCount));

    if (direction === 'down') {
      passedStops.add(active.id);
      targetProgress = clamp01(active.progress + nudge);
    } else {
      passedStops.delete(active.id);
      targetProgress = clamp01(active.progress - nudge);
    }
  }

  function openProductModal(item) {
    lastModalOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    activeProduct = item;
    modalOpen = true;

    modalName.textContent = item.name || 'Furniture Piece';
    modalPrice.textContent = formatPrice(item.price);
    modalDesc.textContent = item.description || '';

    modalMetaList.innerHTML = '';
    const metaEntries = [
      ['Material', item.material],
      ['Dimensions', item.dimensions],
    ].filter(([, v]) => Boolean(v && String(v).trim()));

    if (metaEntries.length === 0) {
      modalMetaList.style.display = 'none';
    } else {
      modalMetaList.style.display = 'grid';
      metaEntries.forEach(([k, v]) => {
        const row = document.createElement('div');
        row.className = 'modal-meta-row';
        const keyEl = document.createElement('span');
        keyEl.className = 'modal-meta-key';
        keyEl.textContent = k;
        const valEl = document.createElement('span');
        valEl.className = 'modal-meta-val';
        valEl.textContent = v;
        row.appendChild(keyEl);
        row.appendChild(valEl);
        modalMetaList.appendChild(row);
      });
    }

    modalCartBtn.textContent = 'Add to Cart';
    modalCartBtn.classList.remove('is-added');
    modalBackdrop.classList.add('is-open');
    requestAnimationFrame(() => modalCloseBtn.focus({ preventScroll: true }));
  }

  function closeProductModal() {
    if (!modalOpen) return;
    modalOpen = false;
    activeProduct = null;
    modalBackdrop.classList.remove('is-open');
    if (pausedStop) modalViewedDuringPause = true;
    if (lastModalOpener && lastModalOpener.isConnected) {
      lastModalOpener.focus({ preventScroll: true });
    }
    lastModalOpener = null;
  }

  modalCloseBtn.addEventListener('click', closeProductModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeProductModal();
  });

  async function performAddToCart(item) {
    try {
      await addToCart(item);
      modalCartBtn.textContent = 'Added to Cart ✓';
      modalCartBtn.classList.add('is-added');
      setTimeout(() => {
        if (modalOpen) {
          modalCartBtn.textContent = 'Add to Cart';
          modalCartBtn.classList.remove('is-added');
        }
      }, 1100);
    } catch (err) {
      if (err.status === 401) {
        currentUser = null;
        openAuthModal('register', () => performAddToCart(item));
      } else {
        modalCartBtn.textContent = err.message;
        setTimeout(() => {
          if (modalOpen) modalCartBtn.textContent = 'Add to Cart';
        }, 1800);
      }
    }
  }

  modalCartBtn.addEventListener('click', () => {
    if (!activeProduct) return;
    const itemToBuy = activeProduct;
    if (!currentUser) {
      openAuthModal('register', () => performAddToCart(itemToBuy));
      return;
    }
    performAddToCart(itemToBuy);
  });

  continueBtn.addEventListener('click', () => releasePause('down'));

  function replayFloor() {
    cartVisible = false;
    cartOverlay.classList.remove('is-visible');
    passedStops.clear();
    pausedStop = null;
    lockingStop = null;
    clearHotspots();
    continueBtn.classList.remove('is-visible');
    targetProgress = 0;
  }

  cartReplayBtn.addEventListener('click', replayFloor);
  confirmReplayBtn.addEventListener('click', replayFloor);

  // ---------------------------------------------------------------------------
  // VIRTUAL SCROLL INPUT HANDLER (WHEEL, TOUCH, KEYBOARD)
  // ---------------------------------------------------------------------------
  function applyVirtualDelta(deltaPx) {
    if (modalOpen || authOpen) return;

    if (cartVisible) {
      if (deltaPx < -16 && cartStepCheckout.style.display === 'none') {
        cartVisible = false;
        cartOverlay.classList.remove('is-visible');
        targetProgress = Math.max(0, targetProgress + deltaPx / virtualDistancePx);
      }
      return;
    }

    if (pausedStop) {
      if (deltaPx > 0) {
        if (modalViewedDuringPause && deltaPx >= 24) {
          releasePause('down');
          return;
        }
        // Absorb brief residual scroll inertia when first catching the hotspot,
        // then allow continuous downward scrolling to release the pause naturally
        if (performance.now() - pauseEnteredAt >= PAUSE_CATCH_MS) {
          pauseScrollAccum += Math.min(180, deltaPx);
          if (pauseScrollAccum >= PAUSE_SCROLL_RELEASE_PX) {
            releasePause('down');
          }
        }
        return;
      }
      if (deltaPx < -16) releasePause('up');
      return;
    }

    if (lockingStop) {
      if (deltaPx < -16) lockingStop = null;
      else return;
    }

    const prevTarget = targetProgress;
    const clampedDelta = Math.max(-280, Math.min(280, deltaPx));
    const nextTarget = clamp01(prevTarget + clampedDelta / virtualDistancePx);

    if (clampedDelta < 0) {
      pauseStops.forEach((s) => {
        if (nextTarget < s.progress - 0.015) passedStops.delete(s.id);
      });
    } else if (clampedDelta > 0) {
      for (const stop of pauseStops) {
        if (!passedStops.has(stop.id) && prevTarget <= stop.progress + 0.004 && nextTarget >= stop.progress - 0.004) {
          lockingStop = stop;
          targetProgress = stop.progress;
          return;
        }
      }
    }

    targetProgress = nextTarget;
  }

  window.addEventListener(
    'wheel',
    (e) => {
      // Allow native scrolling inside checkout/cart scrollable containers & modals
      if (modalOpen || authOpen || (cartVisible && e.target.closest('.cart-review-card'))) {
        if (cartVisible && cartStepCheckout.style.display === 'none' && e.deltaY < -30) {
          const list = e.target.closest('.cart-items-list');
          if (!list || list.scrollTop === 0) {
            e.preventDefault();
            applyVirtualDelta(e.deltaY);
          }
        }
        return;
      }
      e.preventDefault();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 32;
      else if (e.deltaMode === 2) dy *= window.innerHeight * 0.85;
      applyVirtualDelta(dy);
    },
    { passive: false }
  );

  let touchLastX = 0;
  let touchLastY = 0;
  let touchLastTime = 0;
  let touchVelocity = 0;
  let touchActive = false;
  let touchGesture = null; // 'v' | 'h'

  window.addEventListener(
    'touchstart',
    (e) => {
      if (!e.touches.length) return;
      // Do not hijack taps on hotspots, buttons, modals, or scrollable cart/checkout forms
      if (
        modalOpen ||
        authOpen ||
        e.target.closest('.hotspot-btn, .pause-continue-btn, .product-modal, .cart-review-card')
      ) {
        touchActive = false;
        return;
      }
      touchActive = true;
      touchGesture = null;
      touchVelocity = 0;
      touchLastX = e.touches[0].clientX;
      touchLastY = e.touches[0].clientY;
      touchLastTime = performance.now();
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (!touchActive || !e.touches.length) return;
      if (modalOpen || authOpen || cartVisible) return;
      e.preventDefault();
      const now = performance.now();
      const x = e.touches[0].clientX;
      const y = e.touches[0].clientY;
      const dx = x - touchLastX;
      const dyRaw = touchLastY - y;

      if (!touchGesture && (Math.abs(dx) > 6 || Math.abs(dyRaw) > 6)) {
        touchGesture = Math.abs(dx) > Math.abs(dyRaw) * 1.15 ? 'h' : 'v';
      }

      if (touchGesture === 'h') {
        applyHorizontalPan(dx * 1.2);
      } else {
        const dy = dyRaw * 1.65;
        const dtMs = Math.max(8, now - touchLastTime);
        touchVelocity = dy / dtMs;
        applyVirtualDelta(dy);
      }

      touchLastX = x;
      touchLastY = y;
      touchLastTime = now;
    },
    { passive: false }
  );

  window.addEventListener('touchend', () => {
    if (!touchActive) return;
    const wasVertical = touchGesture !== 'h';
    touchActive = false;
    touchGesture = null;
    // Gentle native-feel flick inertia on Android vertical swipe release
    if (wasVertical && Math.abs(touchVelocity) > 0.25 && !pausedStop && !lockingStop && !modalOpen && !authOpen && !cartVisible) {
      const impulse = Math.max(-220, Math.min(220, touchVelocity * 190));
      applyVirtualDelta(impulse);
    }
    touchVelocity = 0;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      if (authOpen && window.AtelierShell) {
        window.AtelierShell.handleFocusTrap(authBackdrop.querySelector('.product-modal'), e);
        return;
      }
      if (modalOpen && window.AtelierShell) {
        window.AtelierShell.handleFocusTrap(document.getElementById('product-modal'), e);
        return;
      }
    }
    if (e.key === 'Escape') {
      if (authOpen) {
        pendingAfterAuth = null;
        closeAuthModal();
        return;
      }
      if (modalOpen) {
        closeProductModal();
        return;
      }
    }
    if (modalOpen || authOpen || cartVisible) return;
    if (['ArrowDown', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault();
      applyVirtualDelta(e.key === 'PageDown' ? 200 : 120);
    } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      applyVirtualDelta(e.key === 'PageUp' ? -200 : -120);
    } else if (e.key === 'Home') {
      e.preventDefault();
      cartVisible = false;
      cartOverlay.classList.remove('is-visible');
      passedStops.clear();
      pausedStop = null;
      lockingStop = null;
      clearHotspots();
      continueBtn.classList.remove('is-visible');
      targetProgress = 0;
    }
  });

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      pointerTargetX = (e.clientX / vw) * 2 - 1;
      pointerTargetY = (e.clientY / vh) * 2 - 1;
    },
    { passive: true }
  );

  // ---------------------------------------------------------------------------
  // DELTA-TIME RENDER LOOP
  // ---------------------------------------------------------------------------
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
    lastTimestamp = now;

    // Smoothly damp 2.5D pointer parallax (returns cleanly to 0 while paused on hotspots)
    if (floorMode === 'photos' && photoGL && photoGL.styleName === 'spatial_depth') {
      const pFactor = 1 - Math.exp(-6.5 * dt);
      const goalX = pausedStop || modalOpen || cartVisible ? 0 : pointerTargetX;
      const goalY = pausedStop || modalOpen || cartVisible ? 0 : pointerTargetY;
      pointerX += (goalX - pointerX) * pFactor;
      pointerY += (goalY - pointerY) * pFactor;
    } else {
      pointerX = 0;
      pointerY = 0;
    }

    if (!pausedStop) {
      // 2-stage critically smooth camera damping (C1 continuous velocity on wheel ticks)
      const f1 = 1 - Math.exp(-stage1Damping * dt);
      const f2 = 1 - Math.exp(-stage2Damping * dt);

      const d1 = targetProgress - midProgress;
      if (Math.abs(d1) > 0.00008) midProgress += d1 * f1;
      else midProgress = targetProgress;

      const prevProg = currentProgress;
      const d2 = midProgress - currentProgress;
      if (Math.abs(d2) > 0.00008) currentProgress += d2 * f2;
      else currentProgress = midProgress;

      // Damped normalized scroll velocity (0..1) for velocity-reactive WebGL2 shaders
      const roomsScale = Math.max(1, photoRoomCount || 4);
      const speedPerSec = (Math.abs(currentProgress - prevProg) * roomsScale) / dt;
      const targetVel = clamp01(speedPerSec * 0.65);
      const vFactor = 1 - Math.exp(-9.0 * dt);
      liveVelocity += (targetVel - liveVelocity) * vFactor;

      if (floorMode === 'photos') renderPhotosFrame(currentProgress);
      else renderVideoFrame(currentProgress);

      if (lockingStop && Math.abs(currentProgress - lockingStop.progress) < 0.003) {
        liveVelocity = 0;
        activatePause(lockingStop);
      }

      if (!lockingStop && !pausedStop && currentProgress >= 0.992 && !cartVisible) {
        cartVisible = true;
        renderCartReview();
        cartOverlay.classList.add('is-visible');
      }
    } else {
      liveVelocity *= Math.exp(-12.0 * dt);
      if (floorMode === 'photos' && photoGL && photoGL.styleName === 'spatial_depth') {
        if (Math.abs(pointerX) > 0.001 || Math.abs(pointerY) > 0.001) {
          renderPhotosFrame(currentProgress);
        }
      }
    }

    // Update whisper-quiet architectural progress rail & room/frame counter
    if (progressFillEl) {
      progressFillEl.style.width = `${(clamp01(currentProgress) * 100).toFixed(2)}%`;
    }
    if (roomPillEl) {
      let hudLabel = '';
      if (floorMode === 'photos') {
        const total = Math.max(1, photoRoomCount || photoBitmaps.length || 1);
        const cur = Math.min(total, Math.floor(clamp01(currentProgress) * total) + 1);
        hudLabel = `ROOM ${String(cur).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      } else {
        const total = Math.max(1, webcodecsPlayer ? webcodecsPlayer.frameCount : (floorConfig && floorConfig.frameCount) || 1);
        const cur = Math.max(1, Math.min(total, Math.round(1 + clamp01(currentProgress) * (total - 1))));
        hudLabel = `FRAME ${String(cur).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      }
      if (hudLabel !== lastHudLabel) {
        lastHudLabel = hudLabel;
        roomPillEl.textContent = hudLabel;
      }
    }

    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------------------
  // BOOTSTRAP
  // ---------------------------------------------------------------------------
  async function loadPhotoBitmap(url) {
    if (SUPPORTS_BITMAP) {
      const resp = await fetch(url, { cache: 'force-cache' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
      const blob = await resp.blob();
      return await createImageBitmap(blob);
    }
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  }

  function updateLoader(pct) {
    const p = Math.min(100, Math.max(0, Math.round(pct)));
    loaderBar.style.width = `${p}%`;
    loaderText.textContent = `${p}%`;
  }

  async function initVideoFloor() {
    const c2d = ensure2DContext();
    const isMobile = window.innerWidth <= 768;
    const totalFrames = floorConfig.frameCount;
    canvas.width = 1280;
    canvas.height = 720;
    virtualDistancePx = Math.round(Math.max(2600, totalFrames * 26) * (isMobile ? 0.6 : 1));

    // Primary Path: Hardware-Accelerated WebCodecs All-Intra MP4 (1 single request!)
    if (SUPPORTS_WEBCODECS && floorConfig.videoSrc) {
      try {
        const buffer = await fetchArrayBufferWithProgress(floorConfig.videoSrc, updateLoader);
        const parsed = parseAllIntraMp4(buffer);
        canvas.width = parsed.width || 1280;
        canvas.height = parsed.height || 720;

        const player = new WebCodecsMp4Player(parsed, (videoFrame) => {
          c2d.drawImage(videoFrame, 0, 0, canvas.width, canvas.height);
        });
        await player.init();
        webcodecsPlayer = player;
        document.documentElement.dataset.videoEngine = 'webcodecs';
        webcodecsPlayer.requestFrame(1);
        return;
      } catch (err) {
        console.warn('WebCodecs MP4 init fell back to Sliding-Window ImageBitmap:', err);
        webcodecsPlayer = null;
      }
    }

    // Automatic Universal Fallback: Sliding-Window ImageBitmap Cache
    document.documentElement.dataset.videoEngine = 'imagebitmap';
    videoSeq = new VideoSequenceCache(floorConfig.frameDir, totalFrames, 9);
    const initialBurst = Math.min(12, totalFrames);
    await videoSeq.preloadInitial(initialBurst, (done, tot) => {
      updateLoader((done / tot) * 100);
    });
    renderVideoFrame(0);
    videoSeq.warmHttpCacheInBackground(initialBurst + 1);
  }

  async function boot() {
    const [flResp] = await Promise.all([
      fetch(`/api/floors/${encodeURIComponent(floorId)}`, { cache: 'no-store' }),
      refreshAuthAndCart(),
    ]);
    if (flResp.ok) {
      const flData = await flResp.json();
      floorConfig = flData.floor;
    } else if (flResp.status === 404) {
      // Fallback for older server processes that do not expose GET /api/floors/<id>
      const cfgResp = await fetch('/api/config', { cache: 'no-store' });
      if (!cfgResp.ok) throw new Error('Could not load floor configuration');
      const data = await cfgResp.json();
      floorConfig = data.floors[floorId];
    } else {
      throw new Error(`Could not load floor (${flResp.status})`);
    }
    if (!floorConfig) {
      window.location.href = 'index.html';
      return;
    }

    document.title = `${floorConfig.buildingName ? floorConfig.buildingName + ' — ' : ''}${floorConfig.label} — Furniture Walkthrough`;
    if (floorConfig.buildingId) {
      document.querySelectorAll('a[href="index.html"]').forEach((link) => {
        link.href = `index.html?building=${encodeURIComponent(floorConfig.buildingId)}`;
      });
    }
    floorMode = floorConfig.mode === 'photos' ? 'photos' : 'video';

    // Only pause at frames/rooms that actually have furniture hotspots defined
    hotspotsByStop = new Map();
    (floorConfig.hotspots || []).forEach((h) => {
      const sId = Number(h.frame);
      if (!hotspotsByStop.has(sId)) hotspotsByStop.set(sId, []);
      hotspotsByStop.get(sId).push(h);
    });
    const stopIdSet = new Set(hotspotsByStop.keys());

    if (floorMode === 'photos') {
      const isMobile = window.innerWidth <= 768;
      const rooms = floorConfig.rooms || [];
      const n = rooms.length;
      photoRoomCount = n;

      const savedCfg = floorConfig.transitionConfig || {};
      const okuPrefs = window.AtelierShell ? window.AtelierShell.getOkuPrefs() : {};
      const prefersReduced =
        Boolean(okuPrefs.reducedMotion) ||
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      const styleOverride = params.get('style');
      const feelOverride = params.get('feel');
      const dwellOverride = params.get('dwell');
      const intensityOverride = params.get('intensity');
      const velOverride = params.get('vel');

      let activeStyle = styleOverride || floorConfig.transitionStyle || 'portal_dolly';
      const motionFeelKey = feelOverride || savedCfg.motionFeel || 'architectural_flow';
      const feelPreset = MOTION_FEEL_PRESETS[motionFeelKey] || MOTION_FEEL_PRESETS.architectural_flow;
      let activeDwell = dwellOverride || savedCfg.dwellMotion || 'forward_dolly';
      let activeIntensity = intensityOverride || savedCfg.intensity || 'cinematic';
      let activeVelReactive =
        velOverride !== null
          ? velOverride !== '0' && velOverride !== 'false'
          : savedCfg.velocityReactive !== undefined
            ? Boolean(savedCfg.velocityReactive)
            : true;

      if (prefersReduced && !styleOverride) {
        activeStyle = 'daylight_veil';
        activeDwell = 'still_crisp';
        activeIntensity = 'subtle';
        activeVelReactive = false;
      }

      stage1Damping = feelPreset.stage1;
      stage2Damping = feelPreset.stage2;
      virtualDistancePx = Math.round(Math.max(1600, n * feelPreset.pxPerRoom) * (isMobile ? 0.62 : 1));

      const useMobileAssets = Boolean((isMobile || okuPrefs.liteMode) && floorConfig.mobileRoomDir);
      const activeRoomDir = useMobileAssets ? floorConfig.mobileRoomDir : floorConfig.roomDir;
      document.documentElement.dataset.photoResolution = useMobileAssets ? 'mobile-1440' : 'desktop-2k';

      let loaded = 0;
      const decodedEntries = await Promise.all(
        rooms.map(async (room) => {
          const url = `${activeRoomDir}/${room.filename}`;
          const bitmap = await loadPhotoBitmap(url);
          loaded += 1;
          updateLoader((loaded / n) * 100);
          return { bitmap, focal: room.focal || [0.5, 0.5] };
        })
      );

      const activeConfig = {
        intensity: activeIntensity,
        motionFeel: motionFeelKey,
        dwellMotion: activeDwell,
        velocityReactive: activeVelReactive,
      };

      // Primary Path: Native-DPR WebGL2 Shader Walkthrough Engine
      if (typeof window.PhotoWalkthroughGL === 'function') {
        try {
          photoGL = new window.PhotoWalkthroughGL(canvas, activeStyle, activeConfig);
          canvas.classList.add('is-webgl');
          photoGL.uploadRooms(decodedEntries);
          // Free CPU-side ImageBitmaps immediately once uploaded to GPU textures
          decodedEntries.forEach((p) => {
            if (p.bitmap && typeof p.bitmap.close === 'function') p.bitmap.close();
          });
          photoBitmaps = [];
          document.documentElement.dataset.videoEngine = 'webgl2-photos';
          document.documentElement.dataset.photoStyle = photoGL.styleName;
          document.documentElement.dataset.motionFeel = motionFeelKey;
          document.documentElement.dataset.dwellMotion = photoGL.dwellMotion;
          document.documentElement.dataset.velocityReactive = String(photoGL.velocityReactive);
        } catch (err) {
          console.warn('WebGL2 photo engine fell back to Canvas 2D:', err);
          photoGL = null;
          canvas.classList.remove('is-webgl');
        }
      }

      if (!photoGL) {
        ensure2DContext();
        canvas.width = 1600;
        canvas.height = 900;
        photoBitmaps = decodedEntries;
        document.documentElement.dataset.videoEngine = 'canvas2d-photos';
        document.documentElement.dataset.photoStyle = 'canvas2d-fallback';
      }

      pauseStops = Array.from(stopIdSet)
        .filter((id) => id >= 1 && id <= n)
        .sort((a, b) => a - b)
        .map((id) => ({
          id,
          progress: clamp01((id - 1 + 0.36) / n),
        }));

      renderPhotosFrame(0);
    } else {
      await initVideoFloor();
      const total = webcodecsPlayer ? webcodecsPlayer.frameCount : floorConfig.frameCount;
      pauseStops = Array.from(stopIdSet)
        .filter((id) => id >= 1 && id <= total)
        .sort((a, b) => a - b)
        .map((id) => ({
          id,
          progress: total > 1 ? (id - 1) / (total - 1) : 0,
        }));
    }

    loaderEl.classList.add('is-hidden');
    window.addEventListener('resize', () => {
      if (photoGL) {
        photoGL.resize();
        renderPhotosFrame(currentProgress);
      }
      repositionActiveHotspots();
    });
    window.addEventListener('pagehide', () => {
      if (webcodecsPlayer) webcodecsPlayer.dispose();
      if (videoSeq) videoSeq.disposeAll();
      if (photoGL) photoGL.dispose();
      photoBitmaps.forEach((p) => {
        if (p.bitmap && typeof p.bitmap.close === 'function') p.bitmap.close();
      });
    });

    if (pauseStops.length && pauseStops[0].progress <= 0.005) {
      activatePause(pauseStops[0]);
    }

    lastTimestamp = performance.now();
    // Update whisper-quiet architectural progress rail & room/frame counter
    if (progressFillEl) {
      progressFillEl.style.width = `${(clamp01(currentProgress) * 100).toFixed(2)}%`;
    }
    if (roomPillEl) {
      let hudLabel = '';
      if (floorMode === 'photos') {
        const total = Math.max(1, photoRoomCount || photoBitmaps.length || 1);
        const cur = Math.min(total, Math.floor(clamp01(currentProgress) * total) + 1);
        hudLabel = `ROOM ${String(cur).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      } else {
        const total = Math.max(1, webcodecsPlayer ? webcodecsPlayer.frameCount : (floorConfig && floorConfig.frameCount) || 1);
        const cur = Math.max(1, Math.min(total, Math.round(1 + clamp01(currentProgress) * (total - 1))));
        hudLabel = `FRAME ${String(cur).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      }
      if (hudLabel !== lastHudLabel) {
        lastHudLabel = hudLabel;
        roomPillEl.textContent = hudLabel;
      }
    }

    requestAnimationFrame(loop);
  }

  boot().catch((err) => {
    console.error(err);
    loaderText.textContent = 'Failed to load floor configuration.';
  });
})();
