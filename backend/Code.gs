/**
 * BACKEND OPEN RECRUITMENT HMJ KBMK UNSOED
 * Apps Script — kompatibel dengan frontend assets/js/app.js
 *
 * Sheet yang dipakai:
 * - Pendaftaran : data pendaftar (kolom lama dipertahankan, kolom baru ditambahkan otomatis)
 * - Slot        : Slot ID | Label | Kuota | Link Google Meet | Link Zoom
 * - Kelulusan   : NIM | Nama | Status | Departemen | Ucapan Teks |
 *                 Link Ucapan PDF | Link Ucapan GDocs | Link Surat Penerimaan PDF
 *
 * Sheet lama "Jadwal_Wawancara" dan "Booking_Wawancara" tidak diubah/dihapus.
 */

const CONFIG = {
  ROOT_DRIVE_FOLDER_ID: '170JoAfudlwSrvQpADCdefJFlpZFvti2o',
  SUBFOLDERS: {
    ml: 'Motivation Letter',
    cv: 'CV',
    photo: 'Pas Foto 3x4'
  },
  SHEET_REGISTRATION: 'Pendaftaran',
  SHEET_SLOTS: 'Slot',
  SHEET_GRADUATION: 'Kelulusan'
};

const REG_HEADERS = [
  'timestamp', 'nim', 'nama_lengkap', 'departemen_pilihan_1', 'departemen_pilihan_2',
  'slot_id', 'jadwal_wawancara', 'link_motivation_letter', 'link_cv', 'link_pas_foto_3x4',
  'status_berkas', 'status_kelulusan'
];

const SLOT_HEADERS = ['Slot ID', 'Label', 'Kuota', 'Link Google Meet', 'Link Zoom', 'Departemen'];

const GRAD_HEADERS = [
  'NIM', 'Nama', 'Status', 'Departemen', 'Ucapan Teks',
  'Link Ucapan PDF', 'Link Ucapan GDocs', 'Link Surat Penerimaan PDF'
];

const DEFAULT_SLOTS = [
  ['SLOT-01', 'Sesi 1 • 08.00 – 08.20 WIB', 3, '', '', ''],
  ['SLOT-02', 'Sesi 2 • 08.20 – 08.40 WIB', 3, '', '', ''],
  ['SLOT-03', 'Sesi 3 • 08.40 – 09.00 WIB', 2, '', '', ''],
  ['SLOT-04', 'Sesi 4 • 09.00 – 09.20 WIB', 3, '', '', '']
];

const FINAL_STATUSES = ['LULUS', 'DITERIMA', 'TIDAK LULUS', 'TIDAK DITERIMA', 'DITOLAK', 'GAGAL'];
const MAX_FILE_BYTES = 8 * 1024 * 1024;

