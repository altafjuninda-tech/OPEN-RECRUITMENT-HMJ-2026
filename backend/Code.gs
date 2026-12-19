/**
 * BACKEND OPEN RECRUITMENT HMJ KBMK UNSOED
 * Apps Script — kompatibel dengan frontend assets/js/app.js
 *
 * Sheet yang dipakai:
 * - Pendaftaran       : data pendaftar (kolom lama dipertahankan, kolom baru ditambahkan otomatis)
 * - Jadwal_Wawancara  : departemen | tanggal | waktu | kuota | link__zoom | link_meet | terisi
 * - Kelulusan         : NIM | Nama | Status | Departemen | Ucapan Teks |
 *                       Link Ucapan PDF | Link Ucapan GDocs | Link Surat Penerimaan PDF
 * - Pengaturan        : kontrol rilis pengumuman oleh panitia (tampilkan_pengumuman = YA / TIDAK)
 *
 * Sheet "Slot" tidak dipakai lagi. Sheet lama "Booking_Wawancara" tidak diubah/dihapus.
 */

const CONFIG = {
  ROOT_DRIVE_FOLDER_ID: '1msN5nJ3frASkfW2WcIqo181wpSRFh1CJ',
  SUBFOLDERS: {
    ml: 'Motivation Letter',
    cv: 'CV',
    photo: 'Pas Foto 3x4'
  },
  SHEET_REGISTRATION: 'Pendaftaran',
  SHEET_INTERVIEW: 'Jadwal_Wawancara',
  SHEET_GRADUATION: 'Kelulusan',
  SHEET_SETTINGS: 'Pengaturan',
  GRADUATION_FOLDER: 'Kelulusan',
  GRADUATION_SUBFOLDERS: {
    ucapan: 'Ucapan Pesan',
    surat: 'Surat Resmi Kelulusan'
  },
  DRIVE_CACHE_KEY_PREFIX: 'RJ_GRAD_DRIVE_INDEX_V1_',
  DRIVE_CACHE_TTL_SEC: 300
};

const REG_HEADERS = [
  'timestamp', 'nim', 'nama_lengkap', 'departemen_pilihan_1', 'departemen_pilihan_2',
  'slot_id', 'jadwal_wawancara',
  'slot_id_1', 'jadwal_wawancara_1', 'slot_id_2', 'jadwal_wawancara_2',
  'link_motivation_letter', 'link_cv', 'link_pas_foto_3x4',
  'status_berkas', 'status_kelulusan'
];

const GRAD_HEADERS = [
  'NIM', 'Nama', 'Status', 'Departemen', 'Ucapan Teks',
  'Link Ucapan PDF', 'Link Ucapan GDocs', 'Link Surat Penerimaan PDF'
];

const SETTINGS_HEADERS = ['pengaturan', 'nilai', 'keterangan'];

const DEFAULT_SETTINGS_ROWS = [
  [
    'tampilkan_pengumuman',
    'TIDAK',
    'Pilih YA untuk menampilkan hasil kelulusan di website, atau TIDAK untuk menahan pengumuman.'
  ],
  [
    'pesan_belum_diumumkan',
    '',
    'Opsional: pesan khusus yang ditampilkan ke peserta saat pengumuman belum dibuka.'
  ],
  [
    'jadwal_pengumuman',
    '',
    'Opsional: info tanggal/jam pengumuman, contoh: 25 Des 2026 pukul 19.00 WIB.'
  ]
];

const DEPT_DISPLAY_NAMES = {
  SEKBEND: 'Sekbend',
  PSDM: 'PSDM',
  SOSIAL: 'Sosial',
  KASTRAD: 'Kastrad',
  PENDPRO: 'Pendpro',
  KESMA: 'Kesma',
  MEDIKOM: 'Medikom',
  INTERNA: 'Interna',
  EXTERNA: 'Externa',
  LITBANG: 'Litbang'
};

const BULAN_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const FINAL_STATUSES = ['LULUS', 'DITERIMA', 'TIDAK LULUS', 'TIDAK DITERIMA', 'DITOLAK', 'GAGAL'];
const MAX_FILE_BYTES = 8 * 1024 * 1024;

/* ============================ MENU PANITIA DI SHEETS ============================ */

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Panel Panitia')
      .addItem('Buka Pengumuman Kelulusan (YA)', 'bukaPengumuman')
      .addItem('Tutup / Tahan Pengumuman (TIDAK)', 'tutupPengumuman')
      .addItem('Cek Status Pengumuman', 'cekStatusPengumuman')
      .addSeparator()
      .addItem('Buat Folder Kelulusan Drive', 'setupGraduationFolders')
      .addItem('Refresh Daftar File Drive Kelulusan', 'refreshGraduationDriveCache')
      .addItem('Pasang Dropdown LULUS / TIDAK LULUS', 'pasangDropdownStatusKelulusan')
      .addSeparator()
      .addItem('Setup / Perbarui Sheet', 'setupSheets')
      .addToUi();
  } catch (err) {
    // Abaikan jika tidak dijalankan dari UI Spreadsheet.
  }
}

function bukaPengumuman() {
  setSettingValue_('tampilkan_pengumuman', 'YA');
  notifyPanitia_('Pengumuman kelulusan sekarang DIBUKA (YA). Peserta sudah bisa mengecek hasil final.');
}

function tutupPengumuman() {
  setSettingValue_('tampilkan_pengumuman', 'TIDAK');
  notifyPanitia_('Pengumuman kelulusan sekarang DITUTUP (TIDAK). Peserta hanya melihat "Belum Ada Hasil Kelulusan".');
}

function cekStatusPengumuman() {
  const settings = getAnnouncementSettings_(SpreadsheetApp.getActiveSpreadsheet());
  const statusText = settings.isPublished ? 'DIBUKA (YA)' : 'DITUTUP / DITAHAN (TIDAK)';
  const schedule = settings.scheduleText ? `\nJadwal info: ${settings.scheduleText}` : '';
  notifyPanitia_(`Status pengumuman kelulusan saat ini: ${statusText}${schedule}`);
}

function notifyPanitia_(msg) {
  try {
    SpreadsheetApp.getUi().alert(msg);
  } catch (err) {
    // Abaikan bila dijalankan dari editor tanpa UI.
  }
  return msg;
}

