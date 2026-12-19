const STORAGE_KEYS = {
  SESSION_NIM: 'RJ_2728_ACTIVE_NIM',
  PROFILES: 'RJ_2728_PROFILES_V1',
  SLOTS: 'RJ_2728_SLOTS_V1'
};

const MAX_UPLOAD_MB = 8;

const REQUIRED_FILES = [
  { key: 'ml', inputId: 'file-ml', boxId: 'upload-box-ml', statusId: 'status-ml', label: 'Motivation Letter', type: 'pdf' },
  { key: 'cv', inputId: 'file-cv', boxId: 'upload-box-cv', statusId: 'status-cv', label: 'CV', type: 'pdf' },
  { key: 'photo', inputId: 'file-photo', boxId: 'upload-box-photo', statusId: 'status-photo', label: 'Pas Foto 3x4', type: 'image' }
];

const state = {
  currentView: 'home',
  slideIndex: 0,
  quoteIndex: 0,
  selectedDepts: [],
  selectedSlotsByDept: {},
  slots: [],
  slotsLoading: true,
  uploads: {
    ml: null,
    cv: null,
    photo: null,
    photoPreview: ''
  }
};

document.addEventListener('DOMContentLoaded', async () => {
  state.slots = loadSlotsFromCacheOrDefault();
  renderHeroCarousel();
  startCarouselRotation();
  renderDepartmentsGrid();
  renderSlotsGrid();
  hydrateFromSavedSession();
  refreshFileStatuses();
  updateSubmitGate();

  await syncSlotsFromBackend();
});

