# Setup Integrasi Backend (Google Sheets + Drive)

Backend: `backend/Code.gs`  
Spreadsheet: `1naXJs7KKJfKxJWYBGLI6sWgCJuVGsf0SRmRRrmspD2A`  
Folder Drive: `170JoAfudlwSrvQpADCdefJFlpZFvti2o`

## 1. Pasang kode di Apps Script

1. Buka Spreadsheet → menu **Extensions → Apps Script**.
2. Hapus seluruh isi file `Code.gs` lama.
3. Copy seluruh isi `backend/Code.gs` dari repo ini, tempel, lalu **Save** (Ctrl+S).
4. Pilih fungsi **`setupSheets`** di dropdown atas → klik **Run**.
5. Setujui izin Google (Drive + Spreadsheet) saat diminta.

`setupSheets` akan:
- Menambahkan kolom `slot_id` dan `jadwal_wawancara` di sheet **Pendaftaran** (kolom lama tetap utuh).
- Membuat sheet **Slot** berisi 4 slot default (SLOT-01 … SLOT-04).
- Membuat sheet **Kelulusan** beserta header.
- Tidak mengubah/menghapus sheet lama `Jadwal_Wawancara` dan `Booking_Wawancara`.

## 2. Deploy ulang Web App

1. Di Apps Script klik **Deploy → Manage deployments**.
2. Klik ikon pensil pada deployment yang URL-nya sudah dipakai website.
3. Bagian **Version** pilih **New version** → **Deploy**.
4. Pastikan:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone` (bukan “Anyone with Google account”)
5. URL `/exec` tetap sama, jadi `assets/js/config.js` tidak perlu diubah.

Jika membuat deployment baru, copy URL `/exec` yang baru lalu ganti `APPS_SCRIPT_URL` di `assets/js/config.js`.

## 3. Isi sheet Slot

Sheet **Slot** — kolom:

| Slot ID | Label | Kuota | Link Google Meet | Link Zoom | Departemen |
|---|---|---|---|---|---|
| SLOT-01 | Sesi 1 • 08.00 – 08.20 WIB | 3 | https://meet.google.com/... | | PSDM |
| SLOT-02 | Sesi 2 • 08.20 – 08.40 WIB | 3 | | | PSDM, Sekbend |
| SLOT-03 | Sesi 3 • 08.40 – 09.00 WIB | 2 | | | |
| SLOT-04 | Sesi 4 • 09.00 – 09.20 WIB | 3 | | | Sosial |

- `Sisa kuota` dihitung otomatis: **Kuota − jumlah pendaftar yang memilih slot itu**.
- Jangan mengubah nama header.
- Slot dengan kuota 0 otomatis dinonaktifkan di website.
- **Departemen** (opsional, dipisah koma bila lebih dari satu): website hanya menampilkan slot yang departemennya termasuk 2 pilihan peserta. Boleh diisi kode (`SEKBEND`, `PSDM`, `SOSIAL`, `KASTRAD`, `PENDPRO`, `KESMA`, `MEDIKOM`, `INTERNA`, `EXTERNA`, `LITBANG`) atau nama departemen (`Sekbend`, `Sosial`, dst — tidak peka huruf besar/kecil).
- Kosongkan kolom **Departemen** jika slot itu berlaku umum untuk semua departemen.
- Backend menolak pendaftaran bila slot yang dipilih tidak cocok dengan departemen peserta.

## 4. Isi sheet Kelulusan

Sheet **Kelulusan** — kolom:

`NIM | Nama | Status | Departemen | Ucapan Teks | Link Ucapan PDF | Link Ucapan GDocs | Link Surat Penerimaan PDF`

- **Status** harus final: `LULUS`, `DITERIMA`, `TIDAK LULUS`, `TIDAK DITERIMA`, `DITOLAK`, atau `GAGAL`.
- Selama status masih kosong/`Dalam Proses`, website menampilkan kartu **“Belum Ada Hasil Kelulusan”** (bukan kartu tidak lulus).
- NIM yang belum tercantum di sheet **Kelulusan** juga ditampilkan sebagai **“Belum Ada Hasil Kelulusan”**, lengkap dengan info jumlah peserta yang hasilnya sudah terbit (`announced`).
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
https://script.google.com/macros/s/AKfycby61a9l8O6AvFOkX7AmNvI9riM1mtvUBH0Vk8PhNMpsOA3_JffGyTQ-ITD4D-RAXOldrg/exec?action=getSlots
```

Harus mengembalikan JSON `{"ok":true,"slots":[...]}` berisi 4 slot, bukan `slots:[]`.

Cek kelulusan (ganti NIM dengan yang ada di sheet Kelulusan):

```
.../exec?action=checkGraduation&nim=G1A025110
```

## Catatan

- **Unggah 3 berkas wajib** (Motivation Letter PDF, CV PDF, Pas Foto 3x4 JPG/PNG/WEBP) sebelum tombol **Simpan Pendaftaran & Jadwal** aktif. Backend juga menolak `submitRegistration` bila salah satu berkas kosong (`base64` maupun `url`).
- Upload file dibatasi 8 MB per berkas.
- Script menghapus file lama dengan nama sama sebelum mengunggah versi baru.
- Pendaftar dengan NIM yang sama akan memperbarui baris lama, bukan menambah baris baru.