/* ============================ ENTRY POINTS ============================ */

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || '';
  try {
    if (action === 'getSlots') {
      return jsonResponse({ ok: true, slots: getSlotsList() });
    }
    if (action === 'getSettings') {
      return jsonResponse({ ok: true, settings: getPublicSettings_() });
    }
    if (action === 'checkDriveFolders') {
      return jsonResponse({ ok: true, ...getGraduationDriveStatus_() });
    }
    if (action === 'checkGraduation') {
      const nim = normalizeNim(e.parameter.nim || '');
      if (!nim) return jsonResponse({ ok: false, error: 'NIM wajib diisi' });
      return jsonResponse({ ok: true, ...findGraduationByNim(nim) });
    }
    return jsonResponse({ ok: true, status: 'API Open Recruitment Resonansi Juang Aktif' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'submitRegistration') {
      return jsonResponse({ ok: true, ...saveRegistration(body) });
    }
    return jsonResponse({ ok: false, error: 'Aksi tidak dikenal' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

/**
 * Jalankan sekali dari editor Apps Script untuk menyiapkan sheet & header.
 * Tidak menghapus data lama.
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  getRegistrationSheet_(ss);
  getGraduationSheet_(ss);
  getSettingsSheet_(ss);
  applyGraduationDropdowns_(ss);
  ensureGraduationFolders_();
  return 'Setup selesai: sheet Pendaftaran, Kelulusan (dengan dropdown LULUS / TIDAK LULUS), Pengaturan, serta folder Drive Kelulusan siap.';
}

function pasangDropdownStatusKelulusan() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  getGraduationSheet_(ss);
  const info = applyGraduationDropdowns_(ss);
  const msg = `Dropdown status kelulusan terpasang (${info.options.join(', ')}):\n- Sheet Kelulusan kolom Status: ${info.kelulusan ? 'OK' : 'kolom tidak ditemukan'}\n- Sheet Pendaftaran kolom status_kelulusan: ${info.pendaftaran ? 'OK' : 'kolom tidak ditemukan'}`;
  return notifyPanitia_(msg);
}

function applyGraduationDropdowns_(ss) {
  const options = ['LULUS', 'TIDAK LULUS', 'Dalam Proses'];
  const result = { options, kelulusan: false, pendaftaran: false };
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(options, true)
    .setAllowInvalid(true)
    .setHelpText('Pilih LULUS, TIDAK LULUS, atau Dalam Proses (belum diumumkan).')
    .build();

  const applyToColumn = (sheet, colIndexZeroBased) => {
    if (!sheet || colIndexZeroBased < 0) return false;
    const totalRows = Math.max(sheet.getMaxRows() - 1, 1);
    const range = sheet.getRange(2, colIndexZeroBased + 1, totalRows, 1);
    range.setDataValidation(rule);
    return true;
  };

  const gradSheet = ss.getSheetByName(CONFIG.SHEET_GRADUATION);
  if (gradSheet) {
    const gradCols = getGraduationColumns_(gradSheet);
    if (applyToColumn(gradSheet, gradCols.status)) {
      result.kelulusan = true;
      applyStatusConditionalFormatting_(gradSheet, gradCols.status);
    }
  }

  const regSheet = ss.getSheetByName(CONFIG.SHEET_REGISTRATION);
  if (regSheet) {
    const regStatusCol = findColumn_(regSheet, ['status_kelulusan', 'status kelulusan']);
    if (applyToColumn(regSheet, regStatusCol)) {
      result.pendaftaran = true;
      applyStatusConditionalFormatting_(regSheet, regStatusCol);
    }
  }

  return result;
}

function applyStatusConditionalFormatting_(sheet, colIndexZeroBased) {
  try {
    const colNum = colIndexZeroBased + 1;
    const totalRows = Math.max(sheet.getMaxRows() - 1, 1);
    const targetRange = sheet.getRange(2, colNum, totalRows, 1);
    const targetA1 = targetRange.getA1Notation();

    // Hapus hanya rule lama yang menargetkan kolom status yang sama agar format lain tetap aman.
    const keptRules = sheet.getConditionalFormatRules().filter((r) => {
      const ranges = r.getRanges ? r.getRanges() : [];
      return !ranges.some((rg) => rg.getA1Notation() === targetA1);
    });

    const newRules = [
      SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo('LULUS')
        .setBackground('#dcfce7')
        .setFontColor('#166534')
        .setBold(true)
        .setRanges([targetRange])
        .build(),
      SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo('TIDAK LULUS')
        .setBackground('#fee2e2')
        .setFontColor('#991b1b')
        .setBold(true)
        .setRanges([targetRange])
        .build(),
      SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo('Dalam Proses')
        .setBackground('#fef3c7')
        .setFontColor('#92400e')
        .setBold(true)
        .setRanges([targetRange])
        .build()
    ];

    sheet.setConditionalFormatRules(keptRules.concat(newRules));
  } catch (err) {
    // Abaikan jika pewarnaan bersyarat gagal diterapkan.
  }
}

function setupGraduationFolders() {
  const info = ensureGraduationFolders_();
  const msg = `Folder Drive siap di dalam folder utama:\n- ${info.rootName}/${CONFIG.GRADUATION_FOLDER}/${CONFIG.GRADUATION_SUBFOLDERS.ucapan}\n- ${info.rootName}/${CONFIG.GRADUATION_FOLDER}/${CONFIG.GRADUATION_SUBFOLDERS.surat}`;
  return notifyPanitia_(msg);
}

function refreshGraduationDriveCache() {
  clearGraduationDriveCache_();
  const ucapanFiles = getGraduationDriveFiles_('ucapan', true);
  const suratFiles = getGraduationDriveFiles_('surat', true);
  const msg = `Daftar file Drive Kelulusan diperbarui:\n- ${CONFIG.GRADUATION_SUBFOLDERS.ucapan}: ${ucapanFiles.length} file\n- ${CONFIG.GRADUATION_SUBFOLDERS.surat}: ${suratFiles.length} file`;
  return notifyPanitia_(msg);
}

/**
 * Opsional. Jalankan manual dari editor Apps Script bila sheet "Slot" lama
 * sudah tidak diperlukan lagi. Tidak dijalankan otomatis.
 */
function hapusSheetSlotLama() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Slot');
  if (!sheet) return 'Sheet "Slot" tidak ada.';
  ss.deleteSheet(sheet);
  return 'Sheet "Slot" dihapus. Jadwal wawancara kini hanya dari sheet Jadwal_Wawancara.';
}

/* ============================ SETTINGS (RILIS PENGUMUMAN) ============================ */

function getSettingsSheet_(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_SETTINGS);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_SETTINGS);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, SETTINGS_HEADERS.length).setValues([SETTINGS_HEADERS]);
    sheet.getRange(2, 1, DEFAULT_SETTINGS_ROWS.length, SETTINGS_HEADERS.length).setValues(DEFAULT_SETTINGS_ROWS);
    applyPublishDropdown_(sheet, 2);
    return sheet;
  }

  ensureHeaders_(sheet, SETTINGS_HEADERS);
  const existingKeys = readSettingsRowsMap_(sheet);
  DEFAULT_SETTINGS_ROWS.forEach((defRow) => {
    const key = normalizeHeaderKey_(defRow[0]);
    if (!existingKeys[key]) {
      sheet.appendRow(defRow);
      if (key === normalizeHeaderKey_('tampilkan_pengumuman')) {
        applyPublishDropdown_(sheet, sheet.getLastRow());
      }
    } else if (key === normalizeHeaderKey_('tampilkan_pengumuman')) {
      applyPublishDropdown_(sheet, existingKeys[key].rowIndex);
    }
  });
  return sheet;
}

function applyPublishDropdown_(sheet, rowIndex) {
  try {
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['YA', 'TIDAK'], true)
      .setAllowInvalid(true)
      .setHelpText('Pilih YA untuk membuka pengumuman kelulusan, atau TIDAK untuk menutupnya.')
      .build();
    sheet.getRange(rowIndex, 2).setDataValidation(rule);
  } catch (err) {
    // Abaikan bila gagal menerapkan validasi.
  }
}

function readSettingsRowsMap_(sheet) {
  const map = {};
  if (!sheet || sheet.getLastRow() < 2) return map;
  const cols = {
    key: findColumn_(sheet, ['pengaturan', 'key', 'setting', 'nama']),
    val: findColumn_(sheet, ['nilai', 'value', 'status', 'isi'])
  };
  if (cols.key === -1 || cols.val === -1) return map;

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  rows.forEach((row, i) => {
    const norm = normalizeHeaderKey_(row[cols.key]);
    if (!norm) return;
    map[norm] = {
      rowIndex: i + 2,
      colVal: cols.val + 1,
      value: String(row[cols.val] === undefined || row[cols.val] === null ? '' : row[cols.val]).trim()
    };
  });
  return map;
}

