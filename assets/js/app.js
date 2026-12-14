const STORAGE_KEYS = {
  SESSION_NIM: 'RJ_2728_ACTIVE_NIM',
  PROFILES: 'RJ_2728_PROFILES_V1',
  SLOTS: 'RJ_2728_SLOTS_V1'
};

const state = {
  currentView: 'home',
  slideIndex: 0,
  quoteIndex: 0,
  selectedDepts: [],
  selectedSlotId: '',
  slots: [],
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

  await syncSlotsFromBackend();
});

function normalizeNim(val) {
  return String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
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
  state.selectedSlotId = '';
  state.uploads = { ml: null, cv: null, photo: null, photoPreview: '' };
  document.getElementById('quick-start-form')?.reset();
  document.getElementById('registration-form')?.reset();
  updateSelectionUI();
  renderSlotsGrid();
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

  const slotObj = state.slots.find((s) => s.id === profile.slotId) || profile.slotSnapshot || null;
  const slotBadge = document.getElementById('summary-slot-badge');
  const slotDetail = document.getElementById('summary-slot-detail');

  if (slotObj) {
    slotBadge.textContent = slotObj.label;
    slotDetail.textContent = 'Jadwal wawancara terkonfirmasi. Gunakan tombol Google Meet atau Zoom di bawah saat sesi berlangsung.';
  } else {
    slotBadge.textContent = 'Belum Terjadwal';
    slotDetail.textContent = 'Silakan pilih jadwal wawancara pada menu Daftar / Jadwal.';
  }

  bindMeetingLink('link-gmeet-btn', 'link-gmeet-label', slotObj?.gmeetUrl, 'Buka Ruang Google Meet');
  bindMeetingLink('link-zoom-btn', 'link-zoom-label', slotObj?.zoomUrl, 'Buka Ruang Zoom');

  const deptListEl = document.getElementById('summary-departments-list');
  const chosenDepts = (profile.departments || []).map((id) => APP_CONFIG.DEPARTMENTS.find((d) => d.id === id)).filter(Boolean);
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

  const cleanUrl = String(url || '').trim();
  if (cleanUrl && /^https?:\/\//i.test(cleanUrl)) {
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
}

function clearDepartmentSelection() {
  state.selectedDepts = [];
  updateSelectionUI();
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
    return;
  }
  try {
    const res = await fetch(`${APP_CONFIG.APPS_SCRIPT_URL}?action=getSlots`);
    const json = await res.json();
    if (json && json.ok && Array.isArray(json.slots) && json.slots.length) {
      state.slots = json.slots;
      localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(state.slots));
      renderSlotsGrid();
      hydrateFromSavedSession();
    }
  } catch {
    // Tetap gunakan cache/default jika offline atau belum deploy
  }
}

function renderSlotsGrid() {
  const grid = document.getElementById('slots-grid');
  if (!grid) return;

  grid.innerHTML = state.slots.map((slot) => {
    const isSelected = state.selectedSlotId === slot.id;
    const isFull = Number(slot.quotaLeft) <= 0 && !isSelected;
    return `
      <button
        type="button"
        class="slot-btn ${isSelected ? 'active' : ''}"
        ${isFull ? 'disabled' : ''}
        onclick="selectInterviewSlot('${slot.id}')"
      >
        <span class="slot-time">${slot.label}</span>
        <span class="slot-quota">${isFull ? 'Kuota penuh' : `Sisa kuota: ${slot.quotaLeft}`}</span>
      </button>
    `;
  }).join('');

  updateMeetingPanelForSelectedSlot();
}

function selectInterviewSlot(slotId) {
  state.selectedSlotId = slotId;
  renderSlotsGrid();
}

