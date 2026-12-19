# Setup Integrasi Backend (Google Sheets + Drive)

Backend: `backend/Code.gs`  
Spreadsheet: `1naXJs7KKJfKxJWYBGLI6sWgCJuVGsf0SRmRRrmspD2A`  
Folder Drive: `1msN5nJ3frASkfW2WcIqo181wpSRFh1CJ`

## 1. Pasang kode di Apps Script

1. Buka Spreadsheet → menu **Extensions → Apps Script**.
2. Hapus seluruh isi file `Code.gs` lama.
3. Copy seluruh isi `backend/Code.gs` dari repo ini, tempel, lalu **Save** (Ctrl+S).
4. Pilih fungsi **`setupSheets`** di dropdown atas → klik **Run**.
5. Setujui izin Google (Drive + Spreadsheet) saat diminta.

`setupSheets` akan:
- Menambahkan kolom `slot_id`, `jadwal_wawancara`, `slot_id_1`, `jadwal_wawancara_1`, `slot_id_2`, dan `jadwal_wawancara_2` di sheet **Pendaftaran** (kolom lama tetap utuh).
- Membuat sheet **Kelulusan** beserta header.
- Membuat sheet **Pengaturan** dengan dropdown `tampilkan_pengumuman` (`YA` / `TIDAK`, default **`TIDAK`**) agar panitia bisa mengontrol kapan hasil kelulusan mulai tampil.
- Menambahkan menu **Panel Panitia** di toolbar Google Sheets (refresh tab Spreadsheet setelah menyimpan script).
- Tidak mengubah/menghapus sheet lama `Jadwal_Wawancara` dan `Booking_Wawancara`.
- Tidak lagi membuat sheet **Slot** — jadwal wawancara sepenuhnya dibaca dari sheet **Jadwal_Wawancara**.

## 2. Deploy ulang Web App

1. Di Apps Script klik **Deploy → Manage deployments**.
2. Klik ikon pensil pada deployment yang URL-nya sudah dipakai website.
3. Bagian **Version** pilih **New version** → **Deploy**.
4. Pastikan:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone` (bukan “Anyone with Google account”)
5. URL `/exec` tetap sama, jadi `assets/js/config.js` tidak perlu diubah.

Jika membuat deployment baru, copy URL `/exec` yang baru lalu ganti `APPS_SCRIPT_URL` di `assets/js/config.js`.

## 3. Isi sheet Jadwal_Wawancara

Satu-satunya sumber jadwal wawancara adalah sheet **Jadwal_Wawancara**. Kolom yang dibaca (urutan bebas, nama header tidak peka huruf besar/spasi):

| departemen | tanggal | waktu | kuota | link__zoom | terisi |
|---|---|---|---|---|---|
| kastrad | 2026-12-12 | 12.00-12.40 | 10 | https://meet.google.com/... | 5 |
| sosial | 2026-12-13 | 13.00-13.20 | 6 | | 5 |
| interna | | 13.20-13.40 | 8 | | |

- **departemen** wajib diisi. Boleh kode (`SEKBEND`, `PSDM`, `SOSIAL`, `KASTRAD`, `PENDPRO`, `KESMA`, `MEDIKOM`, `INTERNA`, `EXTERNA`, `LITBANG`) atau nama (`Sekbend`, `Sosial`, dst — tidak peka huruf besar/kecil). Pisahkan dengan koma bila satu jadwal berlaku untuk beberapa departemen.
- Baris tanpa departemen **dilewati**, jadi tidak ada lagi jadwal “berlaku untuk semua departemen”. Website hanya menampilkan jadwal yang departemennya termasuk 2 pilihan peserta.
- **tanggal** opsional (boleh kosong). Format `YYYY-MM-DD` atau tanggal Google Sheets.
- **waktu** wajib, contoh `12.00-12.40`. Ditampilkan sebagai `Sab, 12 Des 2026 • 12.00-12.40 WIB`.
- **kuota** opsional (default 0 → dianggap penuh).
- **link__zoom** / **link_meet** opsional (boleh 1 kolom gabungan maupun 2 kolom terpisah). Script juga membaca hyperlink (`Ctrl+K` / `=HYPERLINK`) dan link tanpa `https://`. Link `meet.google.com` tampil sebagai tombol Google Meet, link `zoom.us` tampil sebagai tombol Zoom.
- Peserta wajib memilih **2 jadwal wawancara** berdasarkan 2 departemen pilihannya (masing-masing 1 untuk Pilihan 1 dan 1 untuk Pilihan 2).
- **terisi** = jumlah kursi terpakai. `Sisa kuota = kuota − terisi` (atau jumlah pendaftar website bila lebih besar). Saat peserta menyimpan pendaftaran, kolom `terisi` otomatis bertambah 1 (dihitung unik per peserta agar tidak dobel bila kedua departemen memakai 1 baris jadwal yang sama); bila sel `terisi` berisi formula, nilai dibiarkan dihitung formula tersebut.
- Jangan mengubah nama header. Sheet **Slot** lama tidak dipakai lagi dan aman dihapus (selama tidak ada rumus di sheet lain yang merujuk ke `Slot!`). Bisa juga jalankan fungsi `hapusSheetSlotLama` dari editor Apps Script.
- Backend menolak pendaftaran bila salah satu jadwal yang dipilih tidak cocok dengan departemen peserta.

## 4. Isi sheet Kelulusan & Kontrol Pengumuman (Pengaturan)

Sheet **Kelulusan** — kolom:

`NIM | Nama | Status | Departemen | Ucapan Teks | Link Ucapan PDF | Link Ucapan GDocs | Link Surat Penerimaan PDF`