function setSettingValue_(settingKey, value) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getSettingsSheet_(ss);
  const map = readSettingsRowsMap_(sheet);
  const norm = normalizeHeaderKey_(settingKey);
  if (map[norm]) {
    sheet.getRange(map[norm].rowIndex, map[norm].colVal).setValue(value);
  } else {
    sheet.appendRow([settingKey, value, '']);
  }
}

function parseBooleanSetting_(raw) {
  const norm = String(raw || '').trim().toUpperCase();
  if (!norm) return false;
  return ['YA', 'Y', 'YES', 'TRUE', '1', 'BUKA', 'DIBUKA', 'AKTIF', 'ON', 'PUBLISH', 'PUBLISHED', 'TAMPIL', 'TAMPILKAN'].indexOf(norm) !== -1;
}

function getAnnouncementSettings_(ss) {
  const sheet = getSettingsSheet_(ss);
  const map = readSettingsRowsMap_(sheet);
  const pubItem = map[normalizeHeaderKey_('tampilkan_pengumuman')];
  const msgItem = map[normalizeHeaderKey_('pesan_belum_diumumkan')];
  const schedItem = map[normalizeHeaderKey_('jadwal_pengumuman')];

  return {
    isPublished: pubItem ? parseBooleanSetting_(pubItem.value) : false,
    rawPublishValue: pubItem ? pubItem.value : 'TIDAK',
    message: msgItem ? msgItem.value : '',
    scheduleText: schedItem ? schedItem.value : ''
  };
}

function getPublicSettings_() {
  const settings = getAnnouncementSettings_(SpreadsheetApp.getActiveSpreadsheet());
  return {
    published: settings.isPublished,
    message: settings.isPublished ? '' : settings.message,
    scheduleText: settings.scheduleText
  };
}

/* ============================ REGISTRATION ============================ */

function saveRegistration(body) {
  const nim = normalizeNim(body.nim);
  const nama = String(body.nama || '').trim();
  const depts = Array.isArray(body.departments) ? body.departments.map((d) => String(d || '').trim()).filter(Boolean) : [];

  // Dukung format baru: 2 jadwal wawancara (masing-masing 1 per departemen pilihan).
  // Tetap terima format lama (slotId tunggal) bila request datang dari cache frontend lama.
  const rawSlotIds = Array.isArray(body.slotIds)
    ? body.slotIds.map((s) => String(s || '').trim().toUpperCase())
    : [];
  const rawSlotLabels = Array.isArray(body.slotLabels)
    ? body.slotLabels.map((s) => String(s || '').trim())
    : [];

  const legacySlotId = String(body.slotId || '').trim().toUpperCase();
  const legacySlotLabel = String(body.slotLabel || '').trim();

  const slotIds = rawSlotIds.length
    ? rawSlotIds.filter(Boolean)
    : (legacySlotId ? [legacySlotId] : []);

  if (!nim) throw new Error('NIM wajib diisi');
  if (!nama) throw new Error('Nama wajib diisi');
  if (depts.length < 2) throw new Error('Pilih 2 departemen terlebih dahulu');
  if (rawSlotIds.length) {
    if (rawSlotIds.length < 2 || !rawSlotIds[0] || !rawSlotIds[1]) {
      throw new Error('Pilih 2 jadwal wawancara (masing-masing 1 untuk Departemen Pilihan 1 dan Pilihan 2)');
    }
  } else if (!slotIds.length) {
    throw new Error('Pilih jadwal wawancara terlebih dahulu');
  }

  const allSlots = getSlotsList();
  const findSlot = (id) => allSlots.filter((s) => s.id.toUpperCase() === id)[0] || null;
  const resolvedSlots = slotIds.map((id, idx) => {
    const slot = findSlot(id);
    if (!slot) throw new Error(`Slot wawancara pilihan ${idx + 1} tidak ditemukan`);
    if (rawSlotIds.length >= 2 && depts[idx]) {
      if (!slotMatchesDepartments_(slot, [depts[idx]])) {
        throw new Error(`Jadwal wawancara ${idx + 1} tidak tersedia untuk departemen ${depts[idx]}`);
      }
    } else if (!slotMatchesDepartments_(slot, depts)) {
      throw new Error('Jadwal wawancara tidak tersedia untuk departemen yang dipilih');
    }
    return slot;
  });

  const existingUsedSlots = getSlotsUsedByNim_(nim);
  const uniqueRequested = [];
  resolvedSlots.forEach((slot) => {
    const up = slot.id.toUpperCase();
    if (uniqueRequested.indexOf(up) === -1) uniqueRequested.push(up);
  });

  uniqueRequested.forEach((upId) => {
    const slot = findSlot(upId);
    if (slot && slot.quotaLeft <= 0 && existingUsedSlots.indexOf(upId) === -1) {
      throw new Error(`Kuota slot wawancara "${slot.label}" sudah penuh`);
    }
  });

  // Kewajiban unggah berkas: simpan ditolak bila salah satu berkas belum ada.
  const files = body.files || {};
  const wajibBerkas = [
    { key: 'ml', label: 'Motivation Letter' },
    { key: 'cv', label: 'CV' },
    { key: 'photo', label: 'Pas Foto 3x4' }
  ];
  wajibBerkas.forEach((item) => {
    const f = files[item.key];
    if (!f || (!f.base64 && !f.url)) {
      throw new Error(`Berkas ${item.label} wajib diunggah terlebih dahulu`);
    }
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const mlUrl = uploadBase64ToSubfolder(body.files && body.files.ml, nim, 'Motivation_Letter', CONFIG.SUBFOLDERS.ml);
    const cvUrl = uploadBase64ToSubfolder(body.files && body.files.cv, nim, 'CV', CONFIG.SUBFOLDERS.cv);
    const photoUrl = uploadBase64ToSubfolder(body.files && body.files.photo, nim, 'Pas_Foto_3x4', CONFIG.SUBFOLDERS.photo);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getRegistrationSheet_(ss);
    const headers = getHeaderMap_(sheet);
    const nimCol = headers['nim'];
    const lastRow = sheet.getLastRow();
    let existingRow = 0;
    let existing = {};

    if (lastRow > 1) {
      const rows = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues();
      for (let i = 0; i < rows.length; i++) {
        if (normalizeNim(rows[i][nimCol]) === nim) {
          existingRow = i + 2;
          existing = rowToObject_(sheet, rows[i], headers);
          break;
        }
      }
    }

    const slot1 = resolvedSlots[0];
    const slot2 = resolvedSlots[1] || null;
    const label1 = rawSlotLabels[0] || (slot1 ? slot1.label : legacySlotLabel);
    const label2 = rawSlotLabels[1] || (slot2 ? slot2.label : '');
    const combinedIds = slot2 ? `${slot1.id}, ${slot2.id}` : slot1.id;
    const combinedLabels = slot2
      ? `[${getDeptDisplayName_(depts[0])}] ${label1} | [${getDeptDisplayName_(depts[1])}] ${label2}`
      : label1;

    const record = Object.assign({}, existing, {
      timestamp: new Date(),
      nim,
      nama_lengkap: nama,
      departemen_pilihan_1: depts[0] || '',
      departemen_pilihan_2: depts[1] || '',
      slot_id: combinedIds,
      jadwal_wawancara: combinedLabels,
      slot_id_1: slot1 ? slot1.id : '',
      jadwal_wawancara_1: label1,
      slot_id_2: slot2 ? slot2.id : '',
      jadwal_wawancara_2: label2,
      link_motivation_letter: mlUrl || existing.link_motivation_letter || '',
      link_cv: cvUrl || existing.link_cv || '',
      link_pas_foto_3x4: photoUrl || existing.link_pas_foto_3x4 || '',
      status_berkas: existing.status_berkas || 'Menunggu',
      status_kelulusan: existing.status_kelulusan || ''
    });

    const rowValues = headersList_(sheet).map((h) => {
      const value = record[h];
      return value === undefined ? '' : value;
    });

    if (existingRow) {
      sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);
    } else {
      sheet.appendRow(rowValues);
    }

    // Catat pemakaian jadwal di kolom "terisi" secara unik per peserta (dilewati bila sel berisi formula).
    const previousUnique = extractSlotIdsFromRegRow_(existing);
    const nextUnique = uniqueRequested;
    previousUnique.forEach((oldId) => {
      if (nextUnique.indexOf(oldId) === -1) adjustInterviewFilled_(ss, oldId, -1);
    });
    nextUnique.forEach((newId) => {
      if (previousUnique.indexOf(newId) === -1) adjustInterviewFilled_(ss, newId, 1);
    });

    return {
      nim,
      slotIds: slot2 ? [slot1.id, slot2.id] : [slot1.id],
      files: {
        mlUrl: record.link_motivation_letter,
        cvUrl: record.link_cv,
        photoUrl: record.link_pas_foto_3x4
      },
      slots: getSlotsList()
    };
  } finally {
    lock.releaseLock();
  }
}

