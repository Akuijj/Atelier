(() => {
  'use strict';

  const heroStage = document.getElementById('hero-stage');
  const buildingEl = document.getElementById('arch-building');
  const floorsContainer = document.getElementById('arch-floors');
  const heroStamp = document.getElementById('hero-building-stamp');
  const backBtn = document.getElementById('back-to-district-btn');
  const veil = document.getElementById('transition-veil');

  const districtStage = document.getElementById('district-stage');
  const indexBar = document.getElementById('district-index-bar');
  const purposesEl = document.getElementById('district-purposes');
  const searchInput = document.getElementById('district-search');
  const densityBtns = document.querySelectorAll('.district-density-btn');
  const districtCanvas = document.getElementById('district-canvas');
  const sentinelEl = document.getElementById('district-sentinel');

  const BATCH_SIZE = 24;

  let allBuildings = [];
  let purposesList = [];
  let activePurpose = 'all';
  let searchQuery = '';
  let densityMode = 'street'; // 'street' | 'skyline'
  let filteredBuildings = [];
  let renderedCount = 0;

  let activeBuildingId = null;
  let lastClickedBuildingId = null;
  let navigating = false;
  let transitioning = false;

  const detailCache = new Map();
  let sentinelObserver = null;

  // ---------------------------------------------------------------------------
  // SHARED SVG STREET PROPS FOR BOULEVARD VIEW
  // ---------------------------------------------------------------------------
  const TREE_SVG = `
    <svg viewBox="0 0 130 190" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="48" cy="182" rx="44" ry="7" fill="rgba(28, 24, 19, 0.14)" />
      <path d="M56 177 L88 177 L92 183 L52 183 Z" fill="#c7c3ba" />
      <path d="M72 179 C71 154 71 132 72 104" stroke="#5a4738" stroke-width="5.5" stroke-linecap="round" />
      <path d="M72 132 C62 122 54 114 46 105" stroke="#5a4738" stroke-width="3.2" stroke-linecap="round" />
      <path d="M72 122 C82 112 91 105 97 97" stroke="#5a4738" stroke-width="3" stroke-linecap="round" />
      <circle cx="48" cy="94" r="30" fill="#526a48" />
      <circle cx="94" cy="92" r="28" fill="#5e7952" />
      <circle cx="72" cy="74" r="36" fill="#68845b" />
      <circle cx="57" cy="64" r="24" fill="#769367" />
      <circle cx="84" cy="60" r="26" fill="#83a072" opacity="0.92" />
      <ellipse cx="68" cy="108" rx="34" ry="12" fill="#3f5437" opacity="0.42" />
    </svg>`;

  const LAMP_SVG = `
    <svg viewBox="0 0 110 215" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="44" cy="207" rx="34" ry="6" fill="rgba(28, 24, 19, 0.13)" />
      <rect x="64" y="198" width="14" height="9" rx="1.5" fill="#2c2d30" />
      <rect x="68.5" y="28" width="5" height="172" fill="#35373a" />
      <path d="M71 31 Q71 22 61 22 L32 22" stroke="#35373a" stroke-width="4" stroke-linecap="round" fill="none" />
      <rect x="24" y="20" width="24" height="6" rx="3" fill="#27282b" />
      <rect x="28" y="26" width="16" height="3.5" rx="1.75" fill="#fff4d6" />
    </svg>`;

  // ---------------------------------------------------------------------------
  // HELPERS & DATA FETCHING
  // ---------------------------------------------------------------------------
  function padFrame(n) {
    return String(n).padStart(4, '0');
  }

  function fetchBuildingDetail(buildingId) {
    const key = String(buildingId);
    if (!detailCache.has(key)) {
      const promise = fetch(`/api/buildings/${encodeURIComponent(key)}`, { cache: 'no-store' })
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .catch((err) => {
          detailCache.delete(key);
          throw err;
        });
      detailCache.set(key, promise);
    }
    return detailCache.get(key);
  }

  function getPreviewUrls(floor) {
    if (Array.isArray(floor.thumbs) && floor.thumbs.length > 0) {
      return floor.thumbs.slice(0, 3);
    }

    if (floor.mode === 'photos' && Array.isArray(floor.rooms) && floor.rooms.length > 0) {
      const rooms = floor.rooms;
      const picks = rooms.length <= 3 ? rooms : [rooms[0], rooms[Math.floor(rooms.length / 2)], rooms[rooms.length - 1]];
      return picks.map((r) => `${floor.roomDir}/${r.filename}`);
    }

    const raw =
      Array.isArray(floor.previewFrames) && floor.previewFrames.length > 0
        ? floor.previewFrames
        : [1, Math.max(1, Math.round(floor.frameCount / 2)), floor.frameCount];

    const unique = Array.from(
      new Set(raw.map((n) => Math.max(1, Math.min(floor.frameCount, Number(n) || 1))))
    ).slice(0, 3);
    return unique.map((n) => `${floor.frameDir}/frame_${padFrame(n)}.webp`);
  }

  // ---------------------------------------------------------------------------
  // HERO SINGLE-BUILDING CUTAWAY RENDERER (TIER 1 & ZOOMED STATE)
  // ---------------------------------------------------------------------------
  function enterFloor(floorId, floorEl) {
    if (navigating || transitioning) return;
    navigating = true;

    const bRect = buildingEl.getBoundingClientRect();
    const fRect = floorEl.getBoundingClientRect();
    const ox = ((fRect.left + fRect.width * 0.54 - bRect.left) / bRect.width) * 100;
    const oy = ((fRect.top + fRect.height * 0.5 - bRect.top) / bRect.height) * 100;

    buildingEl.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;

    requestAnimationFrame(() => {
      buildingEl.classList.add('is-zooming');
      if (veil) veil.classList.add('is-active');
    });

    setTimeout(() => {
      window.location.href = `floor.html?floor=${encodeURIComponent(floorId)}`;
    }, 640);
  }

  function buildFloorSlice(floor, displayNumber) {
    const slice = document.createElement('button');
    slice.type = 'button';
    slice.className = 'arch-floor';
    slice.dataset.floor = floor.id;
    slice.setAttribute('aria-label', `Enter ${floor.label || `Floor ${displayNumber}`}`);

    const numText = String(displayNumber).padStart(2, '0');
    const previewUrls = getPreviewUrls(floor);

    const sideReturn = document.createElement('div');
    sideReturn.className = 'arch-floor-side';
    sideReturn.innerHTML = `
      <div class="arch-side-recess">
        <div class="arch-timber-slats"></div>
        <div class="arch-side-window-frame"></div>
        <div class="arch-side-planter">
          <div class="arch-foliage"></div>
        </div>
      </div>
      <div class="arch-side-slab-edge"></div>
    `;

    const front = document.createElement('div');
    front.className = 'arch-floor-front';

    const body = document.createElement('div');
    body.className = 'arch-floor-body';

    const leftPillar = document.createElement('div');
    leftPillar.className = 'arch-pillar-left';
    leftPillar.innerHTML = `
      <span class="arch-floor-word">FLOOR</span>
      <span class="arch-floor-num">${numText}</span>
    `;

    const cornerWindow = document.createElement('div');
    cornerWindow.className = 'arch-corner-window';
    const windowPreview = document.createElement('img');
    windowPreview.src = previewUrls[0];
    windowPreview.alt = '';
    windowPreview.loading = 'eager';
    windowPreview.decoding = 'async';
    cornerWindow.appendChild(windowPreview);
    const mullions = document.createElement('div');
    mullions.className = 'arch-window-mullions';
    cornerWindow.appendChild(mullions);

    const cutaway = document.createElement('div');
    cutaway.className = 'arch-cutaway';
    cutaway.style.gridTemplateColumns = `repeat(${previewUrls.length}, minmax(0, 1fr))`;

    previewUrls.forEach((url) => {
      const roomCell = document.createElement('div');
      roomCell.className = 'arch-room-cell';
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.loading = 'eager';
      img.decoding = 'async';
      roomCell.appendChild(img);
      cutaway.appendChild(roomCell);
    });

    const soffit = document.createElement('div');
    soffit.className = 'arch-ceiling-shadow';
    cutaway.appendChild(soffit);

    const rightCol = document.createElement('div');
    rightCol.className = 'arch-balcony-right';
    rightCol.innerHTML = `
      <div class="arch-balcony-alcove">
        <div class="arch-timber-slats"></div>
        <div class="arch-balcony-door"></div>
        <div class="arch-balcony-plant"></div>
        <div class="arch-railing"></div>
      </div>
      <div class="arch-pillar-edge"></div>
    `;

    body.appendChild(leftPillar);
    body.appendChild(cornerWindow);
    body.appendChild(cutaway);
    body.appendChild(rightCol);

    const slab = document.createElement('div');
    slab.className = 'arch-slab';

    front.appendChild(body);
    front.appendChild(slab);

    slice.appendChild(sideReturn);
    slice.appendChild(front);

    slice.addEventListener('click', () => enterFloor(floor.id, slice));
    return slice;
  }

  function mountHeroBuilding(detail) {
    const b = detail.building;
    const order = (detail.floorOrder || Object.keys(detail.floors || {})).filter((id) => detail.floors[id]);
    const total = order.length;

    buildingEl.dataset.facade = b.facadeStyle || 'concrete_timber';
    buildingEl.setAttribute('aria-label', `${b.name} — Interactive architectural building`);
    document.title = allBuildings.length > 1 ? `${b.name} — Interactive Furniture Store` : 'Interactive Furniture Store';

    // Etch subtle building stamp only when part of a multi-building catalog
    if (heroStamp) {
      heroStamp.textContent = allBuildings.length > 1
        ? `${b.name}${b.purpose ? ' · ' + b.purpose : ''}`
        : '';
    }

    floorsContainer.innerHTML = '';
    document.body.classList.toggle('is-tall-building', total >= 5);
    buildingEl.style.setProperty('--floor-count', String(Math.max(1, total)));

    for (let i = total - 1; i >= 0; i--) {
      const floor = detail.floors[order[i]];
      floorsContainer.appendChild(buildFloorSlice(floor, i + 1));
    }
  }

  // ---------------------------------------------------------------------------
  // TIER 2 & 3: ADAPTIVE ARCHITECTURAL BOULEVARD & 100-BUILDING DISTRICT
  // ---------------------------------------------------------------------------
  function buildMiniatureModel(building) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'district-model';
    btn.dataset.buildingId = building.id;
    btn.dataset.facade = building.facadeStyle || 'concrete_timber';
    btn.setAttribute(
      'aria-label',
      `${building.name}${building.purpose ? ' — ' + building.purpose : ''}, ${building.floorCount} ${
        building.floorCount === 1 ? 'floor' : 'floors'
      }`
    );

    // Proportional visual tiers (1..5 tiers reflect relative height without exploding DOM)
    const visualTiers = Math.max(1, Math.min(5, building.floorCount || 1));
    const thumbs = building.previewThumbs || [];

    const roof = document.createElement('div');
    roof.className = 'dm-roof';
    roof.innerHTML = `
      <div class="dm-penthouse">
        <span class="dm-penthouse-glass"></span>
      </div>
      <div class="dm-roof-garden" aria-hidden="true">
        <span class="dm-shrub dm-shrub-a"></span>
        <span class="dm-shrub dm-shrub-b"></span>
      </div>
      <div class="dm-roof-top"></div>
      <div class="dm-roof-fascia"></div>
    `;

    const body = document.createElement('div');
    body.className = 'dm-body';

    const side = document.createElement('div');
    side.className = 'dm-side';
    side.innerHTML = `<span class="dm-side-slit"></span><span class="dm-side-slit"></span>`;
    body.appendChild(side);

    const front = document.createElement('div');
    front.className = 'dm-front';

    for (let t = 0; t < visualTiers; t++) {
      const tier = document.createElement('div');
      tier.className = 'dm-tier';

      const floorNum = String(visualTiers - t).padStart(2, '0');
      const pillar = document.createElement('div');
      pillar.className = 'dm-tier-pillar';
      pillar.innerHTML = `<span class="dm-tier-num">${floorNum}</span>`;

      const glass = document.createElement('div');
      glass.className = 'dm-tier-glass';
      if (thumbs.length > 0) {
        const img = document.createElement('img');
        img.src = thumbs[t % thumbs.length];
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        glass.appendChild(img);
      }
      const downlights = document.createElement('span');
      downlights.className = 'dm-tier-lights';
      glass.appendChild(downlights);

      const slats = document.createElement('div');
      slats.className = 'dm-tier-slats';
      slats.innerHTML = `<span class="dm-tier-plant"></span><span class="dm-tier-rail"></span>`;

      tier.appendChild(pillar);
      tier.appendChild(glass);
      tier.appendChild(slats);
      front.appendChild(tier);
    }

    // Ground-Floor Architectural Lobby, Canopy, Sconces & Double Glass Doors
    const lobby = document.createElement('div');
    lobby.className = 'dm-lobby';
    lobby.setAttribute('aria-hidden', 'true');
    lobby.innerHTML = `
      <div class="dm-lobby-pier">
        <span class="dm-sconce"></span>
      </div>
      <div class="dm-lobby-portal">
        <div class="dm-canopy"></div>
        <div class="dm-doors">
          <span class="dm-door-leaf"></span>
          <span class="dm-door-leaf"></span>
        </div>
        <span class="dm-lobby-planter dm-lobby-planter-l"></span>
        <span class="dm-lobby-planter dm-lobby-planter-r"></span>
      </div>
      <div class="dm-lobby-pier">
        <span class="dm-sconce"></span>
      </div>
    `;
    front.appendChild(lobby);

    body.appendChild(front);

    const floorLabel = `${String(building.floorCount).padStart(2, '0')} ${building.floorCount === 1 ? 'FLOOR' : 'FLOORS'}`;
    const metaText = building.purpose ? `${building.purpose} · ${floorLabel}` : floorLabel;

    const plinth = document.createElement('div');
    plinth.className = 'dm-plinth';
    plinth.innerHTML = `
      <div class="dm-plinth-side"></div>
      <div class="dm-plinth-front">
        <div class="dm-plinth-head">
          <span class="dm-name"></span>
          <span class="dm-enter-arrow" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
          </span>
        </div>
        <span class="dm-meta"></span>
      </div>
    `;
    plinth.querySelector('.dm-name').textContent = building.name;
    plinth.querySelector('.dm-meta').textContent = metaText;

    const shadow = document.createElement('div');
    shadow.className = 'dm-shadow';

    btn.appendChild(roof);
    btn.appendChild(body);
    btn.appendChild(plinth);
    btn.appendChild(shadow);

    // Silent hover prefetch so clicking zooms instantaneously with zero spinner
    btn.addEventListener('pointerenter', () => {
      fetchBuildingDetail(building.id).catch(() => {});
    });
    btn.addEventListener('click', () => zoomIntoBuilding(building.id, btn));
    return btn;
  }

  function getRowSize() {
    if (allBuildings.length <= 5 && densityMode === 'street' && activePurpose === 'all' && !searchQuery) {
      return allBuildings.length;
    }
    return densityMode === 'skyline' ? 6 : 4;
  }

  function appendNextDistrictBatch() {
    if (renderedCount >= filteredBuildings.length) return;

    const isBoulevard =
      allBuildings.length >= 2 &&
      allBuildings.length <= 5 &&
      densityMode === 'street' &&
      activePurpose === 'all' &&
      !searchQuery;
    const rowSize = getRowSize();
    const targetEnd = Math.min(filteredBuildings.length, renderedCount + BATCH_SIZE);

    for (let i = renderedCount; i < targetEnd; i += rowSize) {
      const slice = filteredBuildings.slice(i, Math.min(targetEnd, i + rowSize));
      const row = document.createElement('div');
      row.className = `district-street-row${isBoulevard ? ' is-boulevard' : ''}${
        !isBoulevard && densityMode === 'skyline' ? ' is-skyline' : ''
      }`;

      if (isBoulevard) {
        const treeWrap = document.createElement('div');
        treeWrap.className = 'district-prop-tree';
        treeWrap.setAttribute('aria-hidden', 'true');
        treeWrap.innerHTML = TREE_SVG;
        row.appendChild(treeWrap);
      }

      slice.forEach((b, idxInRow) => {
        const model = buildMiniatureModel(b);
        model.style.setProperty('--stagger-i', String((i - renderedCount) + idxInRow));
        model.classList.add('is-stagger-in');
        row.appendChild(model);
      });

      if (isBoulevard) {
        const lampWrap = document.createElement('div');
        lampWrap.className = 'district-prop-lamp';
        lampWrap.setAttribute('aria-hidden', 'true');
        lampWrap.innerHTML = LAMP_SVG;
        row.appendChild(lampWrap);
      }

      districtCanvas.appendChild(row);
    }

    renderedCount = targetEnd;
  }

  function renderPurposePills() {
    purposesEl.innerHTML = '';

    const allPill = document.createElement('button');
    allPill.type = 'button';
    allPill.className = `district-purpose-pill${activePurpose === 'all' ? ' is-active' : ''}`;
    allPill.textContent = `All (${allBuildings.length})`;
    allPill.addEventListener('click', () => {
      activePurpose = 'all';
      renderPurposePills();
      renderDistrictList();
    });
    purposesEl.appendChild(allPill);

    purposesList.forEach((p) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `district-purpose-pill${activePurpose.toLowerCase() === p.name.toLowerCase() ? ' is-active' : ''}`;
      pill.textContent = `${p.name} (${p.count})`;
      pill.addEventListener('click', () => {
        activePurpose = p.name;
        renderPurposePills();
        renderDistrictList();
      });
      purposesEl.appendChild(pill);
    });
  }

  function renderDistrictList() {
    const q = searchQuery.trim().toLowerCase();
    filteredBuildings = allBuildings.filter((b) => {
      if (activePurpose !== 'all' && (b.purpose || '').trim().toLowerCase() !== activePurpose.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = `${b.name} ${b.purpose} ${b.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    districtCanvas.innerHTML = '';
    renderedCount = 0;

    if (filteredBuildings.length === 0) {
      const note = document.createElement('div');
      note.className = 'district-empty-note';
      note.textContent = 'No buildings match your current filter.';
      districtCanvas.appendChild(note);
      return;
    }

    appendNextDistrictBatch();
  }

  function setupInfiniteSentinel() {
    if (sentinelObserver) sentinelObserver.disconnect();
    if (typeof IntersectionObserver !== 'function') return;
    sentinelObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && renderedCount < filteredBuildings.length) {
          appendNextDistrictBatch();
        }
      },
      { rootMargin: '600px 0px' }
    );
    sentinelObserver.observe(sentinelEl);
  }

  // ---------------------------------------------------------------------------
  // 2-STAGE GPU FLIP ZOOM-IN & REVERSE ZOOM-OUT
  // ---------------------------------------------------------------------------
  async function zoomIntoBuilding(buildingId, sourceEl = null, pushUrl = true) {
    if (transitioning || navigating) return;
    transitioning = true;

    const srcRect = sourceEl ? sourceEl.getBoundingClientRect() : null;
    lastClickedBuildingId = String(buildingId);

    // Stage 1A: Part sibling buildings outward gently as camera pushes forward
    if (sourceEl) {
      const srcCenterX = srcRect.left + srcRect.width * 0.5;
      districtCanvas.querySelectorAll('.district-model').forEach((el) => {
        if (el === sourceEl) {
          el.classList.add('is-selected-building');
        } else {
          const r = el.getBoundingClientRect();
          const dir = r.left + r.width * 0.5 < srcCenterX ? -56 : 56;
          el.style.setProperty('--part-x', `${dir}px`);
        }
      });
      districtStage.classList.add('is-entering-building');
    }

    let detail;
    try {
      detail = await fetchBuildingDetail(buildingId);
    } catch (err) {
      console.error(err);
      districtStage.classList.remove('is-entering-building');
      districtCanvas.querySelectorAll('.is-selected-building').forEach((e) => e.classList.remove('is-selected-building'));
      transitioning = false;
      return;
    }

    activeBuildingId = String(buildingId);
    mountHeroBuilding(detail);

    // Mount hero stage as a fixed viewport overlay during FLIP so dstRect matches exact screen center
    if (srcRect) heroStage.classList.add('is-flip-overlay');
    heroStage.style.display = 'flex';
    document.body.dataset.viewMode = 'building-hero';
    if (allBuildings.length > 1) {
      backBtn.style.display = 'inline-flex';
    }

    if (srcRect) {
      buildingEl.style.transition = 'none';
      buildingEl.classList.add('is-cutaway-veiled');
      buildingEl.style.transformOrigin = '50% 50%';

      const dstRect = buildingEl.getBoundingClientRect();
      const dx = srcRect.left + srcRect.width * 0.5 - (dstRect.left + dstRect.width * 0.5);
      const dy = srcRect.top + srcRect.height * 0.5 - (dstRect.top + dstRect.height * 0.5);
      const scale = Math.max(0.18, Math.min(0.95, srcRect.width / Math.max(1, dstRect.width)));

      buildingEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      buildingEl.style.opacity = '0.94';

      // Force synchronous layout flush for FLIP Invert -> Play
      void buildingEl.offsetWidth;

      buildingEl.style.transition =
        'transform 0.68s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.45s ease';
      buildingEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
      buildingEl.style.opacity = '1';

      // Stage 2: Smoothly unveil cutaway interiors halfway through the zoom
      setTimeout(() => {
        buildingEl.classList.remove('is-cutaway-veiled');
      }, 210);

      setTimeout(() => {
        districtStage.style.display = 'none';
        districtStage.classList.remove('is-entering-building');
        districtCanvas.querySelectorAll('.district-model').forEach((el) => {
          el.classList.remove('is-selected-building');
          el.style.removeProperty('--part-x');
        });
        heroStage.classList.remove('is-flip-overlay');
        window.scrollTo({ top: 0, behavior: 'instant' });
        buildingEl.style.removeProperty('transition');
        buildingEl.style.removeProperty('transform');
        buildingEl.style.removeProperty('opacity');
        transitioning = false;
      }, 700);
    } else {
      districtStage.style.display = 'none';
      transitioning = false;
    }

    if (pushUrl) {
      const nextUrl = `${window.location.pathname}?building=${encodeURIComponent(activeBuildingId)}`;
      window.history.pushState({ buildingId: activeBuildingId }, '', nextUrl);
    }
  }

  function exitToDistrict(pushUrl = true) {
    if (transitioning || navigating || allBuildings.length <= 1) return;
    transitioning = true;

    backBtn.style.display = 'none';
    document.body.classList.remove('is-tall-building');
    document.title = 'Interactive Furniture Store';

    // Smoothly pull hero building back while revealing district stage behind it
    buildingEl.style.transition = 'transform 0.44s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.36s ease';
    buildingEl.style.transformOrigin = '50% 50%';
    buildingEl.style.transform = 'scale(0.62)';
    buildingEl.style.opacity = '0';

    setTimeout(() => {
      heroStage.style.display = 'none';
      buildingEl.style.removeProperty('transition');
      buildingEl.style.removeProperty('transform');
      buildingEl.style.removeProperty('opacity');

      districtStage.style.display = 'flex';
      districtStage.style.opacity = '0';
      document.body.dataset.viewMode = allBuildings.length >= 6 ? 'district' : 'boulevard';
      activeBuildingId = null;

      requestAnimationFrame(() => {
        districtStage.style.opacity = '1';
      });

      setTimeout(() => {
        transitioning = false;
      }, 360);
    }, 320);

    if (pushUrl) {
      window.history.pushState({ buildingId: null }, '', window.location.pathname);
    }
  }

  backBtn.addEventListener('click', () => exitToDistrict(true));

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    renderDistrictList();
  });

  densityBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      densityMode = btn.dataset.density;
      densityBtns.forEach((b) => {
        const active = b.dataset.density === densityMode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      renderDistrictList();
    });
  });

  window.addEventListener('popstate', () => {
    const params = new URLSearchParams(window.location.search);
    const targetBid = params.get('building');
    if (targetBid && allBuildings.some((b) => String(b.id) === String(targetBid))) {
      zoomIntoBuilding(targetBid, null, false);
    } else if (activeBuildingId && allBuildings.length > 1) {
      exitToDistrict(false);
    }
  });

  // ---------------------------------------------------------------------------
  // BOOTSTRAP
  // ---------------------------------------------------------------------------
  async function boot() {
    const resp = await fetch('/api/buildings', { cache: 'no-store' });
    if (!resp.ok) throw new Error('Failed to load building catalog');
    const summary = await resp.json();

    allBuildings = summary.buildings || [];
    purposesList = summary.purposes || [];

    if (allBuildings.length === 0) {
      heroStage.style.display = 'flex';
      districtStage.style.display = 'none';
      floorsContainer.innerHTML =
        '<div style="padding:2rem;text-align:center;color:#645e56;font-size:0.9rem;">No published buildings with floors yet.</div>';
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const requestedBid = params.get('building');

    // TIER 1 (Single Building): Immediately show classic uncluttered hero cutaway
    if (allBuildings.length === 1) {
      districtStage.style.display = 'none';
      backBtn.style.display = 'none';
      document.body.dataset.viewMode = 'single';
      const detail = await fetchBuildingDetail(allBuildings[0].id);
      activeBuildingId = String(allBuildings[0].id);
      mountHeroBuilding(detail);
      heroStage.style.display = 'flex';
      return;
    }

    // TIER 2 (2-5 Boulevard) & TIER 3 (6-100+ District Masterplan)
    // Show floating search, category filters, and Street/Skyline controls whenever 2+ buildings exist
    const showIndex = allBuildings.length >= 2;
    indexBar.style.display = showIndex ? 'flex' : 'none';
    districtStage.classList.toggle('has-index-bar', showIndex);
    if (showIndex) renderPurposePills();
    renderDistrictList();
    setupInfiniteSentinel();

    // Direct deep link into a specific building (e.g. from floor.html "Back to Building")
    if (requestedBid && allBuildings.some((b) => String(b.id) === String(requestedBid))) {
      districtStage.style.display = 'none';
      const detail = await fetchBuildingDetail(requestedBid);
      activeBuildingId = String(requestedBid);
      mountHeroBuilding(detail);
      heroStage.style.display = 'flex';
      backBtn.style.display = 'inline-flex';
      document.body.dataset.viewMode = 'building-hero';
      return;
    }

    heroStage.style.display = 'none';
    districtStage.style.display = 'flex';
    document.body.dataset.viewMode = showIndex ? 'district' : 'boulevard';
  }

  window.addEventListener('pageshow', () => {
    navigating = false;
    transitioning = false;
    buildingEl.classList.remove('is-zooming');
    if (veil) veil.classList.remove('is-active');
  });

  boot().catch((err) => console.error(err));
})();
