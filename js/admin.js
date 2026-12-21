(() => {
  'use strict';

  const esc = (v) => (window.AtelierShell ? window.AtelierShell.escapeHtml(v) : String(v ?? ''));

  // Login Gate & Shell
  const loginScreen = document.getElementById('admin-login-screen');
  const loginForm = document.getElementById('admin-login-form');
  const loginErr = document.getElementById('admin-login-error');
  const appShell = document.getElementById('admin-app-shell');
  const logoutBtn = document.getElementById('admin-logout-btn');

  // Navigation Tabs & Views
  const navTabBtns = document.querySelectorAll('[data-admin-view]');
  const views = {
    floors: document.getElementById('view-floors'),
    sales: document.getElementById('view-sales'),
    customers: document.getElementById('view-customers'),
    feedback: document.getElementById('view-feedback'),
    admins: document.getElementById('view-admins'),
  };
  const feedbackStatusFilter = document.getElementById('feedback-status-filter');
  const adminFeedbackTableEl = document.getElementById('admin-feedback-table');

  // Level 1: Building Catalog Elements
  const buildingSelect = document.getElementById('building-select');
  const buildingSearchInput = document.getElementById('building-search-input');
  const buildingCountBadge = document.getElementById('building-count-badge');
  const buildingNameInput = document.getElementById('building-name-input');
  const buildingPurposeInput = document.getElementById('building-purpose-input');
  const buildingFacadeSelect = document.getElementById('building-facade-select');
  const moveBuildingPrevBtn = document.getElementById('move-building-prev-btn');
  const moveBuildingNextBtn = document.getElementById('move-building-next-btn');
  const deleteBuildingBtn = document.getElementById('delete-building-btn');
  const saveBuildingBtn = document.getElementById('save-building-btn');
  const buildingSaveStatus = document.getElementById('building-save-status');
  const viewStoreLink = document.getElementById('view-store-link');

  const emptyBuildingBox = document.getElementById('empty-building-box');
  const emptyAddFloorBtn = document.getElementById('empty-add-floor-btn');
  const floorEditorBody = document.getElementById('floor-editor-body');
  const floorMetaControls = document.getElementById('floor-meta-controls');

  // Create Building Modal
  const openCreateBuildingBtn = document.getElementById('open-create-building-btn');
  const createBuildingBackdrop = document.getElementById('create-building-backdrop');
  const closeCreateBuildingBtn = document.getElementById('close-create-building-btn');
  const cancelCreateBuildingBtn = document.getElementById('cancel-create-building-btn');
  const createBuildingForm = document.getElementById('create-building-form');
  const newBuildingNameInput = document.getElementById('new-building-name');
  const newBuildingPurposeInput = document.getElementById('new-building-purpose');
  const newBuildingFacadeSelect = document.getElementById('new-building-facade');
  const newBuildingDescInput = document.getElementById('new-building-desc');
  const newBuildingErr = document.getElementById('new-building-error');

  // Floors & Hotspots Elements
  const floorTabsEl = document.getElementById('floor-tabs');
  const floorLabelInput = document.getElementById('floor-label-input');
  const moveFloorDownBtn = document.getElementById('move-floor-down-btn');
  const moveFloorUpBtn = document.getElementById('move-floor-up-btn');
  const deleteFloorBtn = document.getElementById('delete-floor-btn');
  const previewFloorLink = document.getElementById('preview-floor-link');
  const saveBtn = document.getElementById('save-btn');
  const saveStatus = document.getElementById('save-status');

  const stageEl = document.getElementById('admin-stage');
  const stageImg = document.getElementById('stage-img');
  const pinsLayer = document.getElementById('pins-layer');
  const stageModeHint = document.getElementById('stage-mode-hint');

  // Photo Floor Navigation Controls
  const photoNavBar = document.getElementById('photo-nav-bar');
  const photoStyleSelect = document.getElementById('photo-style-select');
  const photoFeelSelect = document.getElementById('photo-feel-select');
  const photoDwellSelect = document.getElementById('photo-dwell-select');
  const photoIntensitySelect = document.getElementById('photo-intensity-select');
  const photoVelocityToggle = document.getElementById('photo-velocity-toggle');
  const photoStyleDesc = document.getElementById('photo-style-desc');
  const photoNavStatus = document.getElementById('photo-nav-status');
  const focalModeBtn = document.getElementById('focal-mode-btn');
  const previewStyleLink = document.getElementById('preview-style-link');
  const saveStyleBtn = document.getElementById('save-style-btn');

  const prevFrameBtn = document.getElementById('prev-frame-btn');
  const nextFrameBtn = document.getElementById('next-frame-btn');
  const frameSlider = document.getElementById('frame-slider');
  const frameReadout = document.getElementById('frame-readout');
  const pauseStatusLabel = document.getElementById('pause-status-label');
  const pauseChipsEl = document.getElementById('pause-chips');
  const roomGalleryBar = document.getElementById('room-gallery-bar');
  const roomGalleryCount = document.getElementById('room-gallery-count');
  const roomGalleryGrid = document.getElementById('room-gallery-grid');
  const addFloorImagesBtn = document.getElementById('add-floor-images-btn');
  const addFloorImagesInput = document.getElementById('add-floor-images-input');

  const frameHotspotsHeading = document.getElementById('frame-hotspots-heading');
  const hotspotListEl = document.getElementById('hotspot-list');
  const hotspotForm = document.getElementById('hotspot-form');

  const fieldName = document.getElementById('field-name');
  const fieldPrice = document.getElementById('field-price');
  const fieldStock = document.getElementById('field-stock');
  const fieldDimensions = document.getElementById('field-dimensions');
  const fieldMaterial = document.getElementById('field-material');
  const fieldDescription = document.getElementById('field-description');
  const fieldX = document.getElementById('field-x');
  const fieldY = document.getElementById('field-y');
  const deleteHotspotBtn = document.getElementById('delete-hotspot-btn');

  // Create Floor Modal
  const openCreateBtn = document.getElementById('open-create-floor-btn');
  const createBackdrop = document.getElementById('create-floor-backdrop');
  const closeCreateBtn = document.getElementById('close-create-floor-btn');
  const cancelCreateBtn = document.getElementById('cancel-create-floor-btn');
  const submitCreateBtn = document.getElementById('submit-create-floor-btn');
  const newFloorLabelInput = document.getElementById('new-floor-label');
  const createFloorBuildingNote = document.getElementById('create-floor-building-note');
  const createPhotoNavFields = document.getElementById('create-photo-nav-fields');
  const newFloorStyleSelect = document.getElementById('new-floor-style');
  const newFloorFeelSelect = document.getElementById('new-floor-feel');
  const newFloorDwellSelect = document.getElementById('new-floor-dwell');
  const newFloorIntensitySelect = document.getElementById('new-floor-intensity');
  const newFloorVelocityToggle = document.getElementById('new-floor-velocity');
  const newFloorStyleDesc = document.getElementById('new-floor-style-desc');
  const modeBtns = document.querySelectorAll('.mode-btn');
  const uploadDropzone = document.getElementById('upload-dropzone');
  const uploadFileInput = document.getElementById('upload-file-input');
  const uploadDropzoneText = document.getElementById('upload-dropzone-text');
  const uploadPreviewGrid = document.getElementById('upload-preview-grid');
  const genProgressBox = document.getElementById('gen-progress-box');
  const genProgressFill = document.getElementById('gen-progress-fill');
  const genProgressText = document.getElementById('gen-progress-text');

  // Sales, Customers, Admins Elements
  const kpiRevenue = document.getElementById('kpi-revenue');
  const kpiOrders = document.getElementById('kpi-orders');
  const kpiUnits = document.getElementById('kpi-units');
  const kpiCustomers = document.getElementById('kpi-customers');
  const ordersStatusFilter = document.getElementById('orders-status-filter');
  const ordersTableEl = document.getElementById('admin-orders-table');
  const topItemsTableEl = document.getElementById('admin-top-items-table');

  const customerSearchInput = document.getElementById('customer-search-input');
  const customersTableEl = document.getElementById('admin-customers-table');
  const customerDetailPanel = document.getElementById('customer-detail-panel');

  const adminsTableEl = document.getElementById('admin-users-table');
  const createAdminForm = document.getElementById('create-admin-form');
  const newAdminErr = document.getElementById('new-admin-error');

  const PHOTO_STYLE_DESC = {
    portal_dolly:
      'Optical push-through toward each room’s doorway focal point with subtle radial motion blur & warm daylight bloom.',
    doorway_iris:
      'Framed architectural pocket-door threshold opens outward directly from each room’s focal doorway.',
    corridor_turn:
      'Perspective 3D corner pivot with realistic directional wall shadow dimming as you turn into the next room.',
    spatial_depth:
      '2.5D spatial parallax separating foreground floor & furniture from far walls as you scroll and subtly move the cursor.',
    steadicam_pan:
      'Horizontal cinema whip-pan whose optical motion blur adapts dynamically to your scroll speed.',
    fluted_glass:
      'Vertical reeded architectural glass partition refracting silhouettes before resolving into razor-sharp 2K clarity.',
    partition_wipe:
      'Architectural frosted-glass divider sweeping smoothly between rooms with opposing depth parallax.',
    louver_sweep:
      'Cascading vertical architectural timber louvers pivot from room to room with sunlit edge glints.',
    horizon_glide:
      'Continuous architectural gallery elevation glide with subtle internal depth parallax and slim mullion divider.',
    vertical_elevator:
      'Cutaway vertical elevation glide with a structural floor-slab divider—especially tactile on portrait mobile.',
    focus_pull:
      'Cinematic optical rack-focus bokeh softening the outgoing room as the next room resolves into crisp 2K focus.',
    daylight_veil:
      'Diagonal shaft of golden natural sunlight washes gently across rooms with calm editorial warmth.',
  };

  let config = null;
  let activeBuildingId = null;
  let activeFloorId = null;
  let currentFrame = 1;
  let selectedHotspotId = null;
  let focalMode = false;
  let navStyleDirty = false;
  let buildingDirty = false;
  let dirty = false;
  let draggingId = null;
  let didDrag = false;
  let allCustomersCache = [];

  let uploadMode = 'images';
  let queuedFiles = [];
  let generating = false;

  function padFrame(n) {
    return String(n).padStart(4, '0');
  }

  function formatMoney(v) {
    return '$' + Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString();
  }

  async function apiJson(url, options = {}) {
    const resp = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const err = new Error(data.error || `Error ${resp.status}`);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function getOrderedBuildingIds() {
    const order = config.buildingOrder || Object.keys(config.buildings || {});
    return order.filter((id) => Boolean(config.buildings && config.buildings[id]));
  }

  function currentBuilding() {
    return activeBuildingId && config.buildings ? config.buildings[activeBuildingId] : null;
  }

  function getOrderedFloorIds(buildingId = activeBuildingId) {
    const order = config.floorOrder || Object.keys(config.floors || {});
    return order.filter((id) => {
      const fl = config.floors && config.floors[id];
      if (!fl) return false;
      if (!buildingId) return true;
      return String(fl.buildingId || '1') === String(buildingId);
    });
  }

  function currentFloor() {
    return activeFloorId ? config.floors[activeFloorId] : null;
  }

  function isPhotoFloor(fl) {
    return Boolean(fl && fl.mode === 'photos');
  }

  function unitWord(fl) {
    return isPhotoFloor(fl) ? 'Room' : 'Frame';
  }

  function setStatus(text) {
    saveStatus.textContent = text;
  }

  function markDirty() {
    dirty = true;
    setStatus('Unsaved changes');
  }

  // ---------------------------------------------------------------------------
  // VIEW SWITCHING
  // ---------------------------------------------------------------------------
  function switchAdminView(name) {
    navTabBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.adminView === name));
    Object.entries(views).forEach(([k, el]) => {
      el.style.display = k === name ? (k === 'floors' ? 'grid' : 'block') : 'none';
    });
    if (name === 'sales') loadSalesView();
    if (name === 'customers') loadCustomersView();
    if (name === 'feedback') loadFeedbackView();
    if (name === 'admins') loadAdminsView();
  }

  navTabBtns.forEach((btn) => btn.addEventListener('click', () => switchAdminView(btn.dataset.adminView)));

  // Right Studio Inspector Sub-Tabs (Hotspots | Floor & Style | Building)
  const inspectorTabBtns = document.querySelectorAll('[data-inspector-tab]');
  const inspectorPanes = {
    hotspots: document.getElementById('inspector-pane-hotspots'),
    floor: document.getElementById('inspector-pane-floor'),
    building: document.getElementById('inspector-pane-building'),
  };

  function switchInspectorTab(tabName) {
    inspectorTabBtns.forEach((b) => {
      const active = b.dataset.inspectorTab === tabName;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    Object.entries(inspectorPanes).forEach(([key, pane]) => {
      if (!pane) return;
      const active = key === tabName;
      pane.hidden = !active;
      pane.classList.toggle('is-active', active);
    });
  }

  inspectorTabBtns.forEach((btn) =>
    btn.addEventListener('click', () => switchInspectorTab(btn.dataset.inspectorTab))
  );

  // ---------------------------------------------------------------------------
  // FLOORS & HOTSPOTS EDITOR
  // ---------------------------------------------------------------------------
  function setPhotoNavStatus(text, state = '') {
    photoNavStatus.textContent = text;
    photoNavStatus.className = `photo-nav-status${state ? ' ' + state : ''}`;
  }

  function renderPhotoNavControls() {
    const fl = currentFloor();
    const show = isPhotoFloor(fl);
    photoNavBar.style.display = show ? 'flex' : 'none';
    if (!show) {
      if (focalMode) {
        focalMode = false;
        focalModeBtn.classList.remove('is-active-tool');
      }
      stageModeHint.textContent = 'Click on the frame to add a circular hotspot · Drag any pin to reposition';
      return;
    }

    const style = fl.transitionStyle || 'portal_dolly';
    const tc = fl.transitionConfig || {};
    const feel = tc.motionFeel || 'architectural_flow';
    const dwell = tc.dwellMotion || 'forward_dolly';
    const intensity = tc.intensity || 'cinematic';
    const vel = tc.velocityReactive !== undefined ? Boolean(tc.velocityReactive) : true;

    photoStyleSelect.value = style;
    photoFeelSelect.value = feel;
    photoDwellSelect.value = dwell;
    photoIntensitySelect.value = intensity;
    photoVelocityToggle.checked = vel;
    photoStyleDesc.textContent = PHOTO_STYLE_DESC[style] || '';

    const previewParams = new URLSearchParams({
      floor: activeFloorId,
      style,
      feel,
      dwell,
      intensity,
      vel: vel ? '1' : '0',
    });
    previewStyleLink.href = `floor.html?${previewParams.toString()}`;
    focalModeBtn.classList.toggle('is-active-tool', focalMode);
    focalModeBtn.textContent = focalMode ? '✓ Setting Focal Point' : '⊕ Set Focal Point';
    saveStyleBtn.textContent = navStyleDirty ? 'Save Style *' : 'Save Style';
    stageModeHint.textContent = focalMode
      ? 'Focal Point Mode: Click on the doorway or vanishing point of this room to aim the camera push'
      : 'Click on the room to add a circular hotspot · Drag any pin to reposition · Dashed gold ring = camera focal target';
  }

  function setBuildingStatus(text, state = '') {
    buildingSaveStatus.textContent = text;
    buildingSaveStatus.className = `photo-nav-status${state ? ' ' + state : ''}`;
  }

  function renderBuildingBar() {
    const bIds = getOrderedBuildingIds();
    const q = (buildingSearchInput.value || '').trim().toLowerCase();
    buildingCountBadge.textContent = String(bIds.length);
    buildingSearchInput.style.display = bIds.length >= 6 ? 'inline-block' : 'none';

    buildingSelect.innerHTML = '';
    bIds.forEach((id) => {
      const b = config.buildings[id];
      const fCount = getOrderedFloorIds(id).length;
      const hay = `${b.name} ${b.purpose || ''}`.toLowerCase();
      if (q && id !== activeBuildingId && !hay.includes(q)) return;
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = `${b.name} (${fCount} ${fCount === 1 ? 'floor' : 'floors'}${b.purpose ? ' · ' + b.purpose : ''})`;
      buildingSelect.appendChild(opt);
    });

    const b = currentBuilding();
    if (b) {
      buildingSelect.value = activeBuildingId;
      buildingNameInput.value = b.name || '';
      buildingPurposeInput.value = b.purpose || '';
      buildingFacadeSelect.value = b.facadeStyle || 'concrete_timber';
      saveBuildingBtn.textContent = buildingDirty ? 'Save Building *' : 'Save Building';

      const pos = bIds.indexOf(activeBuildingId);
      moveBuildingPrevBtn.disabled = pos <= 0;
      moveBuildingNextBtn.disabled = pos === -1 || pos >= bIds.length - 1;
      deleteBuildingBtn.disabled = bIds.length <= 1;
      if (viewStoreLink) {
        viewStoreLink.href = bIds.length > 1 ? `index.html?building=${encodeURIComponent(activeBuildingId)}` : 'index.html';
      }
    }
  }

  function renderFloorTabs() {
    renderBuildingBar();
    const ids = getOrderedFloorIds(activeBuildingId);
    floorTabsEl.innerHTML = '';

    ids.forEach((id, idx) => {
      const fl = config.floors[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tab-btn${id === activeFloorId ? ' is-active' : ''}`;
      btn.textContent = fl.label || `Floor ${String(idx + 1).padStart(2, '0')}`;
      btn.addEventListener('click', () => {
        activeFloorId = id;
        selectedHotspotId = null;
        focalMode = false;
        navStyleDirty = false;
        setPhotoNavStatus('');
        const firstPause = (fl.pauseFrames || [])[0] || 1;
        setFrame(firstPause);
        renderFloorTabs();
      });
      floorTabsEl.appendChild(btn);
    });

    const fl = currentFloor();
    const hasFloors = Boolean(fl && ids.length > 0);
    emptyBuildingBox.style.display = hasFloors ? 'none' : 'flex';
    floorEditorBody.style.display = hasFloors ? 'flex' : 'none';
    floorMetaControls.style.display = hasFloors ? 'flex' : 'none';

    if (hasFloors) {
      floorLabelInput.value = fl.label || '';
      previewFloorLink.href = `floor.html?floor=${encodeURIComponent(activeFloorId)}`;
      previewFloorLink.style.display = 'inline-block';
      const pos = ids.indexOf(activeFloorId);
      moveFloorDownBtn.disabled = pos <= 0;
      moveFloorUpBtn.disabled = pos === -1 || pos >= ids.length - 1;
      const totalStoreFloors = (config.floorOrder || []).filter((fid) => Boolean(config.floors[fid])).length;
      deleteFloorBtn.disabled = totalStoreFloors <= 1;
    } else {
      previewFloorLink.style.display = 'none';
      frameHotspotsHeading.textContent = 'Hotspots';
      hotspotListEl.innerHTML = '<p class="admin-hint">Add a floor to this building first to place furniture hotspots.</p>';
      hotspotForm.style.display = 'none';
    }
    renderPhotoNavControls();
  }

  function setFrame(frameNum) {
    const fl = currentFloor();
    if (!fl) return;
    const maxUnits = isPhotoFloor(fl) ? (fl.rooms || []).length : fl.frameCount;
    currentFrame = Math.max(1, Math.min(maxUnits, Number(frameNum) || 1));

    frameSlider.min = '1';
    frameSlider.max = String(maxUnits);
    frameSlider.value = String(currentFrame);
    frameReadout.textContent = `${unitWord(fl)} ${currentFrame} / ${maxUnits}`;

    if (isPhotoFloor(fl)) {
      const room = (fl.rooms || [])[currentFrame - 1];
      if (room) stageImg.src = `${fl.roomDir}/${room.filename}`;
    } else {
      stageImg.src = `${fl.frameDir}/frame_${padFrame(currentFrame)}.webp`;
    }

    const onThisFrame = getHotspotsForCurrentFrame();
    if (!onThisFrame.some((h) => h.id === selectedHotspotId)) {
      selectedHotspotId = onThisFrame[0]?.id || null;
    }

    renderPauseControls();
    renderRoomGallery();
    renderPins();
    renderHotspotList();
    renderForm();
  }

  async function removeRoomImage(roomIdx) {
    const fl = currentFloor();
    if (!fl || !isPhotoFloor(fl)) return;
    const rooms = fl.rooms || [];
    if (rooms.length <= 1) return;

    const pinCount = (fl.hotspots || []).filter((h) => Number(h.frame) === roomIdx).length;
    const msg =
      pinCount > 0
        ? `Remove Room ${roomIdx} from "${fl.label}"?\n\nThis will also remove ${pinCount} furniture ${pinCount === 1 ? 'hotspot' : 'hotspots'} placed on this image. Remaining rooms and hotspots will re-index automatically.`
        : `Remove Room ${roomIdx} from "${fl.label}"? Remaining rooms will re-index automatically.`;
    if (!window.confirm(msg)) return;

    setStatus(`Removing Room ${roomIdx}...`);
    try {
      const data = await apiJson(
        `/api/floors/${encodeURIComponent(activeFloorId)}/rooms/${roomIdx}`,
        { method: 'DELETE' }
      );
      if (data.floor) {
        config.floors[activeFloorId] = data.floor;
      }
      const nextMax = Math.max(1, (config.floors[activeFloorId]?.rooms || []).length);
      const nextFrame = Math.min(currentFrame, nextMax);
      selectedHotspotId = null;
      setFrame(nextFrame);
      setStatus(`Removed Room ${roomIdx} (${nextMax} ${nextMax === 1 ? 'image' : 'images'} left)`);
    } catch (err) {
      setStatus(`Remove failed: ${err.message}`);
    }
  }

  function renderRoomGallery() {
    const fl = currentFloor();
    if (!roomGalleryBar || !roomGalleryGrid) return;
    if (!fl || !isPhotoFloor(fl)) {
      roomGalleryBar.style.display = 'none';
      return;
    }

    const rooms = fl.rooms || [];
    roomGalleryBar.style.display = 'flex';
    if (roomGalleryCount) roomGalleryCount.textContent = String(rooms.length);
    roomGalleryGrid.innerHTML = '';

    const canDelete = rooms.length > 1;
    rooms.forEach((room, i) => {
      const idx = i + 1;
      const pinCount = (fl.hotspots || []).filter((h) => Number(h.frame) === idx).length;
      const card = document.createElement('div');
      card.className = `room-thumb-card${idx === currentFrame ? ' is-current' : ''}`;

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'room-thumb-select';
      selectBtn.setAttribute('aria-label', `Select Room ${idx}`);
      selectBtn.addEventListener('click', () => setFrame(idx));

      const img = document.createElement('img');
      img.src = `${fl.roomDir}/${room.filename}`;
      img.alt = `Room ${idx}`;
      img.loading = 'lazy';
      img.decoding = 'async';
      selectBtn.appendChild(img);

      const meta = document.createElement('div');
      meta.className = 'room-thumb-meta';
      meta.innerHTML = `<span class="room-thumb-badge">R${idx}</span><span class="room-thumb-pins">${pinCount} ${pinCount === 1 ? 'pin' : 'pins'}</span>`;
      selectBtn.appendChild(meta);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'room-thumb-delete';
      delBtn.disabled = !canDelete;
      delBtn.title = canDelete
        ? `Remove Room ${idx} from floor`
        : 'A floor must keep at least 1 image';
      delBtn.setAttribute('aria-label', `Remove Room ${idx}`);
      delBtn.innerHTML =
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeRoomImage(idx);
      });

      card.appendChild(selectBtn);
      card.appendChild(delBtn);
      roomGalleryGrid.appendChild(card);
    });
  }

  async function appendFloorImages(fileList) {
    const fl = currentFloor();
    if (!fl || !isPhotoFloor(fl)) return;
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;

    const prevCount = (fl.rooms || []).length;
    if (addFloorImagesBtn) {
      addFloorImagesBtn.disabled = true;
      addFloorImagesBtn.textContent = `Uploading ${files.length}...`;
    }
    setStatus(`Optimizing & adding ${files.length} ${files.length === 1 ? 'image' : 'images'}...`);

    try {
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f, f.name));
      const resp = await fetch(`/api/floors/${encodeURIComponent(activeFloorId)}/rooms`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);

      if (data.floor) {
        config.floors[activeFloorId] = data.floor;
      }
      const newCount = (config.floors[activeFloorId]?.rooms || []).length;
      setFrame(Math.min(prevCount + 1, newCount));
      setStatus(`Added ${data.addedCount || files.length} ${files.length === 1 ? 'image' : 'images'} (${newCount} total) ✓`);
    } catch (err) {
      setStatus(`Add images failed: ${err.message}`);
    } finally {
      if (addFloorImagesBtn) {
        addFloorImagesBtn.disabled = false;
        addFloorImagesBtn.textContent = '+ Add Images';
      }
      if (addFloorImagesInput) addFloorImagesInput.value = '';
    }
  }

  if (addFloorImagesBtn && addFloorImagesInput) {
    addFloorImagesBtn.addEventListener('click', () => addFloorImagesInput.click());
    addFloorImagesInput.addEventListener('change', () => {
      if (addFloorImagesInput.files && addFloorImagesInput.files.length > 0) {
        appendFloorImages(addFloorImagesInput.files);
      }
    });
  }

  function getHotspotsForCurrentFrame() {
    const fl = currentFloor();
    if (!fl) return [];
    return (fl.hotspots || []).filter((h) => Number(h.frame) === currentFrame);
  }

  function syncPauseFramesFromHotspots(fl) {
    if (!fl) return [];
    const activeSet = new Set((fl.hotspots || []).map((h) => Number(h.frame)));
    fl.pauseFrames = Array.from(activeSet).sort((a, b) => a - b);
    return fl.pauseFrames;
  }

  function renderPauseControls() {
    const fl = currentFloor();
    if (!fl) return;
    const pauseList = syncPauseFramesFromHotspots(fl);
    const currentCount = getHotspotsForCurrentFrame().length;

    pauseStatusLabel.textContent =
      currentCount > 0
        ? `Auto-pauses here (${currentCount} furniture ${currentCount === 1 ? 'hotspot' : 'hotspots'})`
        : 'Scrolls smoothly past (click on frame to add a hotspot & pause here)';

    pauseChipsEl.innerHTML = '';
    const prefix = isPhotoFloor(fl) ? 'R' : 'F';
    const chipTargets = isPhotoFloor(fl)
      ? Array.from({ length: (fl.rooms || []).length }, (_, i) => i + 1)
      : pauseList;

    chipTargets.forEach((pf) => {
      const count = (fl.hotspots || []).filter((h) => Number(h.frame) === pf).length;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `pause-chip${pf === currentFrame ? ' is-current' : ''}`;
      chip.textContent = `${prefix}${pf} (${count})`;
      chip.addEventListener('click', () => setFrame(pf));
      pauseChipsEl.appendChild(chip);
    });
  }

  function renderPins() {
    pinsLayer.innerHTML = '';
    const fl = currentFloor();
    if (isPhotoFloor(fl)) {
      const room = (fl.rooms || [])[currentFrame - 1];
      if (room && Array.isArray(room.focal) && room.focal.length >= 2) {
        const fp = document.createElement('div');
        fp.className = 'admin-focal-pin';
        fp.style.left = `${(Number(room.focal[0]) * 100).toFixed(1)}%`;
        fp.style.top = `${(Number(room.focal[1]) * 100).toFixed(1)}%`;
        fp.title = `Camera Focal Target (${Math.round(room.focal[0] * 100)}%, ${Math.round(room.focal[1] * 100)}%)`;
        pinsLayer.appendChild(fp);
      }
    }

    const items = getHotspotsForCurrentFrame();
    items.forEach((item, idx) => {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = `admin-pin${item.id === selectedHotspotId ? ' is-selected' : ''}`;
      pin.style.left = `${item.x}%`;
      pin.style.top = `${item.y}%`;
      pin.textContent = String(idx + 1);
      pin.title = item.name || 'Hotspot';

      pin.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        selectedHotspotId = item.id;
        draggingId = item.id;
        didDrag = false;
        pin.setPointerCapture(e.pointerId);
        switchInspectorTab('hotspots');
        renderPins();
        renderHotspotList();
        renderForm();
      });

      pin.addEventListener('pointermove', (e) => {
        if (draggingId !== item.id) return;
        const rect = stageEl.getBoundingClientRect();
        const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
        const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
        item.x = Number(x.toFixed(1));
        item.y = Number(y.toFixed(1));
        pin.style.left = `${item.x}%`;
        pin.style.top = `${item.y}%`;
        fieldX.value = String(item.x);
        fieldY.value = String(item.y);
        didDrag = true;
        markDirty();
      });

      pin.addEventListener('pointerup', (e) => {
        if (draggingId === item.id) {
          draggingId = null;
          pin.releasePointerCapture(e.pointerId);
        }
      });

      pin.addEventListener('click', (e) => e.stopPropagation());
      pinsLayer.appendChild(pin);
    });
  }

  function renderHotspotList() {
    const fl = currentFloor();
    const items = getHotspotsForCurrentFrame();
    frameHotspotsHeading.textContent = `Hotspots on ${unitWord(fl)} ${currentFrame} (${items.length})`;
    hotspotListEl.innerHTML = '';

    if (items.length === 0) {
      const note = document.createElement('p');
      note.className = 'admin-hint';
      note.textContent = 'No hotspots here yet. Click anywhere on the preview to place one.';
      hotspotListEl.appendChild(note);
      return;
    }

    items.forEach((item, idx) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `hotspot-list-item${item.id === selectedHotspotId ? ' is-selected' : ''}`;
      row.innerHTML = `<span>${idx + 1}. ${esc(item.name || 'Untitled Item')}</span><span class="hotspot-list-price">${esc(formatMoney(item.price))}</span>`;
      row.addEventListener('click', () => {
        selectedHotspotId = item.id;
        renderPins();
        renderHotspotList();
        renderForm();
      });
      hotspotListEl.appendChild(row);
    });
  }

  function getSelectedHotspot() {
    const fl = currentFloor();
    if (!fl || !selectedHotspotId) return null;
    return (fl.hotspots || []).find((h) => h.id === selectedHotspotId) || null;
  }

  function renderForm() {
    const item = getSelectedHotspot();
    if (!item) {
      hotspotForm.style.display = 'none';
      return;
    }
    hotspotForm.style.display = 'flex';
    fieldName.value = item.name || '';
    fieldPrice.value = item.price ?? '';
    fieldStock.value = item.stockQty ?? 20;
    fieldDimensions.value = item.dimensions || '';
    fieldMaterial.value = item.material || '';
    fieldDescription.value = item.description || '';
    fieldX.value = item.x ?? 50;
    fieldY.value = item.y ?? 50;
  }

  // --- Level 1: Building Controls ---
  buildingSelect.addEventListener('change', () => {
    activeBuildingId = buildingSelect.value;
    buildingDirty = false;
    setBuildingStatus('');
    selectedHotspotId = null;
    focalMode = false;
    navStyleDirty = false;
    setPhotoNavStatus('');

    const bFloorIds = getOrderedFloorIds(activeBuildingId);
    activeFloorId = bFloorIds[0] || null;
    renderFloorTabs();
    const fl = currentFloor();
    if (fl) setFrame((fl.pauseFrames || [])[0] || 1);
  });

  buildingSearchInput.addEventListener('input', () => renderBuildingBar());

  function markBuildingDraft() {
    const b = currentBuilding();
    if (!b) return;
    b.name = buildingNameInput.value;
    b.purpose = buildingPurposeInput.value;
    b.facadeStyle = buildingFacadeSelect.value;
    buildingDirty = true;
    markDirty();
    setBuildingStatus('Unsaved — click Save Building', 'is-unsaved');
    renderBuildingBar();
  }

  buildingNameInput.addEventListener('input', markBuildingDraft);
  buildingPurposeInput.addEventListener('input', markBuildingDraft);
  buildingFacadeSelect.addEventListener('change', markBuildingDraft);

  saveBuildingBtn.addEventListener('click', async () => {
    const b = currentBuilding();
    if (!b) return;
    saveBuildingBtn.disabled = true;
    saveBuildingBtn.textContent = 'Saving...';
    setBuildingStatus('Saving building...', '');
    try {
      const res = await apiJson(`/api/buildings/${encodeURIComponent(activeBuildingId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: buildingNameInput.value.trim(),
          purpose: buildingPurposeInput.value.trim(),
          facadeStyle: buildingFacadeSelect.value,
          description: b.description || '',
          isPublished: b.isPublished !== false,
        }),
      });
      config.buildings[activeBuildingId] = { ...b, ...res.building };
      buildingDirty = false;
      setBuildingStatus(`Saved (${res.building.name}) ✓`, 'is-saved');
      setStatus('Building saved ✓');
    } catch (err) {
      setBuildingStatus(err.message, 'is-error');
      setStatus(err.message);
    } finally {
      saveBuildingBtn.disabled = false;
      renderBuildingBar();
    }
  });

  async function moveActiveBuilding(delta) {
    const bIds = getOrderedBuildingIds();
    const idx = bIds.indexOf(activeBuildingId);
    const target = idx + delta;
    if (idx === -1 || target < 0 || target >= bIds.length) return;
    const [moved] = bIds.splice(idx, 1);
    bIds.splice(target, 0, moved);
    config.buildingOrder = bIds;
    renderBuildingBar();
    try {
      await apiJson('/api/buildings/reorder', {
        method: 'POST',
        body: JSON.stringify({ buildingOrder: bIds }),
      });
      setBuildingStatus('Order saved ✓', 'is-saved');
    } catch (err) {
      setBuildingStatus(err.message, 'is-error');
    }
  }

  moveBuildingPrevBtn.addEventListener('click', () => moveActiveBuilding(-1));
  moveBuildingNextBtn.addEventListener('click', () => moveActiveBuilding(1));

  deleteBuildingBtn.addEventListener('click', async () => {
    const b = currentBuilding();
    if (!b) return;
    const fCount = getOrderedFloorIds(activeBuildingId).length;
    const msg =
      fCount > 0
        ? `Delete building "${b.name}" and all ${fCount} ${fCount === 1 ? 'floor' : 'floors'} inside it?`
        : `Delete building "${b.name}"?`;
    if (!window.confirm(msg)) return;
    deleteBuildingBtn.disabled = true;
    setBuildingStatus('Deleting...', '');
    try {
      await apiJson(`/api/buildings/${encodeURIComponent(activeBuildingId)}`, { method: 'DELETE' });
      activeBuildingId = null;
      activeFloorId = null;
      buildingDirty = false;
      await loadConfig();
      setStatus('Building deleted ✓');
    } catch (err) {
      deleteBuildingBtn.disabled = false;
      setBuildingStatus(err.message, 'is-error');
    }
  });

  // --- Create Building Modal ---
  function openCreateBuildingModal() {
    createBuildingForm.reset();
    newBuildingErr.textContent = '';
    createBuildingBackdrop.classList.add('is-open');
    newBuildingNameInput.focus();
  }

  function closeCreateBuildingModal() {
    createBuildingBackdrop.classList.remove('is-open');
  }

  openCreateBuildingBtn.addEventListener('click', openCreateBuildingModal);
  closeCreateBuildingBtn.addEventListener('click', closeCreateBuildingModal);
  cancelCreateBuildingBtn.addEventListener('click', closeCreateBuildingModal);
  createBuildingBackdrop.addEventListener('click', (e) => {
    if (e.target === createBuildingBackdrop) closeCreateBuildingModal();
  });

  createBuildingForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    newBuildingErr.textContent = '';
    try {
      const res = await apiJson('/api/buildings', {
        method: 'POST',
        body: JSON.stringify({
          name: newBuildingNameInput.value.trim(),
          purpose: newBuildingPurposeInput.value.trim(),
          facadeStyle: newBuildingFacadeSelect.value,
          description: newBuildingDescInput.value.trim(),
        }),
      });
      closeCreateBuildingModal();
      await loadConfig(null, res.building.id);
      setBuildingStatus(`Created "${res.building.name}" ✓`, 'is-saved');
      setStatus(`Building created ✓`);
    } catch (err) {
      newBuildingErr.textContent = err.message;
    }
  });

  emptyAddFloorBtn.addEventListener('click', () => openCreateModal());

  floorLabelInput.addEventListener('input', () => {
    const fl = currentFloor();
    if (!fl) return;
    fl.label = floorLabelInput.value;
    markDirty();
    renderFloorTabs();
  });

  function moveActiveFloor(delta) {
    const bFloors = getOrderedFloorIds(activeBuildingId);
    const idx = bFloors.indexOf(activeFloorId);
    const target = idx + delta;
    if (idx === -1 || target < 0 || target >= bFloors.length) return;
    const swapWithId = bFloors[target];
    const fullOrder = [...(config.floorOrder || Object.keys(config.floors || {}))];
    const posA = fullOrder.indexOf(activeFloorId);
    const posB = fullOrder.indexOf(swapWithId);
    if (posA === -1 || posB === -1) return;
    fullOrder[posA] = swapWithId;
    fullOrder[posB] = activeFloorId;
    config.floorOrder = fullOrder;
    markDirty();
    renderFloorTabs();
  }

  moveFloorDownBtn.addEventListener('click', () => moveActiveFloor(-1));
  moveFloorUpBtn.addEventListener('click', () => moveActiveFloor(1));

  deleteFloorBtn.addEventListener('click', async () => {
    const fl = currentFloor();
    if (!fl || !window.confirm(`Delete "${fl.label}" from the building?`)) return;
    deleteFloorBtn.disabled = true;
    setStatus('Deleting floor...');
    try {
      await apiJson(`/api/floors/${encodeURIComponent(activeFloorId)}`, { method: 'DELETE' });
      activeFloorId = null;
      navStyleDirty = false;
      setPhotoNavStatus('');
      await loadConfig();
      setStatus('Floor deleted ✓');
    } catch (err) {
      deleteFloorBtn.disabled = false;
      setStatus(err.message);
    }
  });

  function syncPhotoNavDraft() {
    const fl = currentFloor();
    if (!fl || !isPhotoFloor(fl)) return;
    fl.transitionStyle = photoStyleSelect.value;
    fl.transitionConfig = {
      ...(fl.transitionConfig || {}),
      intensity: photoIntensitySelect.value,
      motionFeel: photoFeelSelect.value,
      dwellMotion: photoDwellSelect.value,
      velocityReactive: Boolean(photoVelocityToggle.checked),
    };
    navStyleDirty = true;
    markDirty();
    setPhotoNavStatus('Unsaved — click Save Style', 'is-unsaved');
    renderPhotoNavControls();
  }

  photoStyleSelect.addEventListener('change', syncPhotoNavDraft);
  photoFeelSelect.addEventListener('change', syncPhotoNavDraft);
  photoDwellSelect.addEventListener('change', syncPhotoNavDraft);
  photoIntensitySelect.addEventListener('change', syncPhotoNavDraft);
  photoVelocityToggle.addEventListener('change', syncPhotoNavDraft);

  async function saveFloorNavigationStyle() {
    const fl = currentFloor();
    if (!fl || !isPhotoFloor(fl)) return;

    const chosenStyle = photoStyleSelect.value;
    const chosenConfig = {
      ...(fl.transitionConfig || {}),
      intensity: photoIntensitySelect.value,
      motionFeel: photoFeelSelect.value,
      dwellMotion: photoDwellSelect.value,
      velocityReactive: Boolean(photoVelocityToggle.checked),
    };
    fl.transitionStyle = chosenStyle;
    fl.transitionConfig = chosenConfig;

    saveStyleBtn.disabled = true;
    saveStyleBtn.textContent = 'Saving...';
    setPhotoNavStatus('Saving to database...', '');
    setStatus('Saving style...');

    try {
      let savedViaPatch = false;
      try {
        await apiJson(`/api/floors/${encodeURIComponent(activeFloorId)}/navigation`, {
          method: 'PATCH',
          body: JSON.stringify({
            transitionStyle: fl.transitionStyle,
            transitionConfig: fl.transitionConfig,
            rooms: fl.rooms || [],
          }),
        });
        savedViaPatch = true;
      } catch (patchErr) {
        if (patchErr.status === 404) {
          // Fallback if server was not restarted yet — persist via /api/config and verify
          await apiJson('/api/config', { method: 'POST', body: JSON.stringify(config) });
        } else {
          throw patchErr;
        }
      }

      // Verify round-trip from PostgreSQL so stale server processes are caught immediately
      const verified = await apiJson('/api/config');
      const savedFloor = verified.floors && verified.floors[activeFloorId];
      if (!savedViaPatch && (!savedFloor || savedFloor.transitionStyle !== chosenStyle)) {
        throw new Error('Server is running an older version — restart server.py 8080 and try again.');
      }

      navStyleDirty = false;
      setPhotoNavStatus(`Saved (${fl.label}) ✓`, 'is-saved');
      setStatus('Style saved ✓');
    } catch (err) {
      setPhotoNavStatus(err.message, 'is-error');
      setStatus(err.message);
    } finally {
      saveStyleBtn.disabled = false;
      renderPhotoNavControls();
    }
  }

  saveStyleBtn.addEventListener('click', saveFloorNavigationStyle);

  focalModeBtn.addEventListener('click', () => {
    const fl = currentFloor();
    if (!fl || !isPhotoFloor(fl)) return;
    focalMode = !focalMode;
    renderPhotoNavControls();
  });

  stageEl.addEventListener('click', (e) => {
    if (didDrag) {
      didDrag = false;
      return;
    }
    const fl = currentFloor();
    if (!fl) return;
    const rect = stageEl.getBoundingClientRect();
    const x = Number(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)).toFixed(1));
    const y = Number(Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)).toFixed(1));

    if (focalMode && isPhotoFloor(fl)) {
      const room = (fl.rooms || [])[currentFrame - 1];
      if (room) {
        room.focal = [Number((x / 100).toFixed(3)), Number((y / 100).toFixed(3))];
        navStyleDirty = true;
        markDirty();
        renderPins();
        setPhotoNavStatus(`Room ${currentFrame} focal → ${x}%, ${y}% (click Save Style)`, 'is-unsaved');
        renderPhotoNavControls();
      }
      return;
    }

    const newItem = {
      id: `f${fl.id}-item-${Date.now()}`,
      frame: currentFrame,
      x,
      y,
      name: 'New Furniture Item',
      price: 450,
      stockQty: 20,
      material: '',
      dimensions: '',
      description: '',
    };

    fl.hotspots.push(newItem);
    syncPauseFramesFromHotspots(fl);
    selectedHotspotId = newItem.id;
    switchInspectorTab('hotspots');
    markDirty();
    renderPauseControls();
    renderRoomGallery();
    renderPins();
    renderHotspotList();
    renderForm();
    fieldName.focus();
    fieldName.select();
  });

  frameSlider.addEventListener('input', () => setFrame(frameSlider.value));
  prevFrameBtn.addEventListener('click', () => setFrame(currentFrame - 1));
  nextFrameBtn.addEventListener('click', () => setFrame(currentFrame + 1));

  function syncFormToItem() {
    const item = getSelectedHotspot();
    if (!item) return;
    item.name = fieldName.value;
    item.price = Number(fieldPrice.value) || 0;
    item.stockQty = Math.max(0, parseInt(fieldStock.value || '0', 10));
    item.dimensions = fieldDimensions.value;
    item.material = fieldMaterial.value;
    item.description = fieldDescription.value;
    item.x = Number(Math.max(0, Math.min(100, parseFloat(fieldX.value) || 0)).toFixed(1));
    item.y = Number(Math.max(0, Math.min(100, parseFloat(fieldY.value) || 0)).toFixed(1));
    markDirty();
    renderPins();
    renderHotspotList();
  }

  [fieldName, fieldPrice, fieldStock, fieldDimensions, fieldMaterial, fieldDescription, fieldX, fieldY].forEach((input) =>
    input.addEventListener('input', syncFormToItem)
  );

  deleteHotspotBtn.addEventListener('click', () => {
    const fl = currentFloor();
    if (!fl || !selectedHotspotId) return;
    fl.hotspots = fl.hotspots.filter((h) => h.id !== selectedHotspotId);
    syncPauseFramesFromHotspots(fl);
    selectedHotspotId = getHotspotsForCurrentFrame()[0]?.id || null;
    markDirty();
    renderPauseControls();
    renderRoomGallery();
    renderPins();
    renderHotspotList();
    renderForm();
  });

  async function saveConfig() {
    setStatus('Saving...');
    try {
      await apiJson('/api/config', { method: 'POST', body: JSON.stringify(config) });
      dirty = false;
      navStyleDirty = false;
      if (isPhotoFloor(currentFloor())) {
        setPhotoNavStatus('Saved ✓', 'is-saved');
        renderPhotoNavControls();
      }
      setStatus('Saved ✓');
    } catch (err) {
      setStatus(err.message);
    }
  }

  saveBtn.addEventListener('click', saveConfig);
  hotspotForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveConfig();
  });

  // ---------------------------------------------------------------------------
  // VIEW 2: SALES & ORDERS
  // ---------------------------------------------------------------------------
  async function loadSalesView() {
    try {
      const status = ordersStatusFilter.value || 'all';
      const [ovRes, ordRes] = await Promise.all([
        apiJson('/api/admin/overview'),
        apiJson(`/api/admin/orders?status=${encodeURIComponent(status)}`),
      ]);
      const ov = ovRes.overview;
      kpiRevenue.textContent = formatMoney(ov.totalRevenue);
      kpiOrders.textContent = String(ov.totalOrders);
      kpiUnits.textContent = String(ov.totalUnitsSold);
      kpiCustomers.textContent = String(ov.totalCustomers);

      // Sold furniture breakdown
      if (!ov.topItems.length) {
        topItemsTableEl.innerHTML = '<p class="admin-hint">No furniture items sold yet.</p>';
      } else {
        topItemsTableEl.innerHTML = `
          <table class="data-table">
            <thead><tr><th>Furniture Item</th><th>Floor</th><th>Sold</th><th>Revenue</th></tr></thead>
            <tbody>
              ${ov.topItems
                .map(
                  (it) => `
                <tr>
                  <td><strong>${esc(it.name)}</strong></td>
                  <td>${esc(it.floorLabel)}</td>
                  <td style="font-family:var(--font-mono);">${esc(it.unitsSold)}</td>
                  <td style="font-family:var(--font-mono);">${esc(formatMoney(it.revenue))}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>`;
      }

      // Orders table
      const orders = ordRes.orders || [];
      if (!orders.length) {
        ordersTableEl.innerHTML = '<p class="admin-hint">No orders matching this filter yet.</p>';
      } else {
        ordersTableEl.innerHTML = `
          <table class="data-table">
            <thead>
              <tr><th>Order</th><th>Customer</th><th>Items</th><th>Delivery &amp; Card</th><th>Total</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${orders
                .map(
                  (o) => `
                <tr>
                  <td>
                    <strong style="font-family:var(--font-mono);font-size:0.78rem;">${esc(o.orderNumber)}</strong>
                    <div class="admin-hint">${esc(formatDate(o.createdAt))}</div>
                  </td>
                  <td>
                    <strong>${esc(o.customerName)}</strong>
                    <div class="admin-hint">${esc(o.customerEmail)}</div>
                  </td>
                  <td>${o.items.map((i) => `${esc(i.quantity)}× ${esc(i.name)}`).join('<br/>')}</td>
                  <td>
                    <div>${esc(o.shippingAddress.city)}, ${esc(o.shippingAddress.country)}</div>
                    <div class="admin-hint">${esc(o.paymentMethod.brand)} •••• ${esc(o.paymentMethod.last4)}</div>
                  </td>
                  <td style="font-family:var(--font-mono);">${esc(formatMoney(o.total))}</td>
                  <td>
                    <select class="status-select" data-order-id="${esc(o.id)}">
                      ${['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled']
                        .map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${s}</option>`)
                        .join('')}
                    </select>
                  </td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>`;

        ordersTableEl.querySelectorAll('select[data-order-id]').forEach((sel) => {
          sel.addEventListener('change', async () => {
            try {
              await apiJson(`/api/admin/orders/${sel.dataset.orderId}`, {
                method: 'PATCH',
                body: JSON.stringify({ status: sel.value }),
              });
              setStatus('Order updated ✓');
              loadSalesView();
            } catch (err) {
              setStatus(err.message);
            }
          });
        });
      }
    } catch (err) {
      ordersTableEl.innerHTML = `<p class="form-error-dark">${esc(err.message)}</p>`;
    }
  }

  ordersStatusFilter.addEventListener('change', loadSalesView);

  // ---------------------------------------------------------------------------
  // VIEW 3: CUSTOMERS & COMPLETE HISTORY
  // ---------------------------------------------------------------------------
  function renderCustomersTable(filterText = '') {
    const q = filterText.trim().toLowerCase();
    const list = q
      ? allCustomersCache.filter(
          (c) => c.fullName.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)
        )
      : allCustomersCache;

    if (!list.length) {
      customersTableEl.innerHTML = '<p class="admin-hint">No registered customers found.</p>';
      return;
    }

    customersTableEl.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Customer</th><th>Phone</th><th>Orders</th><th>Total Spent</th></tr></thead>
        <tbody>
          ${list
            .map(
              (c) => `
            <tr class="is-clickable" data-customer-id="${esc(c.id)}">
              <td><strong>${esc(c.fullName)}</strong><div class="admin-hint">${esc(c.email)}</div></td>
              <td>${esc(c.phone || '—')}</td>
              <td style="font-family:var(--font-mono);">${esc(c.orderCount)}</td>
              <td style="font-family:var(--font-mono);">${esc(formatMoney(c.totalSpent))}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`;

    customersTableEl.querySelectorAll('tr[data-customer-id]').forEach((row) => {
      row.addEventListener('click', () => loadCustomerDetail(row.dataset.customerId));
    });
  }

  async function loadCustomersView() {
    try {
      const res = await apiJson('/api/admin/customers');
      allCustomersCache = res.customers || [];
      renderCustomersTable(customerSearchInput.value);
    } catch (err) {
      customersTableEl.innerHTML = `<p class="form-error-dark">${esc(err.message)}</p>`;
    }
  }

  customerSearchInput.addEventListener('input', () => renderCustomersTable(customerSearchInput.value));

  async function loadCustomerDetail(customerId) {
    customerDetailPanel.innerHTML = '<p class="admin-hint">Loading customer history...</p>';
    try {
      const data = await apiJson(`/api/admin/customers/${encodeURIComponent(customerId)}`);
      const c = data.customer;
      const addrHtml = data.addresses.length
        ? data.addresses
            .map(
              (a) =>
                `<div class="saved-card-item"><div><strong>${esc(a.label)} — ${esc(a.recipientName)}</strong><div class="admin-hint">${esc(a.streetLine1)}, ${esc(a.city)} ${esc(a.postalCode)}, ${esc(a.country)} · ${esc(a.phone)}</div></div></div>`
            )
            .join('')
        : '<p class="admin-hint">No saved delivery addresses.</p>';

      const cardHtml = data.cards.length
        ? data.cards
            .map(
              (card) =>
                `<div class="saved-card-item"><div><strong>${esc(card.brand)} •••• ${esc(card.last4)}</strong><div class="admin-hint">${esc(card.cardholderName)} · Exp ${esc(String(card.expMonth).padStart(2, '0'))}/${esc(card.expYear)}</div></div></div>`
            )
            .join('')
        : '<p class="admin-hint">No saved payment cards.</p>';

      const cartHtml = data.cart.items.length
        ? data.cart.items
            .map((it) => `<div>${esc(it.quantity)}× ${esc(it.name)} (${esc(it.floorLabel)}) — ${esc(formatMoney(it.lineTotal))}</div>`)
            .join('')
        : '<p class="admin-hint">Cart is empty.</p>';

      const ordersHtml = data.orders.length
        ? data.orders
            .map(
              (o) => `
            <div class="saved-card-item" style="flex-direction:column;gap:0.4rem;">
              <div style="width:100%;display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-family:var(--font-mono);font-size:0.8rem;">${esc(o.orderNumber)}</strong>
                <span class="status-pill status-${esc(o.status)}">${esc(o.status)} · ${esc(formatMoney(o.total))}</span>
              </div>
              <div class="admin-hint">${esc(formatDate(o.createdAt))} · ${esc(o.paymentMethod.brand)} •••• ${esc(o.paymentMethod.last4)}</div>
              <div style="font-size:0.84rem;">${o.items.map((i) => `${esc(i.quantity)}× ${esc(i.name)}`).join(', ')}</div>
            </div>`
            )
            .join('')
        : '<p class="admin-hint">No past orders yet.</p>';

      customerDetailPanel.innerHTML = `
        <span class="admin-section-title">Customer Profile</span>
        <div>
          <strong style="font-size:1.1rem;">${esc(c.fullName)}</strong>
          <div class="admin-hint">${esc(c.email)}${c.phone ? ' · ' + esc(c.phone) : ''}</div>
          <div class="admin-hint">Joined: ${esc(formatDate(c.createdAt))} · Last Login: ${esc(formatDate(c.lastLoginAt))}</div>
        </div>
        <span class="admin-section-title">Order History (${data.orders.length})</span>
        <div style="display:flex;flex-direction:column;gap:0.55rem;">${ordersHtml}</div>
        <span class="admin-section-title">Active Cart (${data.cart.totalCount})</span>
        <div style="font-size:0.86rem;">${cartHtml}</div>
        <span class="admin-section-title">Delivery Addresses (${data.addresses.length})</span>
        <div style="display:flex;flex-direction:column;gap:0.45rem;">${addrHtml}</div>
        <span class="admin-section-title">Saved Cards (${data.cards.length})</span>
        <div style="display:flex;flex-direction:column;gap:0.45rem;">${cardHtml}</div>
      `;
    } catch (err) {
      customerDetailPanel.innerHTML = `<p class="form-error-dark">${esc(err.message)}</p>`;
    }
  }

  // ---------------------------------------------------------------------------
  // VIEW 4: SDG 9.c ACCESSIBILITY & COMMUNITY FEEDBACK CRUD
  // ---------------------------------------------------------------------------
  async function loadFeedbackView() {
    if (!adminFeedbackTableEl) return;
    try {
      const st = feedbackStatusFilter ? feedbackStatusFilter.value : 'all';
      const qs = st && st !== 'all' ? `?status=${encodeURIComponent(st)}` : '';
      const res = await apiJson(`/api/admin/feedback${qs}`);
      const items = res.items || [];
      if (!items.length) {
        adminFeedbackTableEl.innerHTML = '<p class="admin-hint">No accessibility reports or inquiries matching this filter.</p>';
        return;
      }

      adminFeedbackTableEl.innerHTML = `
        <table class="data-table">
          <thead>
            <tr><th>Code &amp; Date</th><th>Reporter</th><th>Category &amp; Message</th><th>Status &amp; Studio Response</th><th>Action</th></tr>
          </thead>
          <tbody>
            ${items
              .map(
                (it) => `
              <tr data-fb-row="${esc(it.id)}">
                <td>
                  <strong style="font-family:var(--font-mono);font-size:0.78rem;">${esc(it.trackingCode)}</strong>
                  <div class="admin-hint">${esc(formatDate(it.createdAt))}</div>
                </td>
                <td>
                  <strong>${esc(it.reporterName)}</strong>
                  <div class="admin-hint">${esc(it.reporterEmail)}</div>
                </td>
                <td style="max-width:340px;">
                  <div class="admin-hint" style="text-transform:uppercase;font-size:0.68rem;">${esc(it.category)}${it.pageUrl ? ' · ' + esc(it.pageUrl) : ''}</div>
                  <strong>${esc(it.subject)}</strong>
                  <div style="font-size:0.84rem;margin-top:0.2rem;">${esc(it.message)}</div>
                </td>
                <td style="min-width:220px;">
                  <select class="status-select" data-fb-status="${esc(it.id)}" style="width:100%;margin-bottom:0.4rem;">
                    ${['open', 'in_review', 'resolved']
                      .map((s) => `<option value="${s}" ${s === it.status ? 'selected' : ''}>${s}</option>`)
                      .join('')}
                  </select>
                  <input type="text" class="floor-label-input" data-fb-reply="${esc(it.id)}" value="${esc(it.adminResponse || '')}" placeholder="Public studio response..." style="width:100%;" />
                </td>
                <td>
                  <div style="display:flex;flex-direction:column;gap:0.35rem;">
                    <button type="button" class="admin-btn admin-btn-sm admin-btn-primary" data-fb-save="${esc(it.id)}">Update</button>
                    <button type="button" class="admin-btn admin-btn-sm admin-btn-danger" data-fb-del="${esc(it.id)}">Delete</button>
                  </div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      adminFeedbackTableEl.querySelectorAll('[data-fb-save]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.fbSave;
          const stSel = adminFeedbackTableEl.querySelector(`[data-fb-status="${id}"]`);
          const repInp = adminFeedbackTableEl.querySelector(`[data-fb-reply="${id}"]`);
          btn.disabled = true;
          try {
            await apiJson(`/api/admin/feedback/${encodeURIComponent(id)}`, {
              method: 'PATCH',
              body: JSON.stringify({ status: stSel.value, adminResponse: repInp.value }),
            });
            setStatus('Feedback updated ✓');
            loadFeedbackView();
          } catch (err) {
            setStatus(err.message);
            btn.disabled = false;
          }
        });
      });

      adminFeedbackTableEl.querySelectorAll('[data-fb-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.fbDel;
          if (!window.confirm('Delete this feedback record permanently?')) return;
          try {
            await apiJson(`/api/admin/feedback/${encodeURIComponent(id)}`, { method: 'DELETE' });
            setStatus('Feedback deleted');
            loadFeedbackView();
          } catch (err) {
            setStatus(err.message);
          }
        });
      });
    } catch (err) {
      adminFeedbackTableEl.innerHTML = `<p class="form-error-dark">${esc(err.message)}</p>`;
    }
  }

  if (feedbackStatusFilter) {
    feedbackStatusFilter.addEventListener('change', loadFeedbackView);
  }

  // ---------------------------------------------------------------------------
  // VIEW 4: ADMIN USERS
  // ---------------------------------------------------------------------------
  async function loadAdminsView() {
    try {
      const res = await apiJson('/api/admin/admins');
      adminsTableEl.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Name</th><th>Email</th><th>Created</th><th>Last Login</th></tr></thead>
          <tbody>
            ${res.admins
              .map(
                (a) => `
              <tr>
                <td><strong>${esc(a.fullName)}</strong></td>
                <td>${esc(a.email)}</td>
                <td>${esc(formatDate(a.createdAt))}</td>
                <td>${esc(formatDate(a.lastLoginAt))}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>`;
    } catch (err) {
      adminsTableEl.innerHTML = `<p class="form-error-dark">${esc(err.message)}</p>`;
    }
  }

  createAdminForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    newAdminErr.textContent = '';
    try {
      await apiJson('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          fullName: document.getElementById('new-admin-name').value.trim(),
          email: document.getElementById('new-admin-email').value.trim(),
          password: document.getElementById('new-admin-password').value,
        }),
      });
      createAdminForm.reset();
      setStatus('Admin created ✓');
      await loadAdminsView();
    } catch (err) {
      newAdminErr.textContent = err.message;
    }
  });

  // ---------------------------------------------------------------------------
  // CREATE NEW FLOOR MODAL
  // ---------------------------------------------------------------------------
  function clearQueuedFiles() {
    queuedFiles.forEach((q) => {
      if (q.previewUrl) URL.revokeObjectURL(q.previewUrl);
    });
    queuedFiles = [];
    uploadFileInput.value = '';
    renderUploadPreviews();
  }

  function openCreateModal() {
    const b = currentBuilding();
    const nextNum = String(getOrderedFloorIds(activeBuildingId).length + 1).padStart(2, '0');
    newFloorLabelInput.value = `Floor ${nextNum}`;
    if (createFloorBuildingNote) {
      createFloorBuildingNote.textContent = b
        ? `Adding floor to building: ${b.name}${b.purpose ? ' (' + b.purpose + ')' : ''}`
        : '';
    }
    setUploadMode('images');
    clearQueuedFiles();
    genProgressBox.classList.remove('is-visible');
    genProgressFill.style.width = '0%';
    submitCreateBtn.disabled = false;
    createBackdrop.classList.add('is-open');
  }

  function closeCreateModal() {
    if (generating) return;
    createBackdrop.classList.remove('is-open');
  }

  function setUploadMode(mode) {
    uploadMode = mode;
    modeBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.mode === mode));
    createPhotoNavFields.style.display = mode === 'images' ? 'flex' : 'none';
    newFloorStyleDesc.textContent = PHOTO_STYLE_DESC[newFloorStyleSelect.value] || '';
    clearQueuedFiles();
    if (mode === 'images') {
      uploadFileInput.accept = 'image/*';
      uploadFileInput.multiple = true;
      uploadDropzoneText.textContent = 'Click or drop room images here (JPG, PNG, WebP — no limit)';
    } else {
      uploadFileInput.accept = 'video/mp4,video/quicktime,video/*';
      uploadFileInput.multiple = false;
      uploadDropzoneText.textContent = 'Click or drop 1 walkthrough video file here (.mp4, .mov)';
    }
  }

  newFloorStyleSelect.addEventListener('change', () => {
    newFloorStyleDesc.textContent = PHOTO_STYLE_DESC[newFloorStyleSelect.value] || '';
  });

  function addFilesToQueue(fileList) {
    const incoming = Array.from(fileList || []);
    if (uploadMode === 'video') {
      clearQueuedFiles();
      if (incoming[0]) queuedFiles.push({ file: incoming[0], previewUrl: null });
    } else {
      incoming.forEach((file) => {
        if (!file.type.startsWith('image/')) return;
        queuedFiles.push({ file, previewUrl: URL.createObjectURL(file) });
      });
    }
    renderUploadPreviews();
  }

  function renderUploadPreviews() {
    uploadPreviewGrid.innerHTML = '';
    queuedFiles.forEach((entry, idx) => {
      const card = document.createElement('div');
      card.className = 'upload-thumb';
      if (entry.previewUrl) {
        const img = document.createElement('img');
        img.src = entry.previewUrl;
        img.alt = entry.file.name;
        card.appendChild(img);
      } else {
        const vidLabel = document.createElement('div');
        vidLabel.style.cssText = 'padding:1rem;color:#fff;font-size:0.75rem;word-break:break-all;';
        vidLabel.textContent = entry.file.name;
        card.appendChild(vidLabel);
      }

      const bar = document.createElement('div');
      bar.className = 'upload-thumb-bar';
      const idxLabel = document.createElement('span');
      idxLabel.textContent = uploadMode === 'images' ? `Room ${idx + 1}` : 'Video';
      const actions = document.createElement('div');
      actions.className = 'upload-thumb-actions';

      if (uploadMode === 'images') {
        const leftBtn = document.createElement('button');
        leftBtn.type = 'button';
        leftBtn.textContent = '←';
        leftBtn.disabled = idx === 0;
        leftBtn.addEventListener('click', () => {
          const [m] = queuedFiles.splice(idx, 1);
          queuedFiles.splice(idx - 1, 0, m);
          renderUploadPreviews();
        });
        const rightBtn = document.createElement('button');
        rightBtn.type = 'button';
        rightBtn.textContent = '→';
        rightBtn.disabled = idx === queuedFiles.length - 1;
        rightBtn.addEventListener('click', () => {
          const [m] = queuedFiles.splice(idx, 1);
          queuedFiles.splice(idx + 1, 0, m);
          renderUploadPreviews();
        });
        actions.appendChild(leftBtn);
        actions.appendChild(rightBtn);
      }

      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.textContent = '×';
      rmBtn.addEventListener('click', () => {
        const [removed] = queuedFiles.splice(idx, 1);
        if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
        renderUploadPreviews();
      });
      actions.appendChild(rmBtn);
      bar.appendChild(idxLabel);
      bar.appendChild(actions);
      card.appendChild(bar);
      uploadPreviewGrid.appendChild(card);
    });
  }

  openCreateBtn.addEventListener('click', openCreateModal);
  closeCreateBtn.addEventListener('click', closeCreateModal);
  cancelCreateBtn.addEventListener('click', closeCreateModal);
  createBackdrop.addEventListener('click', (e) => {
    if (e.target === createBackdrop) closeCreateModal();
  });
  modeBtns.forEach((btn) => btn.addEventListener('click', () => !generating && setUploadMode(btn.dataset.mode)));
  uploadFileInput.addEventListener('change', () => addFilesToQueue(uploadFileInput.files));
  uploadDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadDropzone.classList.add('is-dragover');
  });
  uploadDropzone.addEventListener('dragleave', () => uploadDropzone.classList.remove('is-dragover'));
  uploadDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadDropzone.classList.remove('is-dragover');
    addFilesToQueue(e.dataTransfer.files);
  });

  async function pollJob(jobId) {
    while (true) {
      await new Promise((r) => setTimeout(r, 350));
      const job = await apiJson(`/api/jobs/${encodeURIComponent(jobId)}`);
      genProgressFill.style.width = `${job.percent || 0}%`;
      genProgressText.textContent = `${job.message || 'Processing...'} (${job.percent || 0}%)`;
      if (job.status === 'done') return job;
      if (job.status === 'error') throw new Error(job.message || 'Generation failed');
    }
  }

  submitCreateBtn.addEventListener('click', async () => {
    if (generating) return;
    if (uploadMode === 'images' && queuedFiles.length < 1) {
      genProgressBox.classList.add('is-visible');
      genProgressText.textContent = 'Please select at least 1 room image.';
      return;
    }
    if (uploadMode === 'video' && queuedFiles.length !== 1) {
      genProgressBox.classList.add('is-visible');
      genProgressText.textContent = 'Please select 1 video file.';
      return;
    }

    generating = true;
    submitCreateBtn.disabled = true;
    genProgressBox.classList.add('is-visible');
    genProgressFill.style.width = '5%';
    genProgressText.textContent = 'Uploading source media...';

    try {
      const formData = new FormData();
      formData.append('mode', uploadMode);
      formData.append('label', newFloorLabelInput.value.trim());
      if (activeBuildingId) {
        formData.append('buildingId', activeBuildingId);
      }
      if (uploadMode === 'images') {
        formData.append('transitionStyle', newFloorStyleSelect.value);
        formData.append('intensity', newFloorIntensitySelect.value);
        formData.append('motionFeel', newFloorFeelSelect.value);
        formData.append('dwellMotion', newFloorDwellSelect.value);
        formData.append('velocityReactive', newFloorVelocityToggle.checked ? 'true' : 'false');
      }
      queuedFiles.forEach((entry) => formData.append('files', entry.file, entry.file.name));

      const resp = await fetch('/api/floors', { method: 'POST', credentials: 'same-origin', body: formData });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || 'Upload failed');

      const job = await pollJob(data.jobId);
      generating = false;
      closeCreateModal();
      await loadConfig(job.floorId, activeBuildingId);
      setStatus(`Created ${config.floors[job.floorId]?.label || 'new floor'} ✓`);
    } catch (err) {
      generating = false;
      submitCreateBtn.disabled = false;
      genProgressText.textContent = `Error: ${err.message}`;
    }
  });

  // ---------------------------------------------------------------------------
  // ADMIN AUTH GATE & BOOT
  // ---------------------------------------------------------------------------
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginErr.textContent = '';
    try {
      const res = await apiJson('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('admin-email').value.trim(),
          password: document.getElementById('admin-password').value,
        }),
      });
      if (res.user.role !== 'admin') {
        await apiJson('/api/auth/logout', { method: 'POST' });
        loginErr.textContent = 'This account does not have administrator privileges.';
        return;
      }
      await boot();
    } catch (err) {
      loginErr.textContent = err.message;
    }
  });

  logoutBtn.addEventListener('click', async () => {
    await apiJson('/api/auth/logout', { method: 'POST' });
    await boot();
  });

  async function loadConfig(preferredFloorId = null, preferredBuildingId = null) {
    config = await apiJson('/api/config');
    dirty = false;
    buildingDirty = false;
    navStyleDirty = false;

    const bIds = getOrderedBuildingIds();
    if (preferredBuildingId && config.buildings && config.buildings[preferredBuildingId]) {
      activeBuildingId = preferredBuildingId;
    } else if (preferredFloorId && config.floors[preferredFloorId]) {
      activeBuildingId = String(config.floors[preferredFloorId].buildingId || bIds[0] || '1');
    } else if (!activeBuildingId || !(config.buildings && config.buildings[activeBuildingId])) {
      activeBuildingId = bIds[0] || null;
    }

    const ids = getOrderedFloorIds(activeBuildingId);
    if (preferredFloorId && ids.includes(preferredFloorId)) {
      activeFloorId = preferredFloorId;
    } else if (!activeFloorId || !ids.includes(activeFloorId)) {
      activeFloorId = ids[0] || null;
    }

    selectedHotspotId = null;
    renderFloorTabs();
    const fl = currentFloor();
    if (fl) {
      const initialPause = (fl.pauseFrames || [])[0] || 1;
      setFrame(initialPause);
    }
  }

  async function boot() {
    const me = await apiJson('/api/auth/me');
    if (!me.authenticated || me.user.role !== 'admin') {
      appShell.style.display = 'none';
      loginScreen.style.display = 'flex';
      return;
    }
    loginScreen.style.display = 'none';
    appShell.style.display = 'block';
    await loadConfig();
    setStatus('Ready');
  }

  boot().catch((err) => {
    console.error(err);
    loginScreen.style.display = 'flex';
    loginErr.textContent = err.message;
  });
})();