- **Status** sudah dilengkapi **dropdown pilihan** otomatis (`LULUS`, `TIDAK LULUS`, `Dalam Proses`) beserta pewarnaan otomatis (hijau/merah/kuning) di sheet `Kelulusan` kolom `Status` dan sheet `Pendaftaran` kolom `status_kelulusan`. Jalankan `setupSheets` atau klik **Panel Panitia → Pasang Dropdown LULUS / TIDAK LULUS** bila ingin memasang ulang. (Status lain seperti `DITERIMA`, `TIDAK DITERIMA`, `DITOLAK`, atau `GAGAL` tetap didukung.)
- **Kontrol rilis panitia (sheet `Pengaturan` atau menu `Panel Panitia`):**
  - `tampilkan_pengumuman` = **`TIDAK`** (default): semua peserta akan melihat **"Belum Ada Hasil Kelulusan"** meskipun data di sheet **Kelulusan** sudah terisi.
  - Ubah menjadi **`YA`** (atau klik **Panel Panitia → Buka Pengumuman Kelulusan (YA)**) saat panitia siap merilis hasil.
  - Opsional: isi `pesan_belum_diumumkan` (teks khusus ke peserta) dan `jadwal_pengumuman` (mis. `25 Des 2026 pukul 19.00 WIB`).
- **Mode otomatis dari Google Drive (tanpa perlu paste link ke sheet):**
  - `setupSheets()` otomatis membuat folder di dalam Drive utama (`1msN5nJ3frASkfW2WcIqo181wpSRFh1CJ`):
    - `Kelulusan/Ucapan Pesan`
    - `Kelulusan/Surat Resmi Kelulusan`
  - **Surat Resmi Kelulusan**: cukup upload file PDF dengan nama mengandung **NIM** (contoh: `G1A025110_Surat_Penerimaan.pdf`).
  - **Ucapan Pesan**: mendukung file **per NIM** (contoh: `G1A025110_Ucapan.pdf`, prioritas 1) atau **per departemen** (contoh: `PSDM_Ucapan.pdf`, Google Docs `Kastrad`, prioritas 2 — cukup 1 file untuk semua anggota departemen itu).
  - Saat peserta `LULUS` mengecek hasil, script otomatis mengatur izin file menjadi **Anyone with the link → Viewer**.
  - Jika Anda baru upload file dan ingin langsung terlihat tanpa menunggu cache 5 menit, klik **Panel Panitia → Refresh Daftar File Drive Kelulusan**.
  - Bila kolom link di sheet `Kelulusan` tetap diisi manual, link manual tetap diprioritaskan.
- **Tips jika tetap paste Link PDF manual:**
  - Pastikan file di Drive **tidak dihapus/di-trash** dan akses berbagi diset ke **Anyone with the link → Viewer**.
  - Paste URL lengkap `https://drive.google.com/file/d/.../view` (script kini juga mendukung hyperlink sel, rumus `=HYPERLINK`, link tanpa `https://`, serta Google Drive File ID).
  - Nama header fleksibel (mengabaikan huruf besar/kecil, spasi, dan garis bawah `_`).
- Selama status masih kosong/`Dalam Proses`, website menampilkan kartu **“Belum Ada Hasil Kelulusan”** (bukan kartu tidak lulus).
- NIM yang belum tercantum di sheet **Kelulusan** juga ditampilkan sebagai **“Belum Ada Hasil Kelulusan”**, lengkap dengan info jumlah peserta yang hasilnya sudah terbit (`announced`) setelah pengumuman dibuka.
- Foto peserta diambil otomatis dari sheet **Pendaftaran** (kolom `link_pas_foto_3x4`).
- Nama departemen harus sama dengan nama di `config.js` (contoh: `Sekbend`, `PSDM`, `Sosial`) agar ucapan Kadep bawaan ikut tampil.

## 5. Keamanan data (penting)

Spreadsheet saat ini bisa dibuka **siapa saja yang punya link**, padahal berisi nama, NIM, foto, dan berkas pendaftar.

1. Klik **Share** di Spreadsheet → ubah akses menjadi **Restricted**.
2. Web App tetap bisa membacanya karena berjalan sebagai pemilik script.
3. Folder Drive boleh tetap privat; script otomatis memberi akses **view** per file yang diunggah.

## 6. Verifikasi

Buka di browser:

```
https://script.google.com/macros/s/AKfycbzVcGrnKK1E793ZGO-QxPLhXNdvVxToLy24BADndX5PDxxy0om88QnmMaBhkgDLL_w1/exec?action=getSlots
```

Harus mengembalikan JSON `{"ok":true,"slots":[...]}` berisi jadwal dari sheet `Jadwal_Wawancara` (bukan `slots:[]`), masing-masing dengan `departments` terisi, contoh:

```json
{"id":"JW-KASTRAD-20261212-12001240","label":"Sab, 12 Des 2026 • 12.00-12.40 WIB","quotaLeft":5,"gmeetUrl":"https://meet.google.com/...","zoomUrl":"","departments":["kastrad"]}
```

Cek kelulusan (ganti NIM dengan yang ada di sheet Kelulusan):

```
.../exec?action=checkGraduation&nim=G1A025110
```

## Catatan

- **Unggah 3 berkas wajib** (Motivation Letter PDF, CV PDF, Pas Foto 3x4 JPG/PNG/WEBP) sebelum tombol **Simpan Pendaftaran & Jadwal** aktif. Backend juga menolak `submitRegistration` bila salah satu berkas kosong (`base64` maupun `url`).
- Upload file dibatasi 8 MB per berkas.
- Script menghapus file lama dengan nama sama sebelum mengunggah versi baru.
- Pendaftar dengan NIM yang sama akan memperbarui baris lama, bukan menambah baris baru.
