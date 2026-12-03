const SESSION_KEY = "oprec_hmj_peserta";

const loginSection = document.getElementById("login-section");
const pendaftaranSection = document.getElementById("pendaftaran-section");
const loginForm = document.getElementById("login-form");
const loginAlert = document.getElementById("login-alert");
const namaInput = document.getElementById("nama-input");
const nimInput = document.getElementById("nim-input");

const sesiNama = document.getElementById("sesi-nama");
const sesiNim = document.getElementById("sesi-nim");
const logoutBtn = document.getElementById("logout-btn");

const sudahLengkapBanner = document.getElementById("sudah-lengkap-banner");
const areaPendaftaranUtama = document.getElementById("area-pendaftaran-utama");

const deptList = document.getElementById("dept-list");
const ringkasan1 = document.getElementById("ringkasan-pilihan-1");
const ringkasan2 = document.getElementById("ringkasan-pilihan-2");
const resetPilihanBtn = document.getElementById("reset-pilihan-btn");

const daftarForm = document.getElementById("daftar-form");
const formAlert = document.getElementById("form-alert");
const submitBtn = document.getElementById("submit-btn");

const labelDeptWawancara1 = document.getElementById("label-dept-wawancara-1");
const labelDeptWawancara2 = document.getElementById("label-dept-wawancara-2");
const slotSelect1 = document.getElementById("slot-select-1");
const slotSelect2 = document.getElementById("slot-select-2");
const bookingBtn = document.getElementById("booking-btn");
const refreshJadwalBtn = document.getElementById("refresh-jadwal-btn");
const jadwalAlert = document.getElementById("jadwal-alert");

const gantiJadwalBox = document.getElementById("ganti-jadwal-box");
const jadwalAktifInfo = document.getElementById("jadwal-aktif-info");
const labelGanti1 = document.getElementById("label-ganti-1");
const labelGanti2 = document.getElementById("label-ganti-2");
const gantiSlot1 = document.getElementById("ganti-slot-1");
const gantiSlot2 = document.getElementById("ganti-slot-2");
const gantiJadwalBtn = document.getElementById("ganti-jadwal-btn");
const gantiJadwalAlert = document.getElementById("ganti-jadwal-alert");

const cekStatusForm = document.getElementById("cek-status-form");
const cekNimInput = document.getElementById("cek-nim-input");
const cekStatusBtn = document.getElementById("cek-status-btn");
const cekStatusAlert = document.getElementById("cek-status-alert");
const cekStatusHasil = document.getElementById("cek-status-hasil");

let pilihanDepartemen = [];
let semuaSlots = [];
let statusPesertaAktif = null;

function toUpperNim(value) {
  return String(value || "").trim().toUpperCase();
}

nimInput.addEventListener("input", () => {
  nimInput.value = nimInput.value.toUpperCase();
});

cekNimInput.addEventListener("input", () => {
  cekNimInput.value = cekNimInput.value.toUpperCase();
});

function showAlert(el, msg) {
  el.textContent = msg;
  el.classList.remove("hidden");
}

function hideAlert(el) {
  el.textContent = "";
  el.classList.add("hidden");
}

function getSession() {
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  return {
    nama: String(parsed.nama || "").trim(),
    nim: toUpperNim(parsed.nim)
  };
}

function isiDropdownSlotUntukDepartemen(selectEl, namaDept, urutanLabel) {
  if (!namaDept) {
    selectEl.innerHTML = `<option value="">-- Pilih ${urutanLabel} departemen terlebih dahulu --</option>`;
    selectEl.disabled = true;
    return;
  }

  const cocok = semuaSlots.filter(
    (s) => s.departemen.toLowerCase() === namaDept.toLowerCase() && s.sisa > 0
  );

  if (cocok.length === 0) {
    selectEl.innerHTML = `<option value="">-- Belum ada jadwal tersedia untuk ${namaDept} --</option>`;
    selectEl.disabled = true;
    return;
  }

  selectEl.disabled = false;
  selectEl.innerHTML = `<option value="">-- Pilih jadwal wawancara ${namaDept} --</option>`;
  cocok.forEach((s) => {
    const opt = document.createElement("option");
    opt.value = s.id_jadwal;
    opt.textContent = `${s.tanggal} pukul ${s.waktu.replace(/:/g, ".")} (Sisa: ${s.sisa})`;
    selectEl.appendChild(opt);
  });
}