/* ============================ ENTRY POINTS ============================ */

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || '';
  try {
    if (action === 'getSlots') {
      return jsonResponse({ ok: true, slots: getSlotsList() });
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
  getSlotSheet_(ss);
  getGraduationSheet_(ss);
  return 'Setup selesai: sheet Pendaftaran, Slot, dan Kelulusan siap.';
}

/* ============================ REGISTRATION ============================ */

function saveRegistration(body) {
  const nim = normalizeNim(body.nim);
  const nama = String(body.nama || '').trim();
  const depts = Array.isArray(body.departments) ? body.departments.map(String) : [];
  const slotId = String(body.slotId || '').trim().toUpperCase();
  const slotLabel = String(body.slotLabel || '').trim();

  if (!nim) throw new Error('NIM wajib diisi');
  if (!nama) throw new Error('Nama wajib diisi');
  if (!depts.length) throw new Error('Pilih minimal satu departemen');
  if (!slotId) throw new Error('Pilih jadwal wawancara');

  const slot = getSlotsList().filter((s) => s.id.toUpperCase() === slotId)[0];
  if (!slot) throw new Error('Slot wawancara tidak ditemukan');
  // Slot harus berlaku untuk salah satu departemen yang dipilih peserta.
  if (!slotMatchesDepartments_(slot, depts)) {
    throw new Error('Jadwal wawancara tidak tersedia untuk departemen yang dipilih');
  }
  if (slot.quotaLeft <= 0 && !isSlotUsedByNim_(nim, slotId)) {
    throw new Error('Kuota slot wawancara sudah penuh');
  }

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
          existing = rowToObject_(sheet, rows[i]);
          break;
        }
      }
    }

    const record = Object.assign({}, existing, {
      timestamp: new Date(),
      nim,
      nama_lengkap: nama,
      departemen_pilihan_1: depts[0] || '',
      departemen_pilihan_2: depts[1] || '',
      slot_id: slotId,
      jadwal_wawancara: slotLabel || slot.label,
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

    return {
      nim,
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

function isSlotUsedByNim_(nim, slotId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.SHEET_REGISTRATION);
  if (!sheet || sheet.getLastRow() < 2) return false;
  const headers = getHeaderMap_(sheet);
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  for (let i = 0; i < rows.length; i++) {
    const row = rowToObject_(sheet, rows[i], headers);
    if (normalizeNim(row.nim) === nim && String(row.slot_id || '').toUpperCase() === slotId.toUpperCase()) {
      return true;
    }
  }
  return false;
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

/* ============================ SLOTS ============================ */

function getSlotsList() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getSlotSheet_(ss);
  const headers = getHeaderMap_(sheet);
  const rows = sheet.getLastRow() > 1
    ? sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues()
    : [];

  const usedBySlot = countRegistrationsBySlot_(ss);
  const slots = [];

  rows.forEach((row) => {
    const id = String(row[headers['slot id']] || '').trim();
    if (!id) return;

    const quota = Number(row[headers['kuota']] || 0);
    const used = usedBySlot[id.toUpperCase()] || 0;
    const quotaLeft = Math.max(0, quota - used);

    slots.push({
      id,
      label: String(row[headers['label']] || '').trim(),
      quotaLeft,
      gmeetUrl: String(row[headers['link google meet']] || '').trim(),
      zoomUrl: String(row[headers['link zoom']] || '').trim(),
      departments: parseSlotDepartments_(
        headers['departemen'] !== undefined ? row[headers['departemen']] : ''
      )
    });
  });

  return slots;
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
  // Slot tanpa kolom Departemen = berlaku umum untuk semua departemen.
  if (!tokens.length) return true;
  const selected = (Array.isArray(deptIds) ? deptIds : []).map(normalizeDeptToken_).filter(Boolean);
  if (!selected.length) return false;
  return tokens.some((t) => selected.indexOf(t) !== -1);
}

function countRegistrationsBySlot_(ss) {
  const sheet = ss.getSheetByName(CONFIG.SHEET_REGISTRATION);
  const counts = {};
  if (!sheet || sheet.getLastRow() < 2) return counts;

  const headers = getHeaderMap_(sheet);
  const slotCol = headers['slot_id'];
  if (slotCol === undefined) return counts;

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  rows.forEach((row) => {
    const id = String(row[slotCol] || '').trim().toUpperCase();
    if (id) counts[id] = (counts[id] || 0) + 1;
  });
  return counts;
}

/* ============================ GRADUATION ============================ */

function countFinalGraduations_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return 0;
  const headers = getHeaderMap_(sheet);
  const statusCol = headers['status'];
  if (statusCol === undefined) return 0;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  let total = 0;
  for (let i = 0; i < rows.length; i++) {
    const status = String(rows[i][statusCol] || '').trim().toUpperCase();
    if (status && FINAL_STATUSES.indexOf(status) !== -1) total++;
  }
  return total;
}

function findGraduationByNim(nim) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getGraduationSheet_(ss);
  const announced = countFinalGraduations_(sheet);

  if (sheet.getLastRow() < 2) return { found: false, pending: true, announced: 0 };

  const headers = getHeaderMap_(sheet);
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();

  for (let i = 0; i < rows.length; i++) {
    const row = rowToObject_(sheet, rows[i], headers);
    if (normalizeNim(row.nim) !== nim) continue;

    const status = String(row.status || '').trim();
    // Jangan tampilkan hasil sebelum panitia menetapkan status final
    if (FINAL_STATUSES.indexOf(status.toUpperCase()) === -1) {
      return { found: false, pending: true, announced };
    }

    return {
      found: true,
      announced,
      data: {
        nim,
        nama: String(row.nama || '').trim(),
        status,
        departemen: String(row.departemen || '').trim(),
        ucapanTeks: String(row['ucapan teks'] || '').trim(),
        ucapanPdfUrl: String(row['link ucapan pdf'] || '').trim(),
        ucapanGdocsUrl: String(row['link ucapan gdocs'] || '').trim(),
        suratPdfUrl: String(row['link surat penerimaan pdf'] || '').trim(),
        photoUrl: findRegisteredPhotoByNim_(ss, nim)
      }
    };
  }

  // NIM belum tercantum di rekap: artinya hasil kelulusannya belum ada.
  return { found: false, pending: true, announced };
}

function findRegisteredPhotoByNim_(ss, nim) {
  const regSheet = ss.getSheetByName(CONFIG.SHEET_REGISTRATION);
  if (!regSheet || regSheet.getLastRow() < 2) return '';

  const headers = getHeaderMap_(regSheet);
  const nimCol = headers['nim'];
  const photoCol = headers['link_pas_foto_3x4'];
  if (nimCol === undefined || photoCol === undefined) return '';

  const rows = regSheet.getRange(2, 1, regSheet.getLastRow() - 1, regSheet.getLastColumn()).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (normalizeNim(rows[i][nimCol]) === nim) {
      const url = String(rows[i][photoCol] || '').trim();
      const match = url.match(/[-\w]{25,}/);
      return match ? `https://drive.google.com/thumbnail?id=${match[0]}&sz=w1200` : url;
    }
  }
  return '';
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

function getSlotSheet_(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_SLOTS);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_SLOTS);
  }
  ensureHeaders_(sheet, SLOT_HEADERS);
  if (sheet.getLastRow() < 2) {
    sheet.getRange(2, 1, DEFAULT_SLOTS.length, SLOT_HEADERS.length).setValues(DEFAULT_SLOTS);
  }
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