function extractSlotIdsFromRegRow_(row) {
  if (!row) return [];
  const raw = [];
  if (row.slot_id_1) raw.push(row.slot_id_1);
  if (row.slot_id_2) raw.push(row.slot_id_2);
  if (!raw.length && row.slot_id) {
    String(row.slot_id).split(/[,;|]+/).forEach((part) => {
      if (part && part.trim()) raw.push(part);
    });
  }
  const unique = [];
  raw.forEach((val) => {
    const id = String(val || '').trim().toUpperCase();
    if (id && unique.indexOf(id) === -1) unique.push(id);
  });
  return unique;
}

function getSlotsUsedByNim_(nim) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.SHEET_REGISTRATION);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const headers = getHeaderMap_(sheet);
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  for (let i = 0; i < rows.length; i++) {
    const row = rowToObject_(sheet, rows[i], headers);
    if (normalizeNim(row.nim) === nim) {
      return extractSlotIdsFromRegRow_(row);
    }
  }
  return [];
}

function getDeptDisplayName_(deptId) {
  const key = normalizeDeptToken_(deptId);
  return DEPT_DISPLAY_NAMES[key] || String(deptId || '').trim();
}

/* ============================ DRIVE UPLOAD ============================ */

function uploadBase64ToSubfolder(fileObj, nim, labelPrefix, subfolderName) {
  if (!fileObj || !fileObj.base64) {
    return (fileObj && fileObj.url) || '';
  }

  const root = DriveApp.getFolderById(CONFIG.ROOT_DRIVE_FOLDER_ID);
  const sub = getOrCreateSubfolder(root, subfolderName);
  const decoded = Utilities.base64Decode(fileObj.base64);
  if (decoded.length > MAX_FILE_BYTES) {
    throw new Error(`Ukuran file ${fileObj.name || labelPrefix} melebihi 8 MB`);
  }

  const ext = (fileObj.name || '').includes('.') ? '.' + fileObj.name.split('.').pop() : '';
  const finalName = `${nim}_${labelPrefix}${ext}`;
  const blob = Utilities.newBlob(decoded, fileObj.mimeType || 'application/octet-stream', finalName);

  // Ganti file lama dengan nama sama agar tidak menumpuk
  const existing = sub.getFilesByName(finalName);
  while (existing.hasNext()) {
    existing.next().setTrashed(true);
  }

  const created = sub.createFile(blob);
  // Supaya foto & PDF bisa dibuka dari web (link saja, tanpa login)
  created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return created.getUrl();
}

function getOrCreateSubfolder(parentFolder, folderName) {
  const iter = parentFolder.getFoldersByName(folderName);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(folderName);
}

/* ============================ JADWAL WAWANCARA ============================ */
/**
 * Sumber tunggal jadwal wawancara: sheet "Jadwal_Wawancara".
 * Mendukung satu maupun dua kolom link (mis. link__zoom + link_meet, atau 1 kolom link).
 * Juga membaca hyperlink (rich text / rumus =HYPERLINK) dan link tanpa https://.
 */

function getInterviewColumns_(sheet) {
  return {
    dept: findColumn_(sheet, ['departemen', 'department', 'dept']),
    date: findColumn_(sheet, ['tanggal', 'date', 'hari']),
    time: findColumn_(sheet, ['waktu', 'jam', 'time']),
    quota: findColumn_(sheet, ['kuota', 'quota']),
    filled: findColumn_(sheet, ['terisi', 'sudah terisi', 'booked', 'used']),
    gmeetCols: findColumnsContaining_(sheet, ['gmeet', 'googlemeet', 'meet']),
    zoomCols: findColumnsContaining_(sheet, ['zoom']),
    linkCols: findColumnsContaining_(sheet, ['link', 'tautan', 'url'])
  };
}

function findColumnsContaining_(sheet, keywords) {
  const lastCol = sheet.getLastColumn();
  if (!lastCol) return [];
  const header = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const wanted = keywords.map(normalizeHeaderKey_);
  const matches = [];
  for (let i = 0; i < header.length; i++) {
    const key = normalizeHeaderKey_(header[i]);
    if (!key) continue;
    if (wanted.some((w) => key.indexOf(w) !== -1)) {
      matches.push(i);
    }
  }
  return matches;
}

function readInterviewSlots_(ss) {
  const sheet = ss.getSheetByName(CONFIG.SHEET_INTERVIEW);
  if (!sheet || sheet.getLastRow() < 2) return { sheet, cols: null, slots: [] };

  const cols = getInterviewColumns_(sheet);
  if (cols.dept === -1 || cols.time === -1) return { sheet, cols, slots: [] };

  const numRows = sheet.getLastRow() - 1;
  const numCols = sheet.getLastColumn();
  const dataRange = sheet.getRange(2, 1, numRows, numCols);
  const rows = dataRange.getValues();
  const richRows = safeGetRichTextValues_(dataRange);
  const formulaRows = safeGetFormulas_(dataRange);

  const regCounts = countRegistrationsBySlot_(ss);
  const byId = {};
  const order = [];

  rows.forEach((row, i) => {
    const deptTokens = parseSlotDepartments_(cols.dept >= 0 ? row[cols.dept] : '');
    if (!deptTokens.length) return;

    const timeText = String((cols.time >= 0 ? row[cols.time] : '') || '').trim();
    if (!timeText) return;

    const dateInfo = formatInterviewDate_(cols.date >= 0 ? row[cols.date] : '');
    const id = buildInterviewSlotId_(deptTokens, dateInfo.key, timeText);
    const quota = Math.max(0, Number((cols.quota >= 0 ? row[cols.quota] : 0) || 0));
    const filledSheet = Math.max(0, Number((cols.filled >= 0 ? row[cols.filled] : 0) || 0));
    const links = extractMeetingLinksFromRow_(row, richRows ? richRows[i] : null, formulaRows ? formulaRows[i] : null, cols);

    if (byId[id]) {
      // Baris ganda dengan departemen/tanggal/waktu sama digabung kuotanya.
      byId[id].quota += quota;
      byId[id].filled += filledSheet;
      if (!byId[id].gmeetUrl && links.gmeetUrl) byId[id].gmeetUrl = links.gmeetUrl;
      if (!byId[id].zoomUrl && links.zoomUrl) byId[id].zoomUrl = links.zoomUrl;
      return;
    }

    byId[id] = {
      id,
      label: [dateInfo.text, /wib/i.test(timeText) ? timeText : `${timeText} WIB`]
        .filter(Boolean)
        .join(' • '),
      quota,
      filled: filledSheet,
      gmeetUrl: links.gmeetUrl,
      zoomUrl: links.zoomUrl,
      departments: deptTokens,
      rowIndex: i + 2
    };
    order.push(id);
  });

  const slots = order.map((id) => {
    const s = byId[id];
    const used = Math.max(s.filled, regCounts[id.toUpperCase()] || 0);
    return Object.assign({}, s, { quotaLeft: Math.max(0, s.quota - used) });
  });

  return { sheet, cols, slots };
}