function escapeHtml(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function normalizeNim(val) {
  return String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function normalizeDeptToken(val) {
  return String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function normalizeExternalUrl(raw, allowBareDriveId = false) {
  let clean = String(raw || '').trim();
  if (!clean) return '';

  clean = clean.replace(/^[<>"']+|[<>"']+$/g, '').trim();
  if (!clean || /^javascript:/i.test(clean)) return '';

  if (/^https?:\/\//i.test(clean)) return clean;

  if (/^(www\.|drive\.google\.com|docs\.google\.com|meet\.google\.com|g\.co\/meet|([a-z0-9-]+\.)*zoom\.us|([a-z0-9-]+\.)*zoomgov\.com|bit\.ly|s\.id|tinyurl\.com|linktr\.ee)/i.test(clean)) {
    return `https://${clean}`;
  }

  if (allowBareDriveId && /^[A-Za-z0-9_-]{25,80}$/.test(clean) && /[0-9_-]/.test(clean)) {
    return `https://drive.google.com/file/d/${clean}/view`;
  }

  return '';
}

function getResolvedMeetingLinks(slot) {
  let gmeetUrl = '';
  let zoomUrl = '';
  if (!slot) return { gmeetUrl, zoomUrl };

  const candidates = [
    { url: normalizeExternalUrl(slot.gmeetUrl), hint: 'meet' },
    { url: normalizeExternalUrl(slot.zoomUrl), hint: 'zoom' }
  ];
  candidates.forEach(({ url, hint }) => {
    if (!url) return;
    if (/zoom\./i.test(url) || /zoomgov\.com/i.test(url)) {
      if (!zoomUrl) zoomUrl = url;
    } else if (/meet\.google\.com/i.test(url) || /g\.co\/meet/i.test(url)) {
      if (!gmeetUrl) gmeetUrl = url;
    } else if (hint === 'zoom') {
      if (!zoomUrl) zoomUrl = url;
    } else if (!gmeetUrl) {
      gmeetUrl = url;
    } else if (!zoomUrl) {
      zoomUrl = url;
    }
  });
  return { gmeetUrl, zoomUrl };
}

function escapeAttrJs(str) {
  return String(str == null ? '' : str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function handleImageFallback(imgEl) {
  if (!imgEl) return;

  if (imgEl.dataset.fallbackSrc && !imgEl.dataset.deptFallbackTried) {
    imgEl.dataset.deptFallbackTried = '1';
    imgEl.src = imgEl.dataset.fallbackSrc;
    syncSlideBackdrop(imgEl);
    return;
  }

  if (imgEl.dataset.svgFallbackApplied) return;
  imgEl.dataset.svgFallbackApplied = '1';
  imgEl.src =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
        <rect width="600" height="400" fill="#1f2937"/>
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#f9fafb" font-family="sans-serif" font-size="22" font-weight="bold">RESONANSI JUANG 27/28</text>
      </svg>`
    );
  syncSlideBackdrop(imgEl);
}

function syncSlideBackdrop(imgEl) {
  const slide = imgEl.closest('.hero-slide');
  if (slide && imgEl.src) {
    slide.style.setProperty('--slide-image', `url('${imgEl.src}')`);
  }
}

function navigateTo(viewName) {
  state.currentView = viewName;

  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });

  document.querySelectorAll('.nav-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  if (viewName === 'home') {
    hydrateFromSavedSession();
  } else if (viewName === 'register') {
    populateRegistrationFormFromSession();
  } else if (viewName === 'announcement') {
    prefillGraduationNim();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderHeroCarousel() {
  const slidesWrap = document.getElementById('hero-slides');
  const dotsWrap = document.getElementById('hero-dots');
  if (!slidesWrap || !dotsWrap || !Array.isArray(APP_CONFIG.DEPARTMENTS)) return;

  slidesWrap.innerHTML = APP_CONFIG.DEPARTMENTS.map((dept, idx) => {
    const primarySrc = dept.carouselImage || dept.image;
    const fallbackSrc = dept.carouselImage ? dept.image : '';
    return `
      <div class="hero-slide ${idx === 0 ? 'active' : ''}" style="--slide-image: url('${new URL(primarySrc, window.location.href).href}')">
        <img
          src="${primarySrc}"
          data-fallback-src="${fallbackSrc}"
          alt="Carousel Departemen ${dept.name}"
          class="hero-slide-img"
          onerror="handleImageFallback(this)"
        />
      </div>
    `;
  }).join('');

  dotsWrap.innerHTML = APP_CONFIG.DEPARTMENTS.map((dept, idx) => `
    <button
      type="button"
      class="hero-dot ${idx === 0 ? 'active' : ''}"
      aria-label="Slide ${dept.name}"
      onclick="setSlide(${idx})"
    ></button>
  `).join('');

  applySlideTheme(0);
}

function applySlideTheme(idx) {
  const dept = APP_CONFIG.DEPARTMENTS[idx] || APP_CONFIG.DEPARTMENTS[0];
  const quote = APP_CONFIG.QUOTES[state.quoteIndex % APP_CONFIG.QUOTES.length];

  document.querySelectorAll('.hero-slide').forEach((slide, i) => {
    slide.classList.toggle('active', i === idx);
  });

  document.querySelectorAll('.hero-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === idx);
  });

  const badge = document.getElementById('hero-dept-caption');
  if (badge && dept) badge.textContent = `Departemen ${dept.name}`;

  const quoteEl = document.getElementById('hero-quote');
  if (quoteEl && quote) quoteEl.textContent = quote;

  const rootStyle = document.documentElement.style;
  if (dept) {
    rootStyle.setProperty('--dynamic-primary', dept.accent || '#e11d2e');
    rootStyle.setProperty('--dynamic-secondary', dept.accentDark || '#881337');
    rootStyle.setProperty('--dynamic-tint', `${dept.accent || '#e11d2e'}16`);
  }
}

function setSlide(idx) {
  const total = APP_CONFIG.DEPARTMENTS.length;
  state.slideIndex = ((idx % total) + total) % total;
  applySlideTheme(state.slideIndex);
}

function nextSlide() {
  state.quoteIndex = (state.quoteIndex + 1) % APP_CONFIG.QUOTES.length;
  setSlide(state.slideIndex + 1);
}

function prevSlide() {
  state.quoteIndex = (state.quoteIndex + APP_CONFIG.QUOTES.length - 1) % APP_CONFIG.QUOTES.length;
  setSlide(state.slideIndex - 1);
}

function startCarouselRotation() {
  setInterval(() => {
    if (state.currentView === 'home') {
      nextSlide();
    }
  }, 4200);
}

function getAllProfiles() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.PROFILES) || '{}');
  } catch {
    return {};
  }
}

function saveProfileRecord(nim, data) {
  const cleanNim = normalizeNim(nim);
  if (!cleanNim) return;
  const all = getAllProfiles();
  all[cleanNim] = {
    ...(all[cleanNim] || {}),
    ...data,
    nim: cleanNim,
    updatedAt: new Date().toISOString()
  };
  localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(all));
  localStorage.setItem(STORAGE_KEYS.SESSION_NIM, cleanNim);
}

function getActiveProfile() {
  const nim = normalizeNim(localStorage.getItem(STORAGE_KEYS.SESSION_NIM));
  if (!nim) return null;
  const all = getAllProfiles();
  return all[nim] || null;
}

function switchAccount() {
  localStorage.removeItem(STORAGE_KEYS.SESSION_NIM);
  state.selectedDepts = [];
  state.selectedSlotsByDept = {};
  state.uploads = { ml: null, cv: null, photo: null, photoPreview: '' };
  document.getElementById('quick-start-form')?.reset();
  document.getElementById('registration-form')?.reset();
  updateSelectionUI();
  renderSlotsGrid();
  refreshFileStatuses();
  updateSubmitGate();
  hydrateFromSavedSession();
  showToast('Sesi direset. Silakan masuk dengan akun/NIM baru.');
}

function hydrateFromSavedSession() {
  const profile = getActiveProfile();
  const guestCard = document.getElementById('guest-entry-card');
  const dashboard = document.getElementById('registered-dashboard');

  if (!profile || !profile.isSubmitted) {
    guestCard?.classList.remove('hidden');
    dashboard?.classList.add('hidden');
    return;
  }

  guestCard?.classList.add('hidden');
  dashboard?.classList.remove('hidden');

  document.getElementById('profile-name').textContent = profile.nama || '-';
  document.getElementById('profile-nim').textContent = `NIM: ${profile.nim}`;

  const avatarEl = document.getElementById('profile-avatar');
  if (avatarEl) {
    const firstDept = APP_CONFIG.DEPARTMENTS.find((d) => d.id === (profile.departments || [])[0]);
    avatarEl.src = profile.photoPreview || (firstDept ? firstDept.image : 'assets/img/dept-psdm.jpg');
  }

  const chosenDepts = (profile.departments || []).map((id) => APP_CONFIG.DEPARTMENTS.find((d) => d.id === id)).filter(Boolean);
  const slotBadge = document.getElementById('summary-slot-badge');
  const slotDetail = document.getElementById('summary-slot-detail');
  const interviewsListEl = document.getElementById('summary-interviews-list');

  const resolveSlotForDeptIndex = (dept, idx) => {
    const mapId = profile.selectedSlotsByDept && dept ? profile.selectedSlotsByDept[dept.id] : '';
    const arrId = Array.isArray(profile.slotIds) ? profile.slotIds[idx] : '';
    const legacyId = idx === 0 ? profile.slotId : '';
    const wantedId = mapId || arrId || legacyId || '';
    const live = wantedId ? state.slots.find((s) => s.id === wantedId) : null;
    if (live) return live;
    if (Array.isArray(profile.slotSnapshots) && profile.slotSnapshots[idx]) {
      const snap = profile.slotSnapshots[idx];
      if (!wantedId || snap.id === wantedId) return snap;
    }
    if (idx === 0 && profile.slotSnapshot) return profile.slotSnapshot;
    return null;
  };

  const interviewEntries = chosenDepts.map((dept, idx) => ({
    dept,
    idx,
    slot: resolveSlotForDeptIndex(dept, idx)
  }));

  const scheduledCount = interviewEntries.filter((e) => Boolean(e.slot)).length;
  if (slotBadge && slotDetail) {
    if (scheduledCount >= 2) {
      slotBadge.textContent = '2 Jadwal Terkonfirmasi';
      slotDetail.textContent = 'Kedua jadwal wawancara sudah tersimpan. Gunakan tautan Google Meet atau Zoom pada masing-masing departemen saat sesi berlangsung.';
    } else if (scheduledCount === 1) {
      slotBadge.textContent = '1/2 Terjadwal';
      slotDetail.textContent = 'Baru 1 jadwal wawancara tersimpan. Buka menu Daftar / Jadwal untuk melengkapi jadwal kedua.';
    } else {
      slotBadge.textContent = 'Belum Terjadwal';
      slotDetail.textContent = 'Silakan pilih 2 jadwal wawancara pada menu Daftar / Jadwal.';
    }
  }

  if (interviewsListEl) {
    interviewsListEl.innerHTML = interviewEntries.length
      ? interviewEntries.map(({ dept, idx, slot }) => {
          const { gmeetUrl, zoomUrl } = getResolvedMeetingLinks(slot);
          const gmeetHtml = gmeetUrl
            ? `<a href="${escapeHtml(gmeetUrl)}" target="_blank" rel="noopener noreferrer" class="meeting-link-card gmeet">
                <span class="meeting-platform">Google Meet</span>
                <strong>Buka Ruang Google Meet</strong>
                <small>Klik untuk bergabung saat jadwal tiba</small>
              </a>`
            : `<span class="meeting-link-card gmeet disabled-link">
                <span class="meeting-platform">Google Meet</span>
                <strong>Menunggu link dari panitia</strong>
                <small>Tautan akan muncul otomatis bila sudah diisi</small>
              </span>`;
          const zoomHtml = zoomUrl
            ? `<a href="${escapeHtml(zoomUrl)}" target="_blank" rel="noopener noreferrer" class="meeting-link-card zoom">
                <span class="meeting-platform">Zoom Meeting</span>
                <strong>Buka Ruang Zoom</strong>
                <small>Klik untuk bergabung saat jadwal tiba</small>
              </a>`
            : `<span class="meeting-link-card zoom disabled-link">
                <span class="meeting-platform">Zoom Meeting</span>
                <strong>Menunggu link dari panitia</strong>
                <small>Tautan akan muncul otomatis bila sudah diisi</small>
              </span>`;
          return `
            <div class="interview-dept-summary">
              <div class="interview-dept-head">
                <span class="slot-dept-badge">Pilihan ${idx + 1} • ${escapeHtml(dept.name)}</span>
                <strong class="interview-dept-time">${escapeHtml(slot ? slot.label : 'Belum memilih jadwal')}</strong>
              </div>
              <div class="meeting-links-grid">${gmeetHtml}${zoomHtml}</div>
            </div>
          `;
        }).join('')
      : '<p class="card-subtext">Belum memilih departemen dan jadwal wawancara.</p>';
  }

  const deptListEl = document.getElementById('summary-departments-list');
  deptListEl.innerHTML = chosenDepts.length
    ? chosenDepts.map((d, i) => `
        <div class="summary-pill-item">
          <span>Pilihan ${i + 1}: <strong>${d.name}</strong></span>
          <button type="button" class="btn-proker" onclick="openProkerModal('${d.id}')">Lihat Proker</button>
        </div>
      `).join('')
    : '<p class="card-subtext">Belum memilih departemen.</p>';

  const files = profile.files || {};
  const filesEl = document.getElementById('summary-files-list');
  const items = [
    { label: 'Motivation Letter', info: files.ml },
    { label: 'CV', info: files.cv },
    { label: 'Pas Foto 3x4', info: files.photo }
  ];
  filesEl.innerHTML = items.map((it) => `
    <div class="summary-pill-item">
      <span>${it.label}</span>
      <strong>${it.info ? (it.info.url ? `<a href="${it.info.url}" target="_blank" rel="noopener noreferrer" class="doc-link">Lihat File</a>` : it.info.name) : 'Belum diunggah'}</strong>
    </div>
  `).join('');
}

function bindMeetingLink(anchorId, labelId, url, activeText) {
  const anchor = document.getElementById(anchorId);
  const label = document.getElementById(labelId);
  if (!anchor || !label) return;

  const cleanUrl = normalizeExternalUrl(url);
  if (cleanUrl) {
    anchor.href = cleanUrl;
    anchor.classList.remove('disabled-link');
    label.textContent = activeText;
  } else {
    anchor.href = '#';
    anchor.classList.add('disabled-link');
    label.textContent = 'Menunggu link dari panitia';
  }
}

function handleQuickStart(e) {
  e.preventDefault();
  const nama = document.getElementById('quick-nama').value.trim();
  const nim = normalizeNim(document.getElementById('quick-nim').value);
  if (!nama || !nim) return;

  saveProfileRecord(nim, { nama, nim });
  populateRegistrationFormFromSession();
  navigateTo('register');
}

function renderDepartmentsGrid() {
  const grid = document.getElementById('departments-grid');
  if (!grid) return;

  grid.innerHTML = APP_CONFIG.DEPARTMENTS.map((dept) => `
    <div id="dept-card-${dept.id}" class="dept-card-compact" onclick="toggleDepartment('${dept.id}')">
      <img
        src="${dept.image}"
        alt="${dept.name}"
        class="dept-thumb"
        onerror="handleImageFallback(this)"
      />
      <div>
        <div class="dept-card-top">
          <span class="dept-name">${dept.name}</span>
          <span id="dept-badge-${dept.id}" class="pick-tag hidden"></span>
        </div>
        <p class="dept-tagline">${dept.tagline}</p>
      </div>
      <div class="dept-card-footer" onclick="event.stopPropagation()">
        <button type="button" class="btn-proker" onclick="openProkerModal('${dept.id}')">Lihat Proker</button>
      </div>
    </div>
  `).join('');

  updateSelectionUI();
}

function toggleDepartment(deptId) {
  const idx = state.selectedDepts.indexOf(deptId);
  if (idx !== -1) {
    state.selectedDepts.splice(idx, 1);
  } else {
    if (state.selectedDepts.length >= 2) {
      state.selectedDepts.shift();
    }
    state.selectedDepts.push(deptId);
  }
  updateSelectionUI();
  refreshSlotsForDepartmentSelection();
}

function clearDepartmentSelection() {
  state.selectedDepts = [];
  updateSelectionUI();
  refreshSlotsForDepartmentSelection();
}

function refreshSlotsForDepartmentSelection() {
  ensureSelectedSlotStillValid(true);
  renderSlotsGrid();
}

function updateSelectionUI() {
  const d1 = APP_CONFIG.DEPARTMENTS.find((d) => d.id === state.selectedDepts[0]);
  const d2 = APP_CONFIG.DEPARTMENTS.find((d) => d.id === state.selectedDepts[1]);

  const l1 = document.getElementById('pick-1-label');
  const l2 = document.getElementById('pick-2-label');
  if (l1) l1.textContent = d1 ? d1.name : 'Belum dipilih';
  if (l2) l2.textContent = d2 ? d2.name : 'Belum dipilih';

  APP_CONFIG.DEPARTMENTS.forEach((dept) => {
    const card = document.getElementById(`dept-card-${dept.id}`);
    const badge = document.getElementById(`dept-badge-${dept.id}`);
    if (!card || !badge) return;

    card.classList.remove('selected-1', 'selected-2');
    badge.classList.add('hidden');
    badge.textContent = '';

    if (state.selectedDepts[0] === dept.id) {
      card.classList.add('selected-1');
      badge.classList.remove('hidden');
      badge.textContent = 'Pilihan 1';
    } else if (state.selectedDepts[1] === dept.id) {
      card.classList.add('selected-2');
      badge.classList.remove('hidden');
      badge.textContent = 'Pilihan 2';
    }
  });
}

function openProkerModal(deptId) {
  const dept = APP_CONFIG.DEPARTMENTS.find((d) => d.id === deptId);
  if (!dept) return;

  document.getElementById('proker-modal-title').textContent = `Program Kerja • ${dept.name}`;
  document.getElementById('proker-modal-desc').textContent = dept.tagline;

  const listEl = document.getElementById('proker-modal-list');
  listEl.innerHTML = (dept.prokers || [])
    .map((p) => `
      <div class="proker-item">
        <strong>${p.title}</strong>
        <span>${p.meta}</span>
      </div>
    `)
    .join('');

  document.getElementById('proker-modal').classList.remove('hidden');
}

function closeProkerModal(event) {
  if (event && event.target !== event.currentTarget) return;
  document.getElementById('proker-modal')?.classList.add('hidden');
}

function loadSlotsFromCacheOrDefault() {
  try {
    const cached = JSON.parse(localStorage.getItem(STORAGE_KEYS.SLOTS) || 'null');
    return Array.isArray(cached) && cached.length ? cached : APP_CONFIG.INTERVIEW_SLOTS;
  } catch {
    return APP_CONFIG.INTERVIEW_SLOTS;
  }
}

async function syncSlotsFromBackend() {
  if (!APP_CONFIG.APPS_SCRIPT_URL || APP_CONFIG.APPS_SCRIPT_URL.includes('GANTI_DENGAN_DEPLOYMENT_ID_KAMU')) {
    state.slotsLoading = false;
    renderSlotsGrid();
    return;
  }
  state.slotsLoading = true;
  try {
    const res = await fetch(`${APP_CONFIG.APPS_SCRIPT_URL}?action=getSlots`);
    const json = await res.json();
    if (json && json.ok && Array.isArray(json.slots)) {
      state.slots = json.slots;
      localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(state.slots));
      ensureSelectedSlotStillValid(false);
      renderSlotsGrid();
      hydrateFromSavedSession();
    }
  } catch {
    // Tetap gunakan cache/default jika offline atau belum deploy
  } finally {
    state.slotsLoading = false;
    renderSlotsGrid();
  }
}

function getSlotDepartmentTokens(slot) {
  const raw = slot && slot.departments;
  const list = Array.isArray(raw) ? raw : (raw ? String(raw).split(/[,;\/|]+/) : []);
  return list.map(normalizeDeptToken).filter(Boolean);
}

function getDepartmentLabelByToken(token) {
  const norm = normalizeDeptToken(token);
  const dept = APP_CONFIG.DEPARTMENTS.find(
    (d) => normalizeDeptToken(d.id) === norm || normalizeDeptToken(d.name) === norm
  );
  return dept ? dept.name : String(token || '').trim();
}

function slotMatchesDepartment(slot, deptId) {
  const target = normalizeDeptToken(deptId);
  if (!target) return false;
  const tokens = getSlotDepartmentTokens(slot);
  if (!tokens.length) return false;
  return tokens.indexOf(target) !== -1;
}

function getSlotsForDepartment(deptId) {
  return state.slots.filter((s) => slotMatchesDepartment(s, deptId));
}

function ensureSelectedSlotStillValid(showNotice) {
  const selectedSet = new Set(state.selectedDepts);
  let removed = false;

  Object.keys(state.selectedSlotsByDept).forEach((deptId) => {
    const slotId = state.selectedSlotsByDept[deptId];
    if (!selectedSet.has(deptId)) {
      delete state.selectedSlotsByDept[deptId];
      removed = true;
      return;
    }
    if (!slotId) return;
    const stillValid = getSlotsForDepartment(deptId).some((s) => s.id === slotId);
    if (!stillValid) {
      delete state.selectedSlotsByDept[deptId];
      removed = true;
    }
  });

  if (removed && showNotice) {
    showToast('Pilihan jadwal wawancara disesuaikan dengan departemen yang kamu pilih.');
  }
}

function renderSlotsGrid() {
  const container = document.getElementById('slots-by-dept-container');
  if (!container) return;

  if (!state.selectedDepts.length) {
    const msg = state.slotsLoading && !state.slots.length
      ? 'Memuat jadwal wawancara dari panitia...'
      : 'Pilih 2 departemen terlebih dahulu di Langkah 2 untuk menampilkan jadwal wawancara masing-masing departemen.';
    container.innerHTML = `<p class="slot-empty-note">${escapeHtml(msg)}</p>`;
    return;
  }

  const pickSlots = [0, 1].map((idx) => {
    const deptId = state.selectedDepts[idx] || '';
    if (!deptId) {
      return `
        <div class="slot-dept-group slot-dept-group-empty">
          <div class="slot-dept-group-head">
            <span class="slot-dept-badge">Pilihan ${idx + 1}</span>
            <strong>Belum memilih departemen</strong>
          </div>
          <p class="slot-empty-note">Pilih departemen ke-${idx + 1} pada Langkah 2 untuk melihat daftar jadwal wawancaranya.</p>
        </div>
      `;
    }

    const deptObj = APP_CONFIG.DEPARTMENTS.find((d) => d.id === deptId);
    const deptName = deptObj ? deptObj.name : deptId;
    const matchingSlots = getSlotsForDepartment(deptId);
    const activeSlotId = state.selectedSlotsByDept[deptId] || '';
    const activeSlot = matchingSlots.find((s) => s.id === activeSlotId) || null;
    const { gmeetUrl, zoomUrl } = getResolvedMeetingLinks(activeSlot);

    let gridHtml;
    if (!matchingSlots.length) {
      const emptyMsg = state.slotsLoading && !state.slots.length
        ? 'Memuat jadwal wawancara dari panitia...'
        : `Belum ada jadwal wawancara untuk departemen ${deptName}. Hubungi panitia bila jadwal belum tersedia.`;
      gridHtml = `<p class="slot-empty-note">${escapeHtml(emptyMsg)}</p>`;
    } else {
      gridHtml = `<div class="slots-grid">${matchingSlots.map((slot) => {
        const isSelected = activeSlotId === slot.id;
        const isFull = Number(slot.quotaLeft) <= 0 && !isSelected;
        return `
          <button
            type="button"
            class="slot-btn ${isSelected ? 'active' : ''}"
            ${isFull ? 'disabled' : ''}
            onclick="selectInterviewSlot('${escapeAttrJs(deptId)}', '${escapeAttrJs(slot.id)}')"
          >
            <span class="slot-time">${escapeHtml(slot.label)}</span>
            <span class="slot-dept">${escapeHtml(deptName)}</span>
            <span class="slot-quota">${isFull ? 'Kuota penuh' : `Sisa kuota: ${slot.quotaLeft}`}</span>
          </button>
        `;
      }).join('')}</div>`;
    }

    const meetHtml = gmeetUrl
      ? `<a href="${escapeHtml(gmeetUrl)}" target="_blank" rel="noopener noreferrer" class="doc-link">Buka Link Google Meet</a>`
      : '<span class="doc-link disabled-link">Belum diisi panitia</span>';
    const zoomHtml = zoomUrl
      ? `<a href="${escapeHtml(zoomUrl)}" target="_blank" rel="noopener noreferrer" class="doc-link">Buka Link Zoom</a>`
      : '<span class="doc-link disabled-link">Belum diisi panitia</span>';

    return `
      <div class="slot-dept-group">
        <div class="slot-dept-group-head">
          <div>
            <span class="slot-dept-badge">Pilihan ${idx + 1} • ${escapeHtml(deptName)}</span>
            <strong class="slot-dept-selected-label">${escapeHtml(activeSlot ? activeSlot.label : 'Pilih 1 jadwal wawancara')}</strong>
          </div>
          <span class="mini-tag ${activeSlot ? 'tag-ok' : ''}">${activeSlot ? 'Terpilih' : 'Wajib 1'}</span>
        </div>

        ${gridHtml}

        <div class="meeting-panel">
          <div class="meeting-panel-head">
            <strong>Tautan Wawancara ${escapeHtml(deptName)}</strong>
            <span class="mini-tag">Diisi Panitia</span>
          </div>
          <div class="meeting-links-compact">
            <div class="meeting-item">
              <span>Google Meet:</span>
              ${meetHtml}
            </div>
            <div class="meeting-item">
              <span>Zoom:</span>
              ${zoomHtml}
            </div>
          </div>
        </div>
      </div>
    `;
  });

  container.innerHTML = pickSlots.join('');
}

function selectInterviewSlot(deptId, slotId) {
  const slot = getSlotsForDepartment(deptId).find((s) => s.id === slotId);
  if (!slot) {
    showToast('Jadwal ini tidak tersedia untuk departemen yang dipilih.');
    return;
  }
  state.selectedSlotsByDept[deptId] = slotId;
  renderSlotsGrid();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function previewPhotoFile(inputEl) {
  const file = inputEl.files && inputEl.files[0];
  const statusEl = document.getElementById('status-photo');
  if (!file) {
    statusEl.textContent = 'Belum ada file dipilih';
    return;
  }
  statusEl.textContent = `${file.name} (${Math.round(file.size / 1024)} KB)`;

  const reader = new FileReader();
  reader.onload = () => {
    state.uploads.photoPreview = String(reader.result || '');
  };
  reader.readAsDataURL(file);
}

/* ==================== KEWAJIBAN UPLOAD BERKAS ==================== */

function getRequiredFileItem(key) {
  return REQUIRED_FILES.find((item) => item.key === key) || null;
}

function getSelectedFile(key) {
  const item = getRequiredFileItem(key);
  const input = item ? document.getElementById(item.inputId) : null;
  return input?.files?.[0] || null;
}

function getSavedFile(key) {
  const profile = getActiveProfile();
  const saved = profile && profile.files ? profile.files[key] : null;
  if (saved && (saved.url || saved.name)) return saved;
  return null;
}

function validateSelectedFile(key, file) {
  const item = getRequiredFileItem(key);
  if (!item || !file) return '';
  const name = String(file.name || '').toLowerCase();
  if (item.type === 'pdf' && !name.endsWith('.pdf')) {
    return `${item.label} harus berformat PDF.`;
  }
  if (item.type === 'image' && !/\.(jpe?g|png|webp)$/.test(name)) {
    return `${item.label} harus berupa JPG, PNG, atau WEBP.`;
  }
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return `${item.label} melebihi ${MAX_UPLOAD_MB} MB. Kompres dulu filenya sebelum diunggah.`;
  }
  return '';
}

function handleFileSelection(key) {
  const item = getRequiredFileItem(key);
  const input = item ? document.getElementById(item.inputId) : null;
  const file = input?.files?.[0] || null;

  if (file) {
    const err = validateSelectedFile(key, file);
    if (err) {
      input.value = '';
      showToast(err);
    } else if (key === 'photo') {
      previewPhotoFile(input);
    }
  }

  refreshFileStatuses();
  updateSubmitGate();
}

function refreshFileStatuses() {
  REQUIRED_FILES.forEach((item) => {
    const input = document.getElementById(item.inputId);
    const statusEl = document.getElementById(item.statusId);
    const box = document.getElementById(item.boxId);
    if (!statusEl || !box) return;

    const file = input?.files?.[0] || null;
    const saved = getSavedFile(item.key);

    box.classList.remove('is-ready', 'is-missing');

    if (file) {
      const kb = Math.max(1, Math.round(file.size / 1024));
      statusEl.textContent = `${file.name} (${kb} KB) — siap diunggah`;
      box.classList.add('is-ready');
    } else if (saved && saved.url) {
      statusEl.innerHTML = `Sudah tersimpan: <a href="${escapeHtml(saved.url)}" target="_blank" rel="noopener noreferrer" class="doc-link">${escapeHtml(saved.name || 'Lihat berkas')}</a>`;
      box.classList.add('is-ready');
    } else if (saved && saved.name) {
      statusEl.textContent = `Sudah tersimpan: ${saved.name}`;
      box.classList.add('is-ready');
    } else {
      statusEl.textContent = 'Belum ada file dipilih';
      box.classList.add('is-missing');
    }
  });
}

function isFileSatisfied(item) {
  if (getSelectedFile(item.key)) return true;
  const saved = getSavedFile(item.key);
  return Boolean(saved && (saved.url || saved.name));
}

function getMissingRequiredFiles() {
  return REQUIRED_FILES.filter((item) => !isFileSatisfied(item));
}

function updateSubmitGate() {
  const btn = document.getElementById('submit-reg-btn');
  const hint = document.getElementById('submit-hint');
  if (!btn || !hint || btn.dataset.uploading === '1') return;

  const missing = getMissingRequiredFiles();
  btn.disabled = missing.length > 0;
  hint.classList.remove('warn', 'ok');

  if (missing.length) {
    btn.textContent = `Unggah ${missing.length} Berkas Dulu`;
    hint.textContent = `Wajib diunggah sebelum menyimpan: ${missing.map((m) => m.label).join(', ')}.`;
    hint.classList.add('warn');
  } else {
    btn.textContent = 'Simpan Pendaftaran & Jadwal';
    hint.textContent = 'Semua berkas wajib sudah siap. Pendaftaran bisa disimpan & dikirim.';
    hint.classList.add('ok');
  }
  return missing.length === 0;
}

function populateRegistrationFormFromSession() {
  const profile = getActiveProfile();
  if (!profile) return;

  document.getElementById('reg-nama').value = profile.nama || '';
  document.getElementById('reg-nim').value = normalizeNim(profile.nim || '');
  state.selectedDepts = Array.isArray(profile.departments) ? [...profile.departments] : [];
  state.selectedSlotsByDept = {};
  if (profile.selectedSlotsByDept && typeof profile.selectedSlotsByDept === 'object') {
    state.selectedSlotsByDept = { ...profile.selectedSlotsByDept };
  } else if (Array.isArray(profile.slotIds)) {
    state.selectedDepts.forEach((deptId, idx) => {
      if (profile.slotIds[idx]) state.selectedSlotsByDept[deptId] = profile.slotIds[idx];
    });
  } else if (profile.slotId && state.selectedDepts.length) {
    const matched = state.slots.find((s) => s.id === profile.slotId);
    const targetDept = state.selectedDepts.find((d) => matched && slotMatchesDepartment(matched, d)) || state.selectedDepts[0];
    state.selectedSlotsByDept[targetDept] = profile.slotId;
  }
  if (profile.photoPreview) {
    state.uploads.photoPreview = profile.photoPreview;
  }

  const lockBanner = document.getElementById('lock-status-banner');
  if (profile.isSubmitted) {
    lockBanner.textContent = `NIM ${profile.nim} sudah terdaftar. Kamu dapat memperbarui pilihan, jadwal wawancara, atau berkas bila diperlukan.`;
    lockBanner.classList.remove('hidden');
  } else {
    lockBanner.classList.add('hidden');
  }

  updateSelectionUI();
  ensureSelectedSlotStillValid(false);
  renderSlotsGrid();
  refreshFileStatuses();
  updateSubmitGate();
}

async function handleSubmitRegistration(e) {
  e.preventDefault();

  const nama = document.getElementById('reg-nama').value.trim();
  const nim = normalizeNim(document.getElementById('reg-nim').value);

  if (!nama || !nim) {
    showToast('Nama lengkap dan NIM wajib diisi.');
    return;
  }
  if (state.selectedDepts.length < 2) {
    showToast('Silakan pilih 2 departemen terlebih dahulu.');
    return;
  }

  const [dept1, dept2] = state.selectedDepts;
  const dept1Name = (APP_CONFIG.DEPARTMENTS.find((d) => d.id === dept1) || {}).name || dept1;
  const dept2Name = (APP_CONFIG.DEPARTMENTS.find((d) => d.id === dept2) || {}).name || dept2;
  const slotId1 = state.selectedSlotsByDept[dept1] || '';
  const slotId2 = state.selectedSlotsByDept[dept2] || '';

  if (!slotId1) {
    showToast(`Silakan pilih 1 jadwal wawancara untuk Pilihan 1 (${dept1Name}).`);
    return;
  }
  if (!slotId2) {
    showToast(`Silakan pilih 1 jadwal wawancara untuk Pilihan 2 (${dept2Name}).`);
    return;
  }

  const slotObj1 = state.slots.find((s) => s.id === slotId1);
  const slotObj2 = state.slots.find((s) => s.id === slotId2);
  if (!slotObj1 || !slotMatchesDepartment(slotObj1, dept1)) {
    delete state.selectedSlotsByDept[dept1];
    renderSlotsGrid();
    showToast(`Jadwal untuk ${dept1Name} tidak valid. Silakan pilih ulang.`);
    return;
  }
  if (!slotObj2 || !slotMatchesDepartment(slotObj2, dept2)) {
    delete state.selectedSlotsByDept[dept2];
    renderSlotsGrid();
    showToast(`Jadwal untuk ${dept2Name} tidak valid. Silakan pilih ulang.`);
    return;
  }

  const missingFiles = getMissingRequiredFiles();
  if (missingFiles.length) {
    showToast(`Wajib unggah dulu: ${missingFiles.map((m) => m.label).join(', ')}.`);
    refreshFileStatuses();
    updateSubmitGate();
    return;
  }

  const submitBtn = document.getElementById('submit-reg-btn');
  submitBtn.dataset.uploading = '1';
  submitBtn.disabled = true;
  submitBtn.textContent = 'Menyimpan data & mengunggah berkas...';

  try {
    const mlInput = document.getElementById('file-ml');
    const cvInput = document.getElementById('file-cv');
    const photoInput = document.getElementById('file-photo');

    REQUIRED_FILES.forEach((item) => {
      const f = getSelectedFile(item.key);
      if (!f) return;
      const err = validateSelectedFile(item.key, f);
      if (err) throw new Error(err);
    });

    const prevProfile = getActiveProfile() || {};
    const filesPayload = { ...(prevProfile.files || {}) };

    const prepareFile = async (inputEl, key, targetFolder) => {
      const f = inputEl?.files?.[0];
      if (!f) return;
      const base64 = await fileToBase64(f);
      filesPayload[key] = {
        name: f.name,
        mimeType: f.type || 'application/octet-stream',
        folder: targetFolder,
        base64,
        url: filesPayload[key]?.url || ''
      };
      document.getElementById(`status-${key}`).textContent = `${f.name} siap dikirim ke folder ${targetFolder}`;
    };

    await prepareFile(mlInput, 'ml', 'Motivation Letter');
    await prepareFile(cvInput, 'cv', 'CV');
    await prepareFile(photoInput, 'photo', 'Pas Foto 3x4');

    const payload = {
      action: 'submitRegistration',
      nim,
      nama,
      departments: state.selectedDepts,
      slotIds: [slotId1, slotId2],
      slotLabels: [slotObj1.label, slotObj2.label],
      slotId: slotId1,
      slotLabel: slotObj1.label,
      files: filesPayload
    };

    let backendResponse = null;
    if (APP_CONFIG.APPS_SCRIPT_URL && !APP_CONFIG.APPS_SCRIPT_URL.includes('GANTI_DENGAN_DEPLOYMENT_ID_KAMU')) {
      const res = await fetch(APP_CONFIG.APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`Backend merespons HTTP ${res.status}`);
      backendResponse = await res.json();
      if (!backendResponse || backendResponse.ok === false) {
        throw new Error(backendResponse?.error || 'Backend gagal menyimpan pendaftaran');
      }
      if (backendResponse.files) {
        if (backendResponse.files.mlUrl) filesPayload.ml = { ...(filesPayload.ml || {}), url: backendResponse.files.mlUrl, base64: '' };
        if (backendResponse.files.cvUrl) filesPayload.cv = { ...(filesPayload.cv || {}), url: backendResponse.files.cvUrl, base64: '' };
        if (backendResponse.files.photoUrl) {
          filesPayload.photo = { ...(filesPayload.photo || {}), url: backendResponse.files.photoUrl, base64: '' };
        }
      }
      if (Array.isArray(backendResponse?.slots) && backendResponse.slots.length) {
        state.slots = backendResponse.slots;
        localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(state.slots));
      }
    }

    const lightweightFiles = {
      ml: filesPayload.ml ? { name: filesPayload.ml.name, folder: 'Motivation Letter', url: filesPayload.ml.url || '' } : null,
      cv: filesPayload.cv ? { name: filesPayload.cv.name, folder: 'CV', url: filesPayload.cv.url || '' } : null,
      photo: filesPayload.photo ? { name: filesPayload.photo.name, folder: 'Pas Foto 3x4', url: filesPayload.photo.url || '' } : null
    };

    saveProfileRecord(nim, {
      nim,
      nama,
      departments: [...state.selectedDepts],
      selectedSlotsByDept: { [dept1]: slotId1, [dept2]: slotId2 },
      slotIds: [slotId1, slotId2],
      slotSnapshots: [slotObj1, slotObj2],
      slotId: slotId1,
      slotSnapshot: slotObj1,
      photoPreview: state.uploads.photoPreview || prevProfile.photoPreview || '',
      files: lightweightFiles,
      isSubmitted: true
    });

    showToast('Pendaftaran & jadwal wawancara berhasil disimpan.');
    ['file-ml', 'file-cv', 'file-photo'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    navigateTo('home');
  } catch (err) {
    showToast(`Gagal menyimpan: ${err.message || 'Periksa koneksi / Apps Script'}`);
  } finally {
    delete submitBtn.dataset.uploading;
    refreshFileStatuses();
    updateSubmitGate();
  }
}

function prefillGraduationNim() {
  const input = document.getElementById('grad-nim-input');
  const active = getActiveProfile();
  if (input && active?.nim && !input.value) {
    input.value = active.nim;
  }
}

function resetGraduationUI() {
  document.getElementById('graduation-result-card')?.classList.add('hidden');
  document.getElementById('grad-pending-card')?.classList.add('hidden');
  document.getElementById('grad-empty-notice')?.classList.add('hidden');
}

async function handleCheckGraduation(e) {
  e.preventDefault();
  const nim = normalizeNim(document.getElementById('grad-nim-input').value);
  if (!nim) {
    showToast('Masukkan NIM terlebih dahulu.');
    return;
  }

  const form = document.getElementById('check-graduation-form');
  const submitBtn = form ? form.querySelector('button[type="submit"]') : null;
  const labelTombol = submitBtn ? submitBtn.textContent : 'Cek Hasil Kelulusan';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Memeriksa…';
  }
  resetGraduationUI();

  const backendReady = Boolean(
    APP_CONFIG.APPS_SCRIPT_URL &&
    !APP_CONFIG.APPS_SCRIPT_URL.includes('GANTI_DENGAN_DEPLOYMENT_ID_KAMU')
  );

  let json = null;
  let offline = false;

  if (backendReady) {
    try {
      const res = await fetch(`${APP_CONFIG.APPS_SCRIPT_URL}?action=checkGraduation&nim=${encodeURIComponent(nim)}`);
      json = await res.json();
    } catch {
      offline = true;
    }
  } else {
    offline = true;
  }

  if (json && json.ok && json.found && json.data) {
    renderGraduationResult(json.data);
  } else {
    // NIM belum ada di rekap / status belum final / backend belum bisa dihubungi:
    // JANGAN pernah tampilkan kartu tidak lulus untuk kondisi ini.
    showGraduationPending(nim, {
      offline,
      pending: Boolean(json && json.pending),
      published: json && typeof json.published === 'boolean' ? json.published : null,
      announced: Number(json && json.announced) || 0,
      message: json && json.message ? String(json.message) : '',
      scheduleText: json && json.scheduleText ? String(json.scheduleText) : '',
      error: json && json.ok === false ? String(json.error || '') : ''
    });
  }

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = labelTombol;
  }
}

function showGraduationPending(nim, info = {}) {
  const card = document.getElementById('grad-pending-card');
  const titleEl = document.getElementById('grad-pending-title');
  const textEl = document.getElementById('grad-pending-text');
  const metaEl = document.getElementById('grad-pending-meta');
  if (!card || !titleEl || !textEl || !metaEl) return;

  const profile = getAllProfiles()[nim] || null;
  const nama = profile && profile.nama ? String(profile.nama) : '';
  const announced = Number(info.announced) || 0;

  let title = 'Belum Ada Hasil Kelulusan';
  let text = '';

  if (info.offline) {
    title = 'Hasil Kelulusan Belum Dapat Dimuat';
    text = `Data kelulusan untuk NIM ${nim} belum bisa diambil saat ini. Periksa koneksi internet lalu tekan tombol "Cek Ulang".`;
  } else if (info.error) {
    title = 'Gagal Memeriksa Kelulusan';
    text = `Terjadi kendala saat mengambil data kelulusan untuk NIM ${nim}. Silakan coba lagi beberapa saat atau hubungi panitia.`;
  } else if (info.published === false) {
    text = info.message
      ? info.message
      : `Panitia belum membuka pengumuman hasil kelulusan peserta. Silakan cek kembali sesuai jadwal resmi dari panitia.`;
  } else if (announced === 0) {
    text = `Panitia belum mengumumkan hasil kelulusan. NIM ${nim} belum memiliki hasil final pada rekap kelulusan — silakan cek kembali setelah pengumuman resmi dibuka.`;
  } else {
    text = `NIM ${nim} belum tercantum pada rekap kelulusan yang sudah diumumkan panitia. Pastikan NIM yang dimasukkan sudah benar, atau hubungi panitia bila kamu merasa sudah mendaftar.`;
  }

  titleEl.textContent = title;
  textEl.textContent = text;

  const meta = [];
  if (nama) meta.push(`<span>Nama: <strong>${escapeHtml(nama)}</strong></span>`);
  meta.push(`<span>NIM: <strong>${escapeHtml(nim)}</strong></span>`);
  if (!info.offline && info.published === false) {
    meta.push('<span>Status: <strong>Belum diumumkan panitia</strong></span>');
    if (info.scheduleText) {
      meta.push(`<span>Jadwal: <strong>${escapeHtml(info.scheduleText)}</strong></span>`);
    }
  } else if (!info.offline && announced > 0) {
    meta.push(`<span>Hasil terbit: <strong>${announced} peserta</strong></span>`);
  } else if (!info.offline) {
    meta.push('<span>Status: <strong>Menunggu pengumuman</strong></span>');
  }
  if (info.error) meta.push(`<span>Info: <strong>${escapeHtml(info.error)}</strong></span>`);
  metaEl.innerHTML = meta.join('');

  card.classList.remove('hidden');
}

function ulangiCekKelulusan() {
  const form = document.getElementById('check-graduation-form');
  if (form) form.requestSubmit();
}

function findMatchedDepartment(rawDept) {
  const raw = String(rawDept || '').trim();
  const norm = normalizeDeptToken(raw);
  if (!norm) return null;

  const exact = APP_CONFIG.DEPARTMENTS.find(
    (d) => normalizeDeptToken(d.id) === norm || normalizeDeptToken(d.name) === norm
  );
  if (exact) return exact;

  if (norm === 'SEKBEN' || norm.includes('SEKRETARISBENDAHARA')) {
    return APP_CONFIG.DEPARTMENTS.find((d) => d.id === 'SEKBEND') || null;
  }

  return APP_CONFIG.DEPARTMENTS.find((d) => {
    const idRe = new RegExp(`(^|[^A-Z0-9])${normalizeDeptToken(d.id)}([^A-Z0-9]|$)`);
    const upper = raw.toUpperCase();
    return idRe.test(upper) || (d.id === 'SEKBEND' && /(^|[^A-Z0-9])SEKBEN([^A-Z0-9]|$)/.test(upper));
  }) || null;
}

function formatDepartmentDisplayName(rawDept, matchedDept) {
  const raw = String(rawDept || '').trim();
  if (!raw) return '';
  if (matchedDept) return matchedDept.name;

  // Fallback: singkatan murni tetap kapital semua, akronim/kata lain kapital di huruf pertama.
  const pureAbbreviations = new Set(['PSDM', 'PH', 'BPH', 'HMJ', 'KBMK', 'IT', 'PR', 'HRD', 'SOP', 'LPJ']);
  return raw
    .split(/\s+/)
    .map((word) => {
      const upper = word.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (pureAbbreviations.has(upper)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function renderGraduationResult(rec) {
  const statusUpper = String(rec.status || '').toUpperCase();
  const isPassed = statusUpper === 'LULUS' || statusUpper === 'DITERIMA';

  const matchedDept = findMatchedDepartment(rec.deptId || rec.departemen);
  const deptDisplay = formatDepartmentDisplayName(rec.departemen, matchedDept);

  const card = document.getElementById('graduation-result-card');
  const header = document.getElementById('grad-header');
  const pill = document.getElementById('grad-status-pill');
  const headline = document.getElementById('grad-headline');
  const subheadline = document.getElementById('grad-subheadline');

  header.classList.remove('grad-header-pass', 'grad-header-fail');
  header.classList.add(isPassed ? 'grad-header-pass' : 'grad-header-fail');
  card.classList.toggle('mode-fail', !isPassed);

  pill.textContent = isPassed ? 'DINYATAKAN LULUS' : (statusUpper || 'BELUM LULUS');
  headline.textContent = isPassed
    ? 'Selamat! Kamu Diterima Sebagai PH HMJ KBMK Unsoed 2027'
    : 'Terima Kasih Atas Semangat & Perjuanganmu di Open Recruitment';
  subheadline.textContent = `Kabinet Resonansi Juang 2027/2028 • ${deptDisplay || '-'}`;

  document.getElementById('grad-name').textContent = rec.nama || '-';
  document.getElementById('grad-nim').textContent = `NIM: ${normalizeNim(rec.nim)}`;
  document.getElementById('grad-dept-label').textContent = isPassed ? 'Departemen Diterima:' : 'Status Seleksi:';
  document.getElementById('grad-dept').textContent = isPassed ? (deptDisplay || '-') : 'Mohon maaf Anda belum diterima pada periode ini';
  document.getElementById('grad-greeting-text').textContent = isPassed
    ? `Selamat atas amanah barumu bersama ${deptDisplay || 'departemen pilihanmu'} di Kabinet Resonansi Juang.`
    : 'Setiap langkah dan proses yang telah kamu jalani adalah bagian dari perjalanan bertumbuh. Tetap berkarya untuk KBMK Unsoed!';

  const photoEl = document.getElementById('grad-photo');
  const localProfile = getAllProfiles()[normalizeNim(rec.nim)];
  photoEl.src = rec.photoUrl || localProfile?.photoPreview || 'assets/img/dept-psdm.jpg';
  photoEl.classList.remove('is-blurred');

  const fallbackSpeech = matchedDept ? APP_CONFIG.KADEP_SPEECHES[matchedDept.id] : null;

  document.getElementById('kadep-title').textContent = isPassed
    ? `Ucapan Kepala Departemen ${deptDisplay}`
    : 'Pesan & Apresiasi Panitia';

  const speechText = rec.ucapanTeks || (isPassed && fallbackSpeech ? fallbackSpeech.text : '');
  const textEl = document.getElementById('kadep-text-content');
  textEl.textContent = speechText || (isPassed ? 'Ucapan kepala departemen akan segera ditampilkan.' : 'Pesan semangat dari panitia & jajaran Kabinet Resonansi Juang.');

  const actionsEl = document.getElementById('kadep-doc-actions');
  // Dokumen resmi (PDF/Google Docs) hanya relevan untuk peserta yang lulus.
  const pdfUrl = isPassed
    ? normalizeExternalUrl(rec.ucapanPdfUrl || (fallbackSpeech ? fallbackSpeech.pdfUrl : ''), true)
    : '';
  const gdocsUrl = isPassed
    ? normalizeExternalUrl(rec.ucapanGdocsUrl || (fallbackSpeech ? fallbackSpeech.gdocsUrl : ''), true)
    : '';

  const docButtons = [];
  if (pdfUrl) {
    docButtons.push(`<a href="${escapeHtml(pdfUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Buka Ucapan (PDF)</a>`);
  }
  if (gdocsUrl) {
    docButtons.push(`<a href="${escapeHtml(gdocsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Buka Ucapan (Google Docs)</a>`);
  }
  actionsEl.innerHTML = docButtons.join('');

  const letterBtn = document.getElementById('grad-letter-link');
  const letterUrl = isPassed ? normalizeExternalUrl(rec.suratPdfUrl, true) : '';
  if (isPassed && letterUrl) {
    letterBtn.href = letterUrl;
    letterBtn.classList.remove('disabled-link');
    letterBtn.textContent = 'Unduh / Buka Surat Penerimaan (PDF)';
  } else {
    letterBtn.href = '#';
    letterBtn.classList.add('disabled-link');
    letterBtn.textContent = isPassed ? 'Surat PDF Belum Tersedia di Drive' : 'Surat Penerimaan Khusus Peserta Lulus';
  }

  card.classList.remove('hidden');
}