function sinkronkanOpsiWawancara() {
  const dept1 = pilihanDepartemen[0] || "";
  const dept2 = pilihanDepartemen[1] || "";

  labelDeptWawancara1.textContent = dept1 ? `Pilihan 1 (${dept1})` : "Pilihan 1";
  labelDeptWawancara2.textContent = dept2 ? `Pilihan 2 (${dept2})` : "Pilihan 2";

  if (!dept1 || !dept2) {
    slotSelect1.innerHTML = '<option value="">-- Pilih 2 departemen terlebih dahulu --</option>';
    slotSelect2.innerHTML = '<option value="">-- Pilih 2 departemen terlebih dahulu --</option>';
    slotSelect1.disabled = true;
    slotSelect2.disabled = true;
    return;
  }

  isiDropdownSlotUntukDepartemen(slotSelect1, dept1, "1");
  isiDropdownSlotUntukDepartemen(slotSelect2, dept2, "2");
}

function updatePilihanUI() {
  ringkasan1.textContent = pilihanDepartemen[0] || "Belum dipilih";
  ringkasan2.textContent = pilihanDepartemen[1] || "Belum dipilih";

  document.querySelectorAll(".dept-card").forEach((card) => {
    const namaDept = card.dataset.nama;
    const badge = card.querySelector(".dept-badge");

    card.classList.remove("pick-1", "pick-2");
    badge.textContent = "";

    if (pilihanDepartemen[0] === namaDept) {
      card.classList.add("pick-1");
      badge.textContent = "Pilihan 1";
    } else if (pilihanDepartemen[1] === namaDept) {
      card.classList.add("pick-2");
      badge.textContent = "Pilihan 2";
    }
  });

  sinkronkanOpsiWawancara();
}

function handlePilihDepartemen(namaDept) {
  hideAlert(formAlert);
  const idx = pilihanDepartemen.indexOf(namaDept);

  if (idx !== -1) {
    pilihanDepartemen.splice(idx, 1);
    updatePilihanUI();
    return;
  }

  if (pilihanDepartemen.length < 2) {
    pilihanDepartemen.push(namaDept);
    updatePilihanUI();
    return;
  }

  showAlert(formAlert, "Maksimal 2 departemen. Klik salah satu departemen yang sudah ditandai untuk menggantinya.");
}

function renderDepartemen() {
  deptList.innerHTML = "";

  CONFIG.DEPARTEMEN.forEach((dept) => {
    const card = document.createElement("div");
    card.className = "dept-card";
    card.dataset.nama = dept.nama;

    card.innerHTML = `
      <span class="dept-badge"></span>
      <img src="${dept.foto}" alt="Foto ${dept.nama}" />
      <div class="dept-body">
        <div class="dept-title">${dept.nama}</div>
        <p class="muted">${dept.deskripsi}</p>
      </div>
    `;

    card.addEventListener("click", () => handlePilihDepartemen(dept.nama));
    deptList.appendChild(card);
  });

  updatePilihanUI();
}

function perbaruiBagianGantiJadwal() {
  const p = statusPesertaAktif && statusPesertaAktif.pendaftaran;
  const wList = (statusPesertaAktif && Array.isArray(statusPesertaAktif.wawancara))
    ? statusPesertaAktif.wawancara
    : [];

  if (!p || wList.length === 0) {
    gantiJadwalBox.classList.add("hidden");
    return;
  }

  gantiJadwalBox.classList.remove("hidden");
  labelGanti1.textContent = `Pilihan 1 (${p.departemen_pilihan_1})`;
  labelGanti2.textContent = `Pilihan 2 (${p.departemen_pilihan_2})`;

  jadwalAktifInfo.innerHTML = wList
    .map((w) => `<div><strong>${w.urutan_pilihan || w.departemen}:</strong> ${w.jadwal_teks}</div>`)
    .join("");

  isiDropdownSlotUntukDepartemen(gantiSlot1, p.departemen_pilihan_1, "1");
  isiDropdownSlotUntukDepartemen(gantiSlot2, p.departemen_pilihan_2, "2");
}

async function muatJadwalWawancara() {
  hideAlert(jadwalAlert);
  slotSelect1.disabled = true;
  slotSelect2.disabled = true;
  slotSelect1.innerHTML = '<option value="">-- Memuat jadwal... --</option>';
  slotSelect2.innerHTML = '<option value="">-- Memuat jadwal... --</option>';

  try {
    const url = `${CONFIG.APPS_SCRIPT_URL}?action=jadwal&t=${Date.now()}`;
    const res = await fetch(url);
    const data = await res.json();

    if (!data.ok) {
      semuaSlots = [];
      sinkronkanOpsiWawancara();
      showAlert(jadwalAlert, data.message || "Gagal memuat jadwal wawancara.");
      return;
    }

    semuaSlots = data.slots || [];
    sinkronkanOpsiWawancara();
    perbaruiBagianGantiJadwal();
  } catch (err) {
    semuaSlots = [];
    sinkronkanOpsiWawancara();
    showAlert(jadwalAlert, "Tidak dapat mengambil jadwal dari server.");
  }
}