function extractMeetingLinksFromRow_(row, richRow, formulaRow, cols) {
  let gmeetUrl = '';
  let zoomUrl = '';

  const checked = {};
  const collectCol = (colIdx, hint) => {
    if (colIdx < 0 || checked[colIdx]) return;
    checked[colIdx] = true;
    const urls = extractAllUrlsFromCell_(
      row[colIdx],
      richRow ? richRow[colIdx] : null,
      formulaRow ? formulaRow[colIdx] : ''
    );
    urls.forEach((u) => {
      if (/zoom\./i.test(u) || /zoomgov\.com/i.test(u)) {
        if (!zoomUrl) zoomUrl = u;
      } else if (/meet\.google\.com/i.test(u) || /g\.co\/meet/i.test(u)) {
        if (!gmeetUrl) gmeetUrl = u;
      } else if (hint === 'zoom') {
        if (!zoomUrl) zoomUrl = u;
      } else if (hint === 'meet') {
        if (!gmeetUrl) gmeetUrl = u;
      } else if (!gmeetUrl) {
        gmeetUrl = u;
      } else if (!zoomUrl) {
        zoomUrl = u;
      }
    });
  };

  (cols.gmeetCols || []).forEach((c) => collectCol(c, 'meet'));
  (cols.zoomCols || []).forEach((c) => collectCol(c, 'zoom'));
  (cols.linkCols || []).forEach((c) => collectCol(c, 'generic'));

  return { gmeetUrl, zoomUrl };
}

function getSlotsList() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const { slots } = readInterviewSlots_(ss);

  return slots.map((s) => ({
    id: s.id,
    label: s.label,
    quotaLeft: s.quotaLeft,
    gmeetUrl: s.gmeetUrl || '',
    zoomUrl: s.zoomUrl || '',
    departments: s.departments
  }));
}

/**
 * Menyesuaikan kolom "terisi" saat peserta menyimpan/mengganti jadwal.
 * Bila sel berisi formula, dibiarkan agar formula yang menghitung sendiri.
 */
function adjustInterviewFilled_(ss, slotId, delta) {
  if (!slotId || !delta) return;
  const { sheet, cols, slots } = readInterviewSlots_(ss);
  if (!sheet || !cols || cols.filled === -1) return;

  const slot = slots.filter((s) => s.id === String(slotId).trim().toUpperCase())[0];
  if (!slot) return;

  const cell = sheet.getRange(slot.rowIndex, cols.filled + 1);
  if (String(cell.getFormula() || '').trim()) return;

  const current = Number(cell.getValue()) || 0;
  cell.setValue(Math.max(0, current + delta));
}

/* ============================ SLOT ↔ DEPARTEMEN ============================ */

