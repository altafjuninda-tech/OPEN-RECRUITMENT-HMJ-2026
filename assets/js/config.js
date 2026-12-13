const APP_CONFIG = {
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycby61a91806AvF0kX7AmNVt9rimM1mtvUBH0Vk8PhNMpS0A3_JffGyTQ-ITD4D-RAXOldrg/exec',

  QUOTES: [
    '"Suara yang beresonansi lahir dari keberanian melangkah dan berjuang bersama untuk KBMK Unsoed."',
    '"Bertumbuh bersama anggotanya, mengabdi dengan makna, dan menjaga semangat perjuangan yang berkelanjutan."',
    '"Setiap langkah kecil yang dikerjakan dengan tulus akan menggema menjadi dampak besar bagi sesama."'
  ],

  DEPARTMENTS: [
    {
      id: 'SEKBEND',
      name: 'Sekbend',
      tagline: 'Administrasi, tata kelola surat, LPJ & manajemen keuangan',
      image: 'assets/img/dept-sekben.jpg',
      carouselImage: 'assets/img/carousel-sekben.jpg',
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
      tagline: 'Kaderisasi, pengembangan kepemimpinan & regenerasi',
      image: 'assets/img/dept-psdm.jpg',
      carouselImage: 'assets/img/carousel-psdm.jpg',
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
      carouselImage: 'assets/img/carousel-sosial.jpg',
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
      tagline: 'Kajian isu strategis, advokasi & ruang aspirasi',
      image: 'assets/img/dept-kastrad.jpg',
      carouselImage: 'assets/img/carousel-kastrad.jpg',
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
      tagline: 'Prestasi akademik, keilmiahan, olimpiade & edukasi medis',
      image: 'assets/img/dept-pendpro.jpg',
      carouselImage: 'assets/img/carousel-pendpro.jpg',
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
      tagline: 'Kesejahteraan mahasiswa, kewirausahaan & atribut identitas',
      image: 'assets/img/dept-kesma.jpg',
      carouselImage: 'assets/img/carousel-kesma.jpg',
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
      tagline: 'Desain grafis, publikasi media sosial & dokumentasi',
      image: 'assets/img/dept-medikom.jpg',
      carouselImage: 'assets/img/carousel-medikom.jpg',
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
      tagline: 'Ikatan internal, budaya organisasi & kebersamaan KBMK',
      image: 'assets/img/dept-interna.jpg',
      carouselImage: 'assets/img/carousel-interna.jpg',
      accent: '#e11d2e',
      accentDark: '#881337',
      prokers: [
        { title: 'Kalender Ceria', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' },
        { title: 'Hearing KBMK', meta: 'Sasaran: KBMK Unsoed • Kuartal 2' },
        { title: 'Identitas KBMK (Mars/Hymne & #TriviaKBMK)', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' },
        { title: 'Oprec Akbar & Prostat Acute', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–3' },
        { title: 'Happy Graduation', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' },
        { title: 'Update Buku Putih, Man of The Match (MOTM) & Korsa Day', meta: 'Sasaran: KBMK Unsoed • Kuartal 1–4' }
      ]
    },
    {
      id: 'EXTERNA',
      name: 'Externa',
      tagline: 'Relasi eksternal, pendelegasian & jejaring antarlembaga',
      image: 'assets/img/dept-externa.jpg',
      carouselImage: 'assets/img/carousel-externa.jpg',
      accent: '#0d9488',
      accentDark: '#134e4a',
      prokers: [
        { title: 'SUPREMA XXI', meta: 'Sasaran: Mahasiswa Kedokteran & Nakes • Kuartal 3' },
        { title: 'Visitasi', meta: 'Sasaran: PH HMJ KBMK Unsoed • Kuartal 1 atau 2' },
        { title: 'Pendelegasian IMSS, Muskerwil, Rakorwil, Rakornas & Muswil', meta: 'Sasaran: Mahasiswa Aktif • Sesuai ISMKI' },
        { title: 'KBMK After Delegates', meta: 'Sasaran: Mahasiswa Baru 2027 • Kuartal 3' }
      ]
    },
    {
      id: 'LITBANG',
      name: 'Litbang',
      tagline: 'Evaluasi kinerja, perumusan arah gerak & pengembangan organisasi',
      image: 'assets/img/dept-litbang.jpg',
      carouselImage: 'assets/img/carousel-litbang.jpg',
      accent: '#4f46e5',
      accentDark: '#312e81',
      prokers: [
        { title: 'Musyawarah Kerja & Musyawarah Kerja Tengah Tahun (MuskerTeng)', meta: 'Sasaran: PH HMJ KBMK Unsoed • Kuartal 1 & 3' },
        { title: 'Nota Kesepakatan', meta: 'Sasaran: PH HMJ KBMK Unsoed • Kuartal 1' },
        { title: 'Routine Meeting & Charge and Recharge', meta: 'Sasaran: PH HMJ KBMK Unsoed • Kuartal 1–4' },
        { title: 'Upgrading PH & Upgrading Departemen', meta: 'Sasaran: PH & Staf Departemen • Kuartal 1–4' },
        { title: 'Assessment & Survei Kebutuhan', meta: 'Sasaran: PH & KBMK Unsoed • Kuartal 1–4' }
      ]
    }
  ],

  INTERVIEW_SLOTS: [
    {
      id: 'SLOT-01',
      label: 'Sesi 1 • 08.00 – 08.20 WIB',
      quotaLeft: 3,
      gmeetUrl: 'https://meet.google.com/ganti-link-sesi-1',
      zoomUrl: 'https://zoom.us/j/ganti-link-sesi-1'
    },
    {
      id: 'SLOT-02',
      label: 'Sesi 2 • 08.20 – 08.40 WIB',
      quotaLeft: 3,
      gmeetUrl: 'https://meet.google.com/ganti-link-sesi-2',
      zoomUrl: 'https://zoom.us/j/ganti-link-sesi-2'
    },
    {
      id: 'SLOT-03',
      label: 'Sesi 3 • 08.40 – 09.00 WIB',
      quotaLeft: 2,
      gmeetUrl: 'https://meet.google.com/ganti-link-sesi-3',
      zoomUrl: 'https://zoom.us/j/ganti-link-sesi-3'
    },
    {
      id: 'SLOT-04',
      label: 'Sesi 4 • 09.00 – 09.20 WIB',
      quotaLeft: 3,
      gmeetUrl: 'https://meet.google.com/ganti-link-sesi-4',
      zoomUrl: 'https://zoom.us/j/ganti-link-sesi-4'
    }
  ],

  KADEP_SPEECHES: {
    SEKBEND: {
      text: 'Selamat bergabung menjadi bagian dari tata kelola dan ketertiban rumah tangga Kabinet Resonansi Juang. Mari jadikan ketelitian sebagai budaya kerja.',
      pdfUrl: '',
      gdocsUrl: ''
    },
    PSDM: {
      text: 'Selamat datang di ruang bertumbuh dan berproses. Mari rawat kaderisasi yang hangat, terarah, dan berintegritas bersama PSDM.',
      pdfUrl: '',
      gdocsUrl: ''
    },
    SOSIAL: {
      text: 'Selamat mengabdi dengan hati dan kepedulian nyata. Kehadiran kita diharapkan membawa manfaat yang dirasakan langsung oleh masyarakat.',
      pdfUrl: '',
      gdocsUrl: ''
    },
    KASTRAD: {
      text: 'Selamat merawat nalar kritis, kepekaan isu, dan keberanian menyuarakan aspirasi secara konstruktif bersama Kastrad.',
      pdfUrl: '',
      gdocsUrl: ''
    },
    PENDPRO: {
      text: 'Selamat menyalakan semangat keilmiahan, prestasi, dan budaya belajar yang kolaboratif di Kabinet Resonansi Juang.',
      pdfUrl: '',
      gdocsUrl: ''
    },
    KESMA: {
      text: 'Selamat berkolaborasi menghadirkan layanan, kesejahteraan, dan identitas kebanggaan bagi seluruh keluarga besar KBMK Unsoed.',
      pdfUrl: '',
      gdocsUrl: ''
    },
    MEDIKOM: {
      text: 'Selamat berkarya melalui visual, cerita, dan media yang menggaungkan semangat Resonansi Juang ke seluruh penjuru.',
      pdfUrl: '',
      gdocsUrl: ''
    },
    INTERNA: {
      text: 'Selamat merajut kebersamaan, rasa memiliki, dan kehangatan internal agar setiap anggota merasa pulang di rumah sendiri.',
      pdfUrl: '',
      gdocsUrl: ''
    },
    EXTERNA: {
      text: 'Selamat memperluas jejaring dan membawa nama baik HMJ KBMK Unsoed dengan sikap terbuka, santun, dan berwawasan.',
      pdfUrl: '',
      gdocsUrl: ''
    },
    LITBANG: {
      text: 'Selamat menjaga arah gerak, ketepatan evaluasi, dan kualitas keberlanjutan organisasi di Kabinet Resonansi Juang.',
      pdfUrl: '',
      gdocsUrl: ''
    }
  }
};