async function cekStatusPesertaLogin(nim) {
  try {
    const url = `${CONFIG.APPS_SCRIPT_URL}?action=cek_status&nim=${encodeURIComponent(nim)}&t=${Date.now()}`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data.ok) {
      statusPesertaAktif = null;
      sudahLengkapBanner.classList.add("hidden");
      areaPendaftaranUtama.classList.remove("hidden");
      gantiJadwalBox.classList.add("hidden");
      return;
    }

    statusPesertaAktif = data;
    const p = data.pendaftaran;
    const wList = Array.isArray(data.wawancara) ? data.wawancara : [];

    if (data.sudah_lengkap) {
      areaPendaftaranUtama.classList.add("hidden");
      showAlert(
        sudahLengkapBanner,
        `NIM ${nim} sudah melengkapi pendaftaran berkas dan jadwal wawancara (${p.departemen_pilihan_1} & ${p.departemen_pilihan_2}). Pengisian ulang dikunci; jika berhalangan wawancara, silakan ganti jadwal di bawah.`
      );
      perbaruiBagianGantiJadwal();
    } else {
      areaPendaftaranUtama.classList.remove("hidden");
      sudahLengkapBanner.classList.add("hidden");
      if (p && p.departemen_pilihan_1 && p.departemen_pilihan_2) {
        pilihanDepartemen = [p.departemen_pilihan_1, p.departemen_pilihan_2];
        updatePilihanUI();
      }
      if (wList.length > 0) {
        perbaruiBagianGantiJadwal();
      } else {
        gantiJadwalBox.classList.add("hidden");
      }
    }
  } catch (err) {
    // Biarkan form tetap bisa dipakai jika gagal cek awal
  }
}

function syncUI() {
  const peserta = getSession();
  if (peserta && peserta.nama && peserta.nim) {
    sesiNama.textContent = peserta.nama;
    sesiNim.textContent = peserta.nim;
    if (!cekNimInput.value) {
      cekNimInput.value = peserta.nim;
    }
    loginSection.classList.add("hidden");
    pendaftaranSection.classList.remove("hidden");
    renderDepartemen();
    muatJadwalWawancara();
    cekStatusPesertaLogin(peserta.nim);
  } else {
    statusPesertaAktif = null;
    loginSection.classList.remove("hidden");
    pendaftaranSection.classList.add("hidden");
  }
}

resetPilihanBtn.addEventListener("click", () => {
  pilihanDepartemen = [];
  updatePilihanUI();
  hideAlert(formAlert);
});

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  hideAlert(loginAlert);

  const nama = namaInput.value.trim();
  const nim = toUpperNim(nimInput.value);

  if (!nama || !nim) {
    showAlert(loginAlert, "Nama dan NIM wajib diisi.");
    return;
  }

  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ nama, nim }));
  syncUI();
});

logoutBtn.addEventListener("click", () => {
  sessionStorage.removeItem(SESSION_KEY);
  pilihanDepartemen = [];
  statusPesertaAktif = null;
  daftarForm.reset();
  syncUI();
});

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function validateFile(file, label, allowedTypes, extLabel) {
  if (!file) return `${label} belum dipilih.`;
  const maxBytes = CONFIG.MAX_FILE_SIZE_MB * 1024 * 1024;
  if (!allowedTypes.includes(file.type)) {
    return `${label} harus berformat ${extLabel}.`;
  }
  if (file.size > maxBytes) {
    return `Ukuran ${label} melebihi ${CONFIG.MAX_FILE_SIZE_MB} MB.`;
  }
  return null;
}