function normalizeDeptToken_(val) {
  return String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function parseSlotDepartments_(raw) {
  return String(raw || '')
    .split(/[,;\/|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function slotMatchesDepartments_(slot, deptIds) {
  const tokens = (slot && Array.isArray(slot.departments) ? slot.departments : [])
    .map(normalizeDeptToken_)
    .filter(Boolean);
  const selected = (Array.isArray(deptIds) ? deptIds : []).map(normalizeDeptToken_).filter(Boolean);
  if (!tokens.length || !selected.length) return false;
  return tokens.some((t) => selected.indexOf(t) !== -1);
}

function buildInterviewSlotId_(deptTokens, dateKey, timeText) {
  const deptPart = deptTokens.map(normalizeDeptToken_).join('+') || 'UMUM';
  const timePart = String(timeText || '').replace(/[^0-9]/g, '');
  return `JW-${deptPart}-${dateKey}-${timePart}`;
}

function formatInterviewDate_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) return dateInfoFromDate_(value);

  const raw = String(value || '').trim();
  if (!raw) return { key: 'TANPA-TANGGAL', text: '' };

  // Terima juga typo tanda hubung ganda seperti "2026--12-12".
  const iso = raw.match(/^(\d{4})-+(\d{1,2})-+(\d{1,2})$/);
  if (iso) {
    return dateInfoFromDate_(new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  }

  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) return dateInfoFromDate_(parsed);

  return { key: raw.toUpperCase().replace(/[^0-9A-Z]/g, ''), text: raw };
}

function dateInfoFromDate_(d) {
  return {
    key: Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyyMMdd'),
    text: `${HARI_ID[d.getDay()]}, ${d.getDate()} ${BULAN_ID[d.getMonth()]} ${d.getFullYear()}`
  };
}

function countRegistrationsBySlot_(ss) {
  const sheet = ss.getSheetByName(CONFIG.SHEET_REGISTRATION);
  const counts = {};
  if (!sheet || sheet.getLastRow() < 2) return counts;

  const headers = getHeaderMap_(sheet);
  if (headers['slot_id'] === undefined && headers['slot_id_1'] === undefined && headers['slot_id_2'] === undefined) {
    return counts;
  }

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  rows.forEach((rawRow) => {
    const obj = rowToObject_(sheet, rawRow, headers);
    const ids = extractSlotIdsFromRegRow_(obj);
    ids.forEach((id) => {
      counts[id] = (counts[id] || 0) + 1;
    });
  });
  return counts;
}

/* ============================ GRADUATION ============================ */

function getGraduationColumns_(sheet) {
  return {
    nim: findColumn_(sheet, ['nim']),
    nama: findColumn_(sheet, ['nama', 'nama lengkap']),
    status: findColumn_(sheet, ['status', 'status kelulusan', 'hasil', 'keterangan']),
    departemen: findColumn_(sheet, ['departemen', 'department', 'dept', 'departemen diterima']),
    ucapanTeks: findColumn_(sheet, ['ucapan teks', 'ucapan', 'pesan', 'pesan teks', 'ucapan kadep']),
    ucapanPdf: findColumn_(sheet, ['link ucapan pdf', 'ucapan pdf', 'file ucapan pdf', 'pdf ucapan', 'link pdf ucapan']),
    ucapanGdocs: findColumn_(sheet, ['link ucapan gdocs', 'link ucapan docs', 'ucapan gdocs', 'ucapan google docs', 'link google docs']),
    suratPdf: findColumn_(sheet, [
      'link surat penerimaan pdf', 'link surat penerimaan', 'surat penerimaan pdf',
      'surat penerimaan', 'link surat pdf', 'surat pdf', 'link surat'
    ])
  };
}

function countFinalGraduations_(sheet, cols) {
  if (!sheet || sheet.getLastRow() < 2) return 0;
  const colMap = cols || getGraduationColumns_(sheet);
  if (colMap.status === -1) return 0;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  let total = 0;
  for (let i = 0; i < rows.length; i++) {
    const status = String(rows[i][colMap.status] || '').trim().toUpperCase();
    if (status && FINAL_STATUSES.indexOf(status) !== -1) total++;
  }
  return total;
}

function findGraduationByNim(nim) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settings = getAnnouncementSettings_(ss);

  // Jika panitia belum membuka pengumuman, tahan semua hasil (jangan bocorkan jumlah lulus/data).
  if (!settings.isPublished) {
    return {
      found: false,
      pending: true,
      published: false,
      announced: 0,
      message: settings.message,
      scheduleText: settings.scheduleText
    };
  }

  const sheet = getGraduationSheet_(ss);
  const cols = getGraduationColumns_(sheet);
  const announced = countFinalGraduations_(sheet, cols);

  if (sheet.getLastRow() < 2 || cols.nim === -1) {
    return { found: false, pending: true, published: true, announced: 0, scheduleText: settings.scheduleText };
  }

  const dataRange = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn());
  const rows = dataRange.getValues();
  const richRows = safeGetRichTextValues_(dataRange);
  const formulaRows = safeGetFormulas_(dataRange);

  const readCellUrl = (rowIdx, colIdx) => {
    if (colIdx < 0) return '';
    return extractSingleUrlFromCell_(
      rows[rowIdx][colIdx],
      richRows ? richRows[rowIdx][colIdx] : null,
      formulaRows ? formulaRows[rowIdx][colIdx] : '',
      true
    );
  };

  for (let i = 0; i < rows.length; i++) {
    if (normalizeNim(rows[i][cols.nim]) !== nim) continue;

    const status = cols.status >= 0 ? String(rows[i][cols.status] || '').trim() : '';
    if (FINAL_STATUSES.indexOf(status.toUpperCase()) === -1) {
      return { found: false, pending: true, published: true, announced, scheduleText: settings.scheduleText };
    }

    const isPassed = status.toUpperCase() === 'LULUS' || status.toUpperCase() === 'DITERIMA';
    const departemen = cols.departemen >= 0 ? String(rows[i][cols.departemen] || '').trim() : '';
    let ucapanPdfUrl = readCellUrl(i, cols.ucapanPdf);
    let ucapanGdocsUrl = readCellUrl(i, cols.ucapanGdocs);
    let suratPdfUrl = readCellUrl(i, cols.suratPdf);

    // Fallback otomatis ke Google Drive (Kelulusan/Ucapan Pesan & Kelulusan/Surat Resmi Kelulusan)
    // bila link di sheet dikosongkan. Hanya dijalankan untuk peserta LULUS / DITERIMA.
    if (isPassed && (!ucapanPdfUrl || !ucapanGdocsUrl || !suratPdfUrl)) {
      const driveAssets = findGraduationDriveAssets_(nim, departemen);
      if (!ucapanPdfUrl && driveAssets.ucapanPdfUrl) ucapanPdfUrl = driveAssets.ucapanPdfUrl;
      if (!ucapanGdocsUrl && driveAssets.ucapanGdocsUrl) ucapanGdocsUrl = driveAssets.ucapanGdocsUrl;
      if (!suratPdfUrl && driveAssets.suratPdfUrl) suratPdfUrl = driveAssets.suratPdfUrl;
    }

    return {
      found: true,
      published: true,
      announced,
      data: {
        nim,
        nama: cols.nama >= 0 ? String(rows[i][cols.nama] || '').trim() : '',
        status,
        departemen,
        ucapanTeks: cols.ucapanTeks >= 0 ? String(rows[i][cols.ucapanTeks] || '').trim() : '',
        ucapanPdfUrl,
        ucapanGdocsUrl,
        suratPdfUrl,
        photoUrl: findRegisteredPhotoByNim_(ss, nim)
      }
    };
  }

  // NIM belum tercantum di rekap: artinya hasil kelulusannya belum ada.
  return { found: false, pending: true, published: true, announced, scheduleText: settings.scheduleText };
}

function findRegisteredPhotoByNim_(ss, nim) {
  const regSheet = ss.getSheetByName(CONFIG.SHEET_REGISTRATION);
  if (!regSheet || regSheet.getLastRow() < 2) return '';

  const nimCol = findColumn_(regSheet, ['nim']);
  const photoCol = findColumn_(regSheet, ['link_pas_foto_3x4', 'pas foto', 'foto']);
  if (nimCol === -1 || photoCol === -1) return '';

  const dataRange = regSheet.getRange(2, 1, regSheet.getLastRow() - 1, regSheet.getLastColumn());
  const rows = dataRange.getValues();
  const richRows = safeGetRichTextValues_(dataRange);
  const formulaRows = safeGetFormulas_(dataRange);

  for (let i = 0; i < rows.length; i++) {
    if (normalizeNim(rows[i][nimCol]) === nim) {
      const url = extractSingleUrlFromCell_(
        rows[i][photoCol],
        richRows ? richRows[i][photoCol] : null,
        formulaRows ? formulaRows[i][photoCol] : '',
        true
      );
      const match = url.match(/[-\w]{25,}/);
      return match ? `https://drive.google.com/thumbnail?id=${match[0]}&sz=w1200` : url;
    }
  }
  return '';
}

/* ============================ DRIVE KELULUSAN AUTO-LOOKUP ============================ */

const DEPT_DRIVE_ALIASES = {
  SEKBEND: ['SEKBEND', 'SEKBEN', 'SEKRETARISBENDAHARA'],
  PSDM: ['PSDM'],
  SOSIAL: ['SOSIAL'],
  KASTRAD: ['KASTRAD'],
  PENDPRO: ['PENDPRO'],
  KESMA: ['KESMA'],
  MEDIKOM: ['MEDIKOM'],
  INTERNA: ['INTERNA'],
  EXTERNA: ['EXTERNA'],
  LITBANG: ['LITBANG']
};

function findSubfolderByAliases_(parentFolder, aliases) {
  if (!parentFolder) return null;
  const wanted = aliases.map(normalizeHeaderKey_);
  const iter = parentFolder.getFolders();
  while (iter.hasNext()) {
    const f = iter.next();
    if (wanted.indexOf(normalizeHeaderKey_(f.getName())) !== -1) {
      return f;
    }
  }
  return null;
}

function getOrCreateFolderFlexible_(parentFolder, canonicalName, aliases) {
  const found = findSubfolderByAliases_(parentFolder, [canonicalName].concat(aliases || []));
  if (found) return found;
  return parentFolder.createFolder(canonicalName);
}

function ensureGraduationFolders_() {
  const root = DriveApp.getFolderById(CONFIG.ROOT_DRIVE_FOLDER_ID);
  const gradFolder = getOrCreateFolderFlexible_(root, CONFIG.GRADUATION_FOLDER, ['kelulusan', 'pengumuman kelulusan', 'pengumuman']);
  const ucapanFolder = getOrCreateFolderFlexible_(gradFolder, CONFIG.GRADUATION_SUBFOLDERS.ucapan, ['ucapan dan pesan', 'ucapan_pesan', 'ucapanpesan', 'ucapan', 'pesan']);
  const suratFolder = getOrCreateFolderFlexible_(gradFolder, CONFIG.GRADUATION_SUBFOLDERS.surat, ['surat resmi', 'surat penerimaan', 'surat kelulusan', 'surat']);
  return {
    rootName: root.getName(),
    gradFolder,
    ucapanFolder,
    suratFolder
  };
}

