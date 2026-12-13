const APP_CONFIG = {
  // Ganti dengan URL Web App Google Apps Script (/exec) yang sudah di-deploy
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycby61a9l8O6AvFOkX7AmNvI9riM1mtvUBH0Vk8PhNMpsOA3_JffGyTQ-ITD4D-RAXOldrg/exec',

  // Kata-kata bijak yang berganti di bagian atas Tampilan 1
  QUOTES: [
    '"Suara yang beresonansi lahir dari keberanian melangkah dan berjuang bersama untuk KBMK Unsoed."',
    '"Bertumbuh bersama anggotanya, mengabdi dengan makna, dan menjaga semangat perjuangan yang berkelanjutan."',
    '"Setiap langkah kecil yang dikerjakan dengan tulus akan menggema menjadi dampak besar bagi sesama."'
  ],

  // 10 Departemen — dipakai untuk grid 3 kolom (Tampilan 2), carousel (Tampilan 1), dan proker GDO
  DEPARTMENTS: [
    {
      id: 'SEKBEN',
      name: 'Sekben',
      tagline: 'Administrasi, tata kelola surat, LPJ & keuangan',
      image: 'assets/img/dept-sekben.jpg',
      accent: '#dc2626',
      accentDark: '#7f1d1d',
      prokers: [
        { title: 'School of Proposal & LPJ', meta: 'Sasaran: Sekretaris Dept • Kuartal 1' },
        { title: 'Proposal, LPJ & Surat-Menyurat HMJ KBMK', meta: 'Sasaran: PH & KBMK • Kuartal 1–4' },
        { title: 'Sertifikat PH HMJ KBMK Unsoed', meta: 'Sasaran: PH • Kuartal 4' },
        { title: 'Dana Abadi, Dana Kas & Dana Kemahasiswaan', meta: 'Sasaran: PH • Kuartal 1–4' },
        { title: 'Dana Pinjaman, Dana Kesma & Dana Profit', meta: 'Sasaran: PH & Dept Terkait • Kuartal 1–4' }
      ]
    },
    {
      id: 'PSDM',
      name: 'PSDM',
      tagline: 'Kaderisasi, kepemimpinan & regenerasi',
      image: 'assets/img/dept-psdm.jpg',
      accent: '#2563eb',
      accentDark: '#1e3a8a',
      prokers: [
        { title: 'PKKMB Jurusan Osteon', meta: 'Sasaran: Mahasiswa Baru 2027 • Kuartal 3' },
        { title: 'Masa Bimbingan Interferon', meta: 'Sasaran: Mahasiswa Baru 2027 • Kuartal 2–3' },
        { title: 'Youth Leadership Camp (YLC)', meta: 'Sasaran: Mahasiswa Baru 2027 • Kuartal 3' },
        { title: 'Advanced Leadership Camp (ALC)', meta: 'Sasaran: PH Tahun Pertama • Kuartal 1' },
        { title: 'Training for Trainer (TFT) Lokal & Pendelegasian LKMM/TFT', meta: 'Sasaran: Kakak Asuh, PKMDM & KBMK • Sesuai Jadwal' },
        { title: 'Open House & Open Recruitment HMJ KBMK Unsoed', meta: 'Sasaran: Mahasiswa Baru 2027 • Kuartal 4' },
        { title: 'Buku Kaderisasi HMJ KBMK Unsoed', meta: 'Sasaran: Dept PSDM • Kuartal 1–4' }
      ]
    },
    {
      id: 'SOSIAL',
      name: 'Sosial',
      tagline: 'Pengabdian masyarakat, kebencanaan & aksi sosial',
      image: 'assets/img/dept-sosial.jpg',
      accent: '#059669',
      accentDark: '#064e3b',
      prokers: [
        { title: 'Dermaku & Perayaan Hari Besar Kesehatan (PHBK)', meta: 'Sasaran: Menyesuaikan • Kuartal 1–2' },
        { title: 'School of Social (SoS)', meta: 'Sasaran: Mahasiswa Baru 2027 • Kuartal 3' },
        { title: 'Community Social Project (CSP)', meta: 'Sasaran: Menyesuaikan Angkatan • Kuartal 3' },
        { title: 'Gerakan Fakultas Kedokteran Mengajar (GFKM) & Bulan Bakti', meta: 'Sasaran: Sesuai CE ISMKI' },
        { title: 'Crisis Center & Pendelegasian Pengmas Camp', meta: 'Sasaran: Wilayah Terdampak & Dept Sosial' },
        { title: 'Desa Binaan (Comdev)', meta: 'Sasaran: Desa di Wilayah Purwokerto • Kuartal 1–4' }
      ]
    },
    {
      id: 'KASTRAD',
      name: 'Kastrad',
      tagline: 'Kajian isu strategis, advokasi & aspirasi',
      image: 'assets/img/dept-kastrad.jpg',
      accent: '#7c3aed',
      accentDark: '#4c1d95',
      prokers: [
        { title: 'Ada Kabar Apa', meta: 'Sasaran: KBMK & Eksternal • Kuartal 1–4' },
        { title: 'Uppercut', meta: 'Sasaran: Anggota Aktif Kastrad • Kuartal 1 & 3' },
        { title: 'School of Kastrad (SoK) & Pendelegasian SoK Wilga', meta: 'Sasaran: Mahasiswa Baru 2027 & KBMK • Kuartal 3' },
        { title: 'Tomorrow Will Be Free (TWBF)', meta: 'Sasaran: Mahasiswa & Stakeholder FK Unsoed • Kuartal 2' },
        { title: 'Hotline Kawan Kastrad', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–3 & Insidental' },
        { title: 'Shout Out', meta: 'Sasaran: Mahasiswa & Stakeholder FK Unsoed • Insidental' }
      ]
    },
    {
      id: 'PENDPRO',
      name: 'Pendpro',
      tagline: 'Prestasi akademik, keilmiahan & edukasi medis',
      image: 'assets/img/dept-pendpro.jpg',
      accent: '#0284c7',
      accentDark: '#0c4a6e',
      prokers: [
        { title: 'Ganglion & Pendelegasian RMO / IMO', meta: 'Sasaran: 3 Angkatan Termuda & Delegasi • Kuartal 1–4' },
        { title: 'Pekan Prestasi', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' },
        { title: 'Medical Education Database (MED) & Medical Education Quiz (MEQ)', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' },
        { title: 'Medical Career Day (MCD)', meta: 'Sasaran: Mahasiswa Baru 2027 • Kuartal 3–4' },
        { title: 'Podcast FunMed', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' },
        { title: 'Essential Medical Sciences Olympiad (EMSO)', meta: 'Sasaran: Mahasiswa Baru 2027 • Kuartal 2–3' }
      ]
    },
    {
      id: 'KESMA',
      name: 'Kesma',
      tagline: 'Kesejahteraan mahasiswa, usaha & identitas',
      image: 'assets/img/dept-kesma.jpg',
      accent: '#d97706',
      accentDark: '#78350f',
      prokers: [
        { title: 'Survei Kebutuhan Kesma', meta: 'Sasaran: KBMK Unsoed • Kuartal 1' },
        { title: 'Kesmart & Kesmerch', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' },
        { title: 'Identitas PH HMJ KBMK Unsoed (PDH, Lanyard & Enamel)', meta: 'Sasaran: PH Baru • Kuartal 1–2' },
        { title: 'Identitas KBMK Formal (Pin KBMK) & Kesma Korsa', meta: 'Sasaran: Mahasiswa Baru 2027 & KBMK • Kuartal 3–4' },
        { title: 'Kesma Partnership', meta: 'Sasaran: KBMK & Eksternal • Kuartal 1–4' }
      ]
    },
    {
      id: 'MEDIKOM',
      name: 'Medikom',
      tagline: 'Desain grafis, publikasi & dokumentasi',
      image: 'assets/img/dept-medikom.jpg',
      accent: '#db2777',
      accentDark: '#831843',
      prokers: [
        { title: 'Supporting Design', meta: 'Sasaran: PH HMJ KBMK Unsoed • Kuartal 1–4' },
        { title: 'School of Design', meta: 'Sasaran: Mahasiswa Baru • Kuartal 3–4' },
        { title: 'YouTube KBMK Unsoed & TikTok KBMK', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' },
        { title: 'Company Profile', meta: 'Sasaran: PH HMJ • Kuartal 1–2' },
        { title: 'Greeting Card', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' }
      ]
    },
    {
      id: 'INTERNA',
      name: 'Interna',
      tagline: 'Ikatan internal, budaya & kebersamaan KBMK',
      image: 'assets/img/dept-interna.jpg',
      accent: '#e11d2e',
      accentDark: '#881337',
      prokers: [
        { title: 'Kalender Ceria', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' },
        { title: 'Hearing KBMK', meta: 'Sasaran: KBMK Un