async function postToBackend(payload) {
  const res = await fetch(CONFIG.APPS_SCRIPT_URL, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return res.json();
}

daftarForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideAlert(formAlert);

  const peserta = getSession();
  if (!peserta) {
    showAlert(formAlert, "Silakan masuk dengan Nama dan NIM terlebih dahulu.");
    return;
  }

  if (statusPesertaAktif && statusPesertaAktif.sudah_lengkap) {
    showAlert(formAlert, `NIM ${peserta.nim} sudah terdaftar lengkap dan tidak dapat mengisi ulang.`);
    return;
  }

  const dept1 = pilihanDepartemen[0] || "";
  const dept2 = pilihanDepartemen[1] || "";
  const mlFile = document.getElementById("motivation-letter").files[0];
  const cvFile = document.getElementById("cv-file").files[0];
  const fotoFile = document.getElementById("pas-foto").files[0];

  if (!dept1 || !dept2) {
    showAlert(formAlert, "Silakan klik 2 kartu departemen terlebih dahulu (Pilihan 1 dan Pilihan 2).");
    return;
  }

  const errMl = validateFile(mlFile, "Motivation Letter", ["application/pdf"], "PDF");
  if (errMl) return showAlert(formAlert, errMl);

  const errCv = validateFile(cvFile, "CV", ["application/pdf"], "PDF");
  if (errCv) return showAlert(formAlert, errCv);

  const errFoto = validateFile(fotoFile, "Pas Foto 3x4", ["image/jpeg", "image/png"], "JPG atau PNG");
  if (errFoto) return showAlert(formAlert, errFoto);

  submitBtn.disabled = true;
  submitBtn.textContent = "Mengirim data...";

  try {
    const payload = {
      action: "daftar",
      nama_lengkap: peserta.nama,
      nim: peserta.nim,
      departemen_pilihan_1: dept1,
      departemen_pilihan_2: dept2,
      motivation_letter: {
        name: `${peserta.nim}_motivation_letter.pdf`,
        base64: await fileToBase64(mlFile)
      },
      cv: {
        name: `${peserta.nim}_cv.pdf`,
        base64: await fileToBase64(cvFile)
      },
      pas_foto_3x4: {
        name: `${peserta.nim}_pas_foto_3x4.${fotoFile.type === "image/png" ? "png" : "jpg"}`,
        base64: await fileToBase64(fotoFile)
      }
    };

    const result = await postToBackend(payload);
    if (result.ok) {
      showAlert(formAlert, "Pendaftaran berhasil dikirim. Silakan pilih 2 jadwal wawancara Zoom di bawah.");
      daftarForm.reset();
      await cekStatusPesertaLogin(peserta.nim);
    } else {
      showAlert(formAlert, result.message || "Gagal mengirim pendaftaran.");
    }
  } catch (err) {
    showAlert(formAlert, "Terjadi kesalahan koneksi ke server.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Kirim Pendaftaran";
  }
});

refreshJadwalBtn.addEventListener("click", muatJadwalWawancara);

bookingBtn.addEventListener("click", async () => {
  hideAlert(jadwalAlert);
  const peserta = getSession();
  if (!peserta) {
    showAlert(jadwalAlert, "Silakan masuk dengan Nama dan NIM terlebih dahulu.");
    return;
  }

  const dept1 = pilihanDepartemen[0] || "";
  const dept2 = pilihanDepartemen[1] || "";
  if (!dept1 || !dept2) {
    showAlert(jadwalAlert, "Silakan pilih 2 departemen terlebih dahulu sebelum memilih jadwal wawancara.");
    return;
  }

  const idJadwal1 = slotSelect1.value;
  const idJadwal2 = slotSelect2.value;
  if (!idJadwal1 || !idJadwal2) {
    showAlert(jadwalAlert, `Silakan pilih jadwal wawancara untuk ${dept1} dan ${dept2}.`);
    return;
  }

  bookingBtn.disabled = true;
  bookingBtn.textContent = "Menyimpan jadwal...";

  try {
    const result = await postToBackend({
      action: "booking_jadwal",
      nim: peserta.nim,
      nama_lengkap: peserta.nama,
      departemen_pilihan_1: dept1,
      departemen_pilihan_2: dept2,
      id_jadwal_1: idJadwal1,
      id_jadwal_2: idJadwal2
    });

    if (result.ok) {
      const list = result.wawancara || [];
      const ringkas = list
        .map((w) => `${w.urutan_pilihan}: ${w.jadwal_teks}${w.link_zoom ? ` (Zoom: ${w.link_zoom})` : ""}`)
        .join(" | ");
      showAlert(jadwalAlert, `Jadwal dikonfirmasi — ${ringkas}`);
      await muatJadwalWawancara();
      await cekStatusPesertaLogin(peserta.nim);
    } else {
      showAlert(jadwalAlert, result.message || "Gagal menyimpan jadwal wawancara.");
    }
  } catch (err) {
    showAlert(jadwalAlert, "Terjadi kesalahan koneksi saat menyimpan jadwal.");
  } finally {
    bookingBtn.disabled = false;
    bookingBtn.textContent = "Konfirmasi 2 Jadwal Wawancara";
  }
});