function getGraduationSubfolderReadOnly_(kind) {
  try {
    const root = DriveApp.getFolderById(CONFIG.ROOT_DRIVE_FOLDER_ID);
    const gradFolder = findSubfolderByAliases_(root, [CONFIG.GRADUATION_FOLDER, 'kelulusan', 'pengumuman kelulusan', 'pengumuman']);
    if (!gradFolder) return null;
    if (kind === 'ucapan') {
      return findSubfolderByAliases_(gradFolder, [CONFIG.GRADUATION_SUBFOLDERS.ucapan, 'ucapan dan pesan', 'ucapan_pesan', 'ucapanpesan', 'ucapan', 'pesan']);
    }
    if (kind === 'surat') {
      return findSubfolderByAliases_(gradFolder, [CONFIG.GRADUATION_SUBFOLDERS.surat, 'surat resmi', 'surat penerimaan', 'surat kelulusan', 'surat']);
    }
    return null;
  } catch (err) {
    return null;
  }
}

function clearGraduationDriveCache_() {
  try {
    const cache = CacheService.getScriptCache();
    cache.remove(CONFIG.DRIVE_CACHE_KEY_PREFIX + 'ucapan');
    cache.remove(CONFIG.DRIVE_CACHE_KEY_PREFIX + 'surat');
  } catch (err) {
    // Abaikan bila cache tidak tersedia.
  }
}

function getGraduationDriveFiles_(kind, bypassCache) {
  const cacheKey = CONFIG.DRIVE_CACHE_KEY_PREFIX + kind;
  let cache = null;
  try {
    cache = CacheService.getScriptCache();
    if (!bypassCache) {
      const cached = cache.get(cacheKey);
      if (cached) return JSON.parse(cached);
    }
  } catch (err) {
    cache = null;
  }

  const folder = getGraduationSubfolderReadOnly_(kind);
  const items = [];
  if (folder) {
    const files = folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      if (file.isTrashed && file.isTrashed()) continue;
      items.push({
        id: file.getId(),
        name: file.getName(),
        mime: file.getMimeType(),
        url: file.getUrl()
      });
    }
  }

  if (cache) {
    try {
      const json = JSON.stringify(items);
      if (json.length < 95000) {
        cache.put(cacheKey, json, CONFIG.DRIVE_CACHE_TTL_SEC);
      }
    } catch (err) {
      // Abaikan bila melebihi batas ukuran cache.
    }
  }
  return items;
}

function fileNameHasToken_(fileName, token) {
  const cleanToken = String(token || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleanToken) return false;
  const upperName = String(fileName || '').toUpperCase();
  const re = new RegExp(`(^|[^A-Z0-9])${cleanToken}([^A-Z0-9]|$)`);
  return re.test(upperName);
}

function isPdfFileItem_(item) {
  const mime = String(item.mime || '').toLowerCase();
  const name = String(item.name || '').toLowerCase();
  return mime === 'application/pdf' || name.endsWith('.pdf');
}

function isGdocsFileItem_(item) {
  const mime = String(item.mime || '').toLowerCase();
  return mime === 'application/vnd.google-apps.document';
}

function ensureFilePublicView_(fileId) {
  try {
    const file = DriveApp.getFileById(fileId);
    const access = file.getSharingAccess();
    if (access !== DriveApp.Access.ANYONE_WITH_LINK && access !== DriveApp.Access.ANYONE) {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    }
    return file.getUrl();
  } catch (err) {
    return '';
  }
}

function findGraduationDriveAssets_(nim, departemen) {
  const result = {
    ucapanPdfUrl: '',
    ucapanGdocsUrl: '',
    suratPdfUrl: ''
  };

  // 1) Surat Resmi Kelulusan (dicocokkan berdasarkan NIM)
  const suratFiles = getGraduationDriveFiles_('surat', false);
  const suratMatches = suratFiles.filter((f) => fileNameHasToken_(f.name, nim));
  if (suratMatches.length) {
    const preferredSurat = suratMatches.filter(isPdfFileItem_)[0] || suratMatches[0];
    result.suratPdfUrl = ensureFilePublicView_(preferredSurat.id) || preferredSurat.url;
  }

  // 2) Ucapan Pesan (prioritas 1: per NIM, prioritas 2: per departemen)
  const ucapanFiles = getGraduationDriveFiles_('ucapan', false);
  const deptNorm = normalizeDeptToken_(departemen);
  let deptAliases = DEPT_DRIVE_ALIASES[deptNorm] || [];
  if (!deptAliases.length && deptNorm) {
    Object.keys(DEPT_DRIVE_ALIASES).forEach((key) => {
      if (deptAliases.length) return;
      if (DEPT_DRIVE_ALIASES[key].some((alias) => fileNameHasToken_(departemen, alias))) {
        deptAliases = DEPT_DRIVE_ALIASES[key];
      }
    });
    if (!deptAliases.length) deptAliases = [deptNorm];
  }

  const pickUcapan = (matches) => {
    if (!matches.length) return;
    if (!result.ucapanPdfUrl) {
      const pdf = matches.filter(isPdfFileItem_)[0];
      if (pdf) result.ucapanPdfUrl = ensureFilePublicView_(pdf.id) || pdf.url;
    }
    if (!result.ucapanGdocsUrl) {
      const doc = matches.filter(isGdocsFileItem_)[0];
      if (doc) result.ucapanGdocsUrl = ensureFilePublicView_(doc.id) || doc.url;
    }
    // Jika file bukan PDF maupun GDocs (mis. gambar/JPG/PNG ucapan), taruh di tombol PDF/dokumen
    if (!result.ucapanPdfUrl && !result.ucapanGdocsUrl) {
      const fallback = matches[0];
      result.ucapanPdfUrl = ensureFilePublicView_(fallback.id) || fallback.url;
    }
  };

  const ucapanByNim = ucapanFiles.filter((f) => fileNameHasToken_(f.name, nim));
  pickUcapan(ucapanByNim);

  if (!result.ucapanPdfUrl && !result.ucapanGdocsUrl && deptAliases.length) {
    const ucapanByDept = ucapanFiles.filter((f) => deptAliases.some((tok) => fileNameHasToken_(f.name, tok)));
    pickUcapan(ucapanByDept);
  }

  return result;
}

function getGraduationDriveStatus_() {
  let rootFolderFound = false;
  let graduationFolderFound = false;
  let ucapanFolderFound = false;
  let suratFolderFound = false;
  try {
    const root = DriveApp.getFolderById(CONFIG.ROOT_DRIVE_FOLDER_ID);
    rootFolderFound = Boolean(root);
    const gradFolder = findSubfolderByAliases_(root, [CONFIG.GRADUATION_FOLDER, 'kelulusan', 'pengumuman kelulusan', 'pengumuman']);
    graduationFolderFound = Boolean(gradFolder);
    if (gradFolder) {
      ucapanFolderFound = Boolean(findSubfolderByAliases_(gradFolder, [CONFIG.GRADUATION_SUBFOLDERS.ucapan, 'ucapan dan pesan', 'ucapan_pesan', 'ucapanpesan', 'ucapan', 'pesan']));
      suratFolderFound = Boolean(findSubfolderByAliases_(gradFolder, [CONFIG.GRADUATION_SUBFOLDERS.surat, 'surat resmi', 'surat penerimaan', 'surat kelulusan', 'surat']));
    }
  } catch (err) {
    // Biarkan false jika gagal membaca folder.
  }

  return {
    rootFolderFound,
    graduationFolderFound,
    ucapanFolderFound,
    suratFolderFound,
    ucapanCount: ucapanFolderFound ? getGraduationDriveFiles_('ucapan', true).length : 0,
    suratCount: suratFolderFound ? getGraduationDriveFiles_('surat', true).length : 0
  };
}