function updateMeetingPanelForSelectedSlot() {
  const slot = state.slots.find((s) => s.id === state.selectedSlotId);
  const gmeetEl = document.getElementById('form-gmeet-link');
  const zoomEl = document.getElementById('form-zoom-link');
  if (!gmeetEl || !zoomEl) return;

  const setLink = (el, url, textActive) => {
    const clean = String(url || '').trim();
    if (clean && /^https?:\/\//i.test(clean)) {
      el.href = clean;
      el.textContent = textActive;
      el.classList.remove('disabled-link');
    } else {
      el.href = '#';
      el.textContent = 'Belum diisi panitia';
      el.classList.add('disabled-link');
    }
  };

  setLink(gmeetEl, slot?.gmeetUrl, 'Buka Link Google Meet');
  setLink(zoomEl, slot?.zoomUrl, 'Buka Link Zoom');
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

function populateRegistrationFormFromSession() {
  const profile = getActiveProfile();
  if (!profile) return;

  document.getElementById('reg-nama').value = profile.nama || '';
  document.getElementById('reg-nim').value = normalizeNim(profile.nim || '');
  state.selectedDepts = Array.isArray(profile.departments) ? [...profile.departments] : [];
  state.selectedSlotId = profile.slotId || '';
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
  renderSlotsGrid();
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
  if (!state.selectedSlotId) {
    showToast('Silakan pilih jadwal wawancara terlebih dahulu.');
    return;
  }

  const submitBtn = document.getElementById('submit-reg-btn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Menyimpan data & mengunggah berkas...';

  try {
    const mlInput = document.getElementById('file-ml');
    const cvInput = document.getElementById('file-cv');
    const photoInput = document.getElementById('file-photo');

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

    const slotObj = state.slots.find((s) => s.id === state.selectedSlotId) || null;
    const payload = {
      action: 'submitRegistration',
      nim,
      nama,
      departments: state.selectedDepts,
      slotId: state.selectedSlotId,
      slotLabel: slotObj ? slotObj.label : '',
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
      slotId: state.selectedSlotId,
      slotSnapshot: slotObj,
      photoPreview: state.uploads.photoPreview || prevProfile.photoPreview || '',
      files: lightweightFiles,
      isSubmitted: true
    });

    showToast('Pendaftaran & jadwal wawancara berhasil disimpan.');
    navigateTo('home');
  } catch (err) {
    showToast(`Gagal menyimpan: ${err.message || 'Periksa koneksi / Apps Script'}`);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Simpan Pendaftaran & Jadwal';
  }
}

function prefillGraduationNim() {
  const input = document.getElementById('grad-nim-input');
  const active = getActiveProfile();
  if (input && active?.nim && !input.value) {
    input.value = active.nim;
  }
}

async function handleCheckGraduation(e) {
  e.preventDefault();
  const nim = normalizeNim(document.getElementById('grad-nim-input').value);
  if (!nim) return;

  const resultCard = document.getElementById('graduation-result-card');
  const emptyNotice = document.getElementById('grad-empty-notice');
  emptyNotice.classList.add('hidden');

  let record = null;
  let pendingFromBackend = false;

  if (APP_CONFIG.APPS_SCRIPT_URL && !APP_CONFIG.APPS_SCRIPT_URL.includes('GANTI_DENGAN_DEPLOYMENT_ID_KAMU')) {
    try {
      const res = await fetch(`${APP_CONFIG.APPS_SCRIPT_URL}?action=checkGraduation&nim=${encodeURIComponent(nim)}`);
      const json = await res.json();
      if (json && json.ok && json.found && json.data) {
        record = json.data;
      } else if (json && json.ok && json.pending) {
        pendingFromBackend = true;
      }
    } catch {
      // Fallback ke data lokal bila offline
    }
  }

  if (pendingFromBackend) {
    resultCard.classList.add('hidden');
    emptyNotice.textContent = `Hasil kelulusan NIM ${nim} belum diumumkan. Silakan cek kembali sesuai jadwal pengumuman panitia.`;
    emptyNotice.classList.remove('hidden');
    return;
  }

  if (!record) {
    const localProfile = getAllProfiles()[nim];
    if (localProfile) {
      record = {
        nim: localProfile.nim,
        nama: localProfile.nama,
        status: 'MENUNGGU KONFIRMASI',
        departemen: (APP_CONFIG.DEPARTMENTS.find((d) => d.id === (localProfile.departments || [])[0]) || {}).name || '-',
        deptId: (localProfile.departments || [])[0] || '',
        photoUrl: localProfile.photoPreview || '',
        ucapanTeks: '',
        ucapanPdfUrl: '',
        ucapanGdocsUrl: '',
        suratPdfUrl: ''
      };
    }
  }

  if (!record) {
    resultCard.classList.add('hidden');
    emptyNotice.textContent = `Data kelulusan untuk NIM ${nim} belum ditemukan pada rekap panitia.`;
    emptyNotice.classList.remove('hidden');
    return;
  }

  renderGraduationResult(record);
}

function renderGraduationResult(rec) {
  const statusUpper = String(rec.status || '').toUpperCase();
  const isPassed = statusUpper === 'LULUS' || statusUpper === 'DITERIMA';

  const card = document.getElementById('graduation-result-card');
  const header = document.getElementById('grad-header');
  const pill = document.getElementById('grad-status-pill');
  const headline = document.getElementById('grad-headline');
  const subheadline = document.getElementById('grad-subheadline');

  header.classList.remove('grad-header-pass', 'grad-header-fail');
  header.classList.add(isPassed ? 'grad-header-pass' : 'grad-header-fail');

  pill.textContent = isPassed ? 'DINYATAKAN LULUS' : (statusUpper || 'BELUM LULUS');
  headline.textContent = isPassed
    ? 'Selamat! Kamu Diterima Sebagai PH HMJ KBMK Unsoed 2027'
    : 'Terima Kasih Atas Semangat & Perjuanganmu di Open Recruitment';
  subheadline.textContent = `Kabinet Resonansi Juang 2027/2028 • ${rec.departemen || '-'}`;

  document.getElementById('grad-name').textContent = rec.nama || '-';
  document.getElementById('grad-nim').textContent = `NIM: ${normalizeNim(rec.nim)}`;
  document.getElementById('grad-dept').textContent = isPassed ? (rec.departemen || '-') : 'Tidak Diterima pada Periode Ini';
  document.getElementById('grad-greeting-text').textContent = isPassed
    ? `Selamat atas amanah barumu bersama ${rec.departemen || 'departemen pilihanmu'} di Kabinet Resonansi Juang.`
    : 'Setiap langkah dan proses yang telah kamu jalani adalah bagian dari perjalanan bertumbuh. Tetap berkarya untuk KBMK Unsoed!';

  const photoEl = document.getElementById('grad-photo');
  const localProfile = getAllProfiles()[normalizeNim(rec.nim)];
  photoEl.src = rec.photoUrl || localProfile?.photoPreview || 'assets/img/dept-psdm.jpg';
  photoEl.classList.toggle('is-blurred', !isPassed);

  const deptKey = String(rec.deptId || rec.departemen || '').toUpperCase();
  const matchedDept = APP_CONFIG.DEPARTMENTS.find(
    (d) => d.id.toUpperCase() === deptKey || d.name.toUpperCase() === deptKey
  );
  const fallbackSpeech = matchedDept ? APP_CONFIG.KADEP_SPEECHES[matchedDept.id] : null;

  document.getElementById('kadep-title').textContent = `Ucapan Kepala Departemen ${matchedDept ? matchedDept.name : (rec.departemen || '')}`;

  const speechText = rec.ucapanTeks || (isPassed && fallbackSpeech ? fallbackSpeech.text : '');
  const textEl = document.getElementById('kadep-text-content');
  textEl.textContent = speechText || (isPassed ? 'Ucapan kepala departemen akan segera ditampilkan.' : 'Pesan semangat dari panitia & jajaran Kabinet Resonansi Juang.');

  const actionsEl = document.getElementById('kadep-doc-actions');
  const pdfUrl = rec.ucapanPdfUrl || (fallbackSpeech ? fallbackSpeech.pdfUrl : '');
  const gdocsUrl = rec.ucapanGdocsUrl || (fallbackSpeech ? fallbackSpeech.gdocsUrl : '');

  const docButtons = [];
  if (pdfUrl) {
    docButtons.push(`<a href="${pdfUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Buka Ucapan (PDF)</a>`);
  }
  if (gdocsUrl) {
    docButtons.push(`<a href="${gdocsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Buka Ucapan (Google Docs)</a>`);
  }
  actionsEl.innerHTML = docButtons.join('');

  const letterBtn = document.getElementById('grad-letter-link');
  const letterUrl = String(rec.suratPdfUrl || '').trim();
  if (isPassed && letterUrl && /^https?:\/\//i.test(letterUrl)) {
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