gantiJadwalBtn.addEventListener("click", async () => {
  hideAlert(gantiJadwalAlert);
  const peserta = getSession();
  const p = statusPesertaAktif && statusPesertaAktif.pendaftaran;
  if (!peserta || !p) {
    showAlert(gantiJadwalAlert, "Data pendaftaran tidak ditemukan.");
    return;
  }

  const idJadwal1 = gantiSlot1.value;
  const idJadwal2 = gantiSlot2.value;
  if (!idJadwal1 || !idJadwal2) {
    showAlert(gantiJadwalAlert, "Pilih jadwal baru untuk Pilihan 1 dan Pilihan 2 terlebih dahulu.");
    return;
  }

  gantiJadwalBtn.disabled = true;
  gantiJadwalBtn.textContent = "Menyimpan perubahan...";

  try {
    const result = await postToBackend({
      action: "ganti_jadwal",
      nim: peserta.nim,
      nama_lengkap: p.nama_lengkap || peserta.nama,
      departemen_pilihan_1: p.departemen_pilihan_1,
      departemen_pilihan_2: p.departemen_pilihan_2,
      id_jadwal_1: idJadwal1,
      id_jadwal_2: idJadwal2
    });

    if (result.ok) {
      const list = result.wawancara || [];
      const ringkas = list
        .map((w) => `${w.urutan_pilihan}: ${w.jadwal_teks}${w.link_zoom ? ` (Zoom: ${w.link_zoom})` : ""}`)
        .join(" | ");
      showAlert(gantiJadwalAlert, `Jadwal berhasil diperbarui — ${ringkas}`);
      await muatJadwalWawancara();
      await cekStatusPesertaLogin(peserta.nim);
    } else {
      showAlert(gantiJadwalAlert, result.message || "Gagal mengganti jadwal wawancara.");
    }
  } catch (err) {
    showAlert(gantiJadwalAlert, "Terjadi kesalahan koneksi saat mengganti jadwal.");
  } finally {
    gantiJadwalBtn.disabled = false;
    gantiJadwalBtn.textContent = "Simpan Perubahan Jadwal";
  }
});

cekStatusForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideAlert(cekStatusAlert);
  cekStatusHasil.classList.add("hidden");
  cekStatusHasil.innerHTML = "";

  const nim = toUpperNim(cekNimInput.value);
  cekNimInput.value = nim;
  if (!nim) {
    showAlert(cekStatusAlert, "Masukkan NIM terlebih dahulu.");
    return;
  }

  cekStatusBtn.disabled = true;
  cekStatusBtn.textContent = "Mengecek...";

  try {
    const url = `${CONFIG.APPS_SCRIPT_URL}?action=cek_status&nim=${encodeURIComponent(nim)}&t=${Date.now()}`;
    const res = await fetch(url);
    const data = await res.json();

    if (!data.ok) {
      showAlert(cekStatusAlert, data.message || "Status tidak ditemukan.");
      return;
    }

    const p = data.pendaftaran;
    const wList = Array.isArray(data.wawancara) ? data.wawancara : [];

    let html = "";
    if (p) {
      html += `
        <div><strong>Nama:</strong> ${p.nama_lengkap} (${p.nim})</div>
        <div><strong>Pilihan Departemen:</strong> Pilihan 1: ${p.departemen_pilihan_1} | Pilihan 2: ${p.departemen_pilihan_2}</div>
        <div><strong>Status Berkas:</strong> ${p.status_berkas}</div>
        <div><strong>Status Kelulusan:</strong> <strong>${p.status_kelulusan}</strong></div>
      `;
    }

    if (wList.length > 0) {
      wList.forEach((w) => {
        const zoomLink = w.link_zoom
          ? `<a href="${w.link_zoom}" target="_blank" rel="noopener noreferrer">${w.link_zoom}</a>`
          : "Menunggu panitia";
        html += `
          <div><strong>Jadwal Wawancara (${w.urutan_pilihan || w.departemen}):</strong> ${w.jadwal_teks} — Zoom: ${zoomLink}</div>
        `;
      });
    } else {
      html += `<div><strong>Jadwal Wawancara:</strong> Belum memilih jadwal</div>`;
    }

    cekStatusHasil.innerHTML = html;
    cekStatusHasil.classList.remove("hidden");
  } catch (err) {
    showAlert(cekStatusAlert, "Gagal mengecek status ke server.");
  } finally {
    cekStatusBtn.disabled = false;
    cekStatusBtn.textContent = "Cek Status";
  }
});

syncUI();