/* ============================ URL HELPERS ============================ */

function safeGetRichTextValues_(range) {
  try {
    return range.getRichTextValues();
  } catch (err) {
    return null;
  }
}

function safeGetFormulas_(range) {
  try {
    return range.getFormulas();
  } catch (err) {
    return null;
  }
}

function normalizeExternalUrl_(raw, allowBareDriveId) {
  let clean = String(raw || '').trim();
  if (!clean) return '';

  // Hapus pembungkus tanda kutip/kurung sudut yang tidak sengaja ikut ter-paste.
  clean = clean.replace(/^[<>"']+|[<>"']+$/g, '').trim();
  if (!clean) return '';
  if (/^javascript:/i.test(clean)) return '';

  if (/^https?:\/\//i.test(clean)) {
    return clean;
  }

  // URL web tanpa skema https:// (contoh: drive.google.com/..., meet.google.com/..., us02web.zoom.us/...)
  if (/^(www\.|drive\.google\.com|docs\.google\.com|meet\.google\.com|g\.co\/meet|([a-z0-9-]+\.)*zoom\.us|([a-z0-9-]+\.)*zoomgov\.com|bit\.ly|s\.id|tinyurl\.com|linktr\.ee)/i.test(clean)) {
    return `https://${clean}`;
  }

  // Jika hanya berupa Google Drive File ID mentah (tanpa spasi, minimal 25 karakter)
  if (allowBareDriveId && /^[A-Za-z0-9_-]{25,80}$/.test(clean) && /[0-9_-]/.test(clean)) {
    return `https://drive.google.com/file/d/${clean}/view`;
  }

  return '';
}

function extractUrlsFromText_(rawText, allowBareDriveId) {
  const text = String(rawText || '').trim();
  if (!text) return [];

  const found = [];
  const pushUnique = (u) => {
    if (u && found.indexOf(u) === -1) found.push(u);
  };

  // Cari semua URL lengkap http/https
  const httpMatches = text.match(/https?:\/\/[^\s<>"']+/gi) || [];
  httpMatches.forEach((m) => pushUnique(normalizeExternalUrl_(m.replace(/[),.;]+$/, ''), false)));

  // Cari URL populer tanpa skema https://
  const bareMatches = text.match(/(?:www\.|drive\.google\.com|docs\.google\.com|meet\.google\.com|g\.co\/meet|(?:[a-z0-9-]+\.)*zoom\.us|(?:[a-z0-9-]+\.)*zoomgov\.com|bit\.ly|s\.id|tinyurl\.com)\/[^\s<>"']+/gi) || [];
  bareMatches.forEach((m) => pushUnique(normalizeExternalUrl_(m.replace(/[),.;]+$/, ''), false)));

  if (!found.length) {
    pushUnique(normalizeExternalUrl_(text, allowBareDriveId));
  }
  return found;
}

function extractAllUrlsFromCell_(rawVal, richTextVal, formulaVal, allowBareDriveId) {
  const urls = [];
  const pushUnique = (u) => {
    if (u && urls.indexOf(u) === -1) urls.push(u);
  };

  // 1) Link dari rich text hyperlink Google Sheets (seluruh sel maupun sebagian teks).
  if (richTextVal) {
    try {
      const wholeLink = richTextVal.getLinkUrl();
      if (wholeLink) pushUnique(normalizeExternalUrl_(wholeLink, allowBareDriveId));
      const runs = richTextVal.getRuns ? richTextVal.getRuns() : [];
      runs.forEach((run) => {
        const runLink = run.getLinkUrl ? run.getLinkUrl() : '';
        if (runLink) pushUnique(normalizeExternalUrl_(runLink, allowBareDriveId));
      });
    } catch (err) {
      // Abaikan jika sel bukan rich text.
    }
  }

  // 2) Link dari rumus =HYPERLINK("url", "label")
  if (formulaVal && /hyperlink/i.test(formulaVal)) {
    const match = String(formulaVal).match(/hyperlink\(\s*["']([^"']+)["']/i);
    if (match && match[1]) {
      pushUnique(normalizeExternalUrl_(match[1], allowBareDriveId));
    }
  }

  // 3) Link mentah di dalam teks sel
  extractUrlsFromText_(rawVal, allowBareDriveId).forEach(pushUnique);

  return urls;
}

function extractSingleUrlFromCell_(rawVal, richTextVal, formulaVal, allowBareDriveId) {
  const all = extractAllUrlsFromCell_(rawVal, richTextVal, formulaVal, allowBareDriveId);
  return all.length ? all[0] : '';
}

/* ============================ SHEET HELPERS ============================ */

function getRegistrationSheet_(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_REGISTRATION);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_REGISTRATION);
  }
  ensureHeaders_(sheet, REG_HEADERS);
  return sheet;
}

function getGraduationSheet_(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_GRADUATION);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_GRADUATION);
  }
  ensureHeaders_(sheet, GRAD_HEADERS);
  return sheet;
}

/**
 * Cari indeks kolom berdasarkan daftar nama alternatif.
 * Pencocokan mengabaikan huruf besar/kecil, spasi, dan tanda baca,
 * jadi "Link Zoom", "link__zoom", dan "LINK-ZOOM" dianggap sama.
 */
function findColumn_(sheet, aliases) {
  const lastCol = sheet.getLastColumn();
  if (!lastCol) return -1;

  const header = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const wanted = aliases.map(normalizeHeaderKey_);
  for (let i = 0; i < header.length; i++) {
    if (wanted.indexOf(normalizeHeaderKey_(header[i])) !== -1) return i;
  }
  return -1;
}

function normalizeHeaderKey_(val) {
  return String(val || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function ensureHeaders_(sheet, requiredHeaders) {
  const lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
    return;
  }

  const current = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
    .map((h) => String(h).trim().toLowerCase());
  const additions = requiredHeaders.filter((h) => current.indexOf(h.toLowerCase()) === -1);
  if (additions.length) {
    sheet.getRange(1, lastCol + 1, 1, additions.length).setValues([additions]);
  }
}

function headersList_(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  return sheet.getRange(1, 1, 1, lastCol).getValues()[0]
    .map((h) => String(h).trim().toLowerCase());
}

function getHeaderMap_(sheet) {
  const map = {};
  headersList_(sheet).forEach((h, i) => {
    if (h) map[h] = i;
  });
  return map;
}

function rowToObject_(sheet, row, headerMap) {
  const map = headerMap || getHeaderMap_(sheet);
  const obj = {};
  Object.keys(map).forEach((key) => {
    obj[key] = row[map[key]];
  });
  obj.nim = obj.nim !== undefined ? obj.nim : '';
  return obj;
}

/* ============================ UTIL ============================ */

function normalizeNim(val) {
  return String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
