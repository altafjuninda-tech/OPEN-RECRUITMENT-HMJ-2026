/**
 * BACKEND OPEN RECRUITMENT HMJ KBMK UNSOED
 * Apps Script — kompatibel dengan frontend assets/js/app.js
 *
 * Sheet yang dipakai:
 * - Pendaftaran       : data pendaftar (kolom lama dipertahankan, kolom baru ditambahkan otomatis)
 * - Jadwal_Wawancara  : departemen | tanggal | waktu | kuota | link__zoom | terisi
 * - Kelulusan         : NIM | Nama | Status | Departemen | Ucapan Teks |
 *                       Link Ucapan PDF | Link Ucapan GDocs | Link Surat Penerimaan PDF
 *
 * Sheet "Slot" tidak dipakai lagi. Sheet lama "Booking_Wawancara" tidak diubah/dihapus.
 */

const CONFIG = {
  ROOT_DRIVE_FOLDER_ID: '170JoAfudlwSrvQpADCdefJFlpZFvti2o',
  SUBFOLDERS: {
    ml: 'Motivation Letter',
    cv: 'CV',
    photo: 'Pas Foto 3x4'
  },
  SHEET_REGISTRATION: 'Pendaftaran',
  SHEET_INTERVIEW: 'Jadwal_Wawancara',
  SHEET_GRADUATION: 'Kelulusan'
};

const REG_HEADERS = [
  'timestamp', 'nim', 'nama_lengkap', 'departemen_pilihan_1', 'departemen_pilihan_2',
  'slot_id', 'jadwal_wawancara', 'link_motivation_letter', 'link_cv', 'link_pas_foto_3x4',
  'status_berkas', 'status_kelulusan'
];

const GRAD_HEADERS = [
  'NIM', 'Nama', 'Status', 'Departemen', 'Ucapan Teks',
  'Link Ucapan PDF', 'Link Ucapan GDocs', 'Link Surat Penerimaan PDF'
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
  getGraduationSheet_(ss);
  return 'Setup selesai: sheet Pendaftaran dan Kelulusan siap. Jadwal wawancara dibaca dari sheet Jadwal_Wawancara.';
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

    // Catat pemakaian jadwal di kolom "terisi" (dilewati bila sel berisi formula).
    const previousSlotId = String(existing.slot_id || '').trim().toUpperCase();
    if (previousSlotId !== slotId) {
      if (previousSlotId) adjustInterviewFilled_(ss, previousSlotId, -1);
      adjustInterviewFilled_(ss, slotId, 1);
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

/* ============================ JADWAL WAWANCARA ============================ */
/**
 * Sumber tunggal jadwal wawancara: sheet "Jadwal_Wawancara".
 * Kolom yang dibaca (urutan bebas, nama header tidak peka huruf besar/spasi):
 *   departemen | tanggal | waktu | kuota | link__zoom | terisi
 *
 * Setiap baris WAJIB punya departemen. Baris tanpa departemen dilewati,
 * sehingga tidak ada lagi jadwal "berlaku untuk semua departemen".
 */

function getInterviewColumns_(sheet) {
  return {
    dept: findColumn_(sheet, ['departemen', 'department', 'dept']),
    date: findColumn_(sheet, ['tanggal', 'date', 'hari']),
    time: findColumn_(sheet, ['waktu', 'jam', 'time']),
    quota: findColumn_(sheet, ['kuota', 'quota']),
    link: findColumn_(sheet, ['link__zoom', 'link zoom', 'link meet', 'link google meet', 'link', 'tautan']),
    filled: findColumn_(sheet, ['terisi', 'sudah terisi', 'booked', 'used'])
  };
}

function readInterviewSlots_(ss) {
  const sheet = ss.getSheetByName(CONFIG.SHEET_INTERVIEW);
  if (!sheet || sheet.getLastRow() < 2) return { sheet, cols: null, slots: [] };

  const cols = getInterviewColumns_(sheet);
  if (cols.dept === -1 || cols.time === -1) return { sheet, cols, slots: [] };

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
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
    const link = String((cols.link >= 0 ? row[cols.link] : '') || '').trim();

    if (byId[id]) {
      // Baris ganda dengan departemen/tanggal/waktu sama digabung kuotanya.
      byId[id].quota += quota;
      byId[id].filled += filledSheet;
      return;
    }

    byId[id] = {
      id,
      label: [dateInfo.text, /wib/i.test(timeText) ? timeText : `${timeText} WIB`]
        .filter(Boolean)
        .join(' • '),
      quota,
      filled: filledSheet,
      link,
      departments: deptTokens,
      rowIndex: i + 2
    };
    order.push(id);
  });

  const slots = order.map((id) => {
    const s = byId[id];
    // "terisi" dari sheet dianggap data panitia; pendaftar dari website dihitung
    // dari sheet Pendaftaran. Ambil yang terbesar agar tidak overbook.
    const used = Math.max(s.filled, regCounts[id.toUpperCase()] || 0);
    return Object.assign({}, s, { quotaLeft: Math.max(0, s.quota - used) });
  });

  return { sheet, cols, slots };
}

function getSlotsList() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const { slots } = readInterviewSlots_(ss);

  return slots.map((s) => {
    const isZoom = /zoom\./i.test(s.link);
    return {
      id: s.id,
      label: s.label,
      quotaLeft: s.quotaLeft,
      gmeetUrl: isZoom ? '' : s.link,
      zoomUrl: isZoom ? s.link : '',
      departments: s.departments
    };
  });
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

  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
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
