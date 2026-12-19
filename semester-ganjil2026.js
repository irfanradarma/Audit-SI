/* Urutan pertemuan mengikuti RPS Audit SI dengan TABK yang diberikan dosen. */
const GANJIL_2026 = [
  {num:1,topic:'Konsep Audit SI dan Tata Kelola TI',slides:[L('https://github.com/irfanradarma/Audit-SI/raw/main/Slides/ganjil2026/01%20-%20IT%20Governance%20Concept.pptx','01 – IT Governance: Concept',I.file)],praktikum:[T('Studi kasus tata kelola TI di BPK RI')],lain:[L('Externals/COBIT_2019_Framework_Introduction.pdf','COBIT 2019 Framework',I.file)]},
  {num:2,topic:'Proses dan Program Audit Tata Kelola SI',slides:[],praktikum:[T('Goals cascade dan design factors: studi kasus PT XYZ')],lain:[L('Slides/2026/02%20-%20IT%20Governance%20Audit.pptx','Referensi: IT Governance Audit',I.file)]},
  {num:3,topic:'Audit Perolehan, Pengembangan dan Implementasi SI',slides:[L('https://github.com/irfanradarma/Audit-SI/raw/main/Slides/ganjil2026/03%20-%20IS%20Acquisition%20%26%20Development.pptx','03 – IS Acquisition & Development',I.file)],praktikum:[T('Studi kasus automated baggage handling Denver International Airport')],lain:[L('Slides/2026/03%20-%20IS%20Acquisition%20%26%20Development.pptx','Referensi: IS Acquisition & Development',I.file)]},
  {num:4,topic:'Praktik Kasus Audit Perolehan dan Implementasi SI',slides:[],praktikum:[T('Presentasi studi kasus Denver International Airport')],lain:[L('Slides/2026/04%20-%20IS%20Implementation.pptx','Referensi: IS Implementation',I.file)]},
  {num:5,topic:'Audit Operasi, Pemeliharaan dan Kontinuitas SI',slides:[],praktikum:[T('Studi kasus outage CrowdStrike 19 Juli 2024')],lain:[L('Slides/05%20-%20IS%20Operations%20and%20Business%20Resilience.pptx','Referensi: IS Operations & Business Resilience',I.file)]},
  {num:6,topic:'Keamanan Informasi: Akses, Jaringan dan Data',slides:[],praktikum:[T('Studi kasus Brain Cipher di PDN dan pengujian keamanan SI')],lain:[L('Slides/06%20-%20Information%20Asset%20Security%20and%20Control.pptx','Referensi: Information Asset Security',I.file)]},
  {num:7,topic:'Keamanan Informasi: Mobile, Wireless dan IoT',slides:[],praktikum:[T('Presentasi kasus PDN dan hasil pengujian keamanan SI')],lain:[L('Slides/07%20-%20Security%20Event%20Management.pptx','Referensi: Security Event Management',I.file)]},
  {num:8,exam:'UTS — Materi pertemuan 1–7'},
  {num:9,topic:'TABK: Impor, Ekspor dan Validasi Data',slides:[],praktikum:[T('Impor delimited, fixed width, DBF/MDB dan JSON; validasi hasil impor')],lain:[L('Slides/09%20-%20Basic%20Data%20Analysis.pptx','Referensi: Basic Data Analysis',I.file)]},
  {num:10,topic:'Risiko dan Pengendalian Aplikasi',slides:[],praktikum:[T('Reviu pengendalian setup, transaksi, persediaan, pelaporan dan impor-ekspor')],lain:[L('Slides/10%20-%20Risiko%20dan%20Pengendalian.pptx','Referensi: Risiko dan Pengendalian',I.file)]},
  {num:11,topic:'Parallel Simulation dan Rekonsiliasi',slides:[],praktikum:[T('Simulasi neraca saldo dan laporan transaksi; rekonsiliasi kas-bank dengan Excel')],lain:[L('Slides/11%20-%20Simulasi%20Sejajar.pptx','Referensi: Simulasi Sejajar',I.file)]},
  {num:12,topic:'Pengujian Analitik dan Sampling',slides:[],praktikum:[T('Analisis deskriptif, anomali, Benford, RSF dan pemilihan sampel')],lain:[L('Slides/12.%20Sampling%20dan%20Pendekatan%20Statistik.pptx','Referensi: Sampling',I.file)]},
  {num:13,topic:'Pengujian Substantif Siklus Penjualan',slides:[],praktikum:[T('Pengujian kelengkapan, akurasi, cut-off, keterjadian, hak dan penilaian')],lain:[L('Slides/13.%20Asersi%20Siklus%20Penjualan.pptx','Referensi: Audit Siklus Penjualan',I.file)]},
  {num:14,topic:'SQL untuk Analitika Data Audit',slides:[],praktikum:[T('SELECT, WHERE, JOIN, GROUP BY, agregasi dan subquery')],lain:[L('Slides/2026/13%20-%20Basic%20SQL%20Select%20Statement.pptx','Referensi: SQL',I.file)]},
  {num:15,topic:'Kertas Kerja Elektronik dan Laporan Audit SI',slides:[],praktikum:[T('Penyusunan laporan audit dan kertas kerja elektronik dengan hyperlink')],lain:[L('Slides/15.%20Laporan%20Audit.pptx','Referensi: Laporan Audit',I.file)]},
  {num:16,exam:'UAS — Materi pertemuan 9–15'}
];

// Reuse supplementary materials by topic, not by the old meeting number.
// TABK meetings absent from Genap 2026 use the matching existing 2025 topic.
const SUPPLEMENT_SOURCES = {
  1: [GENAP_2026[0]],
  2: [GENAP_2026[1]],
  3: [GENAP_2026[2]],
  4: [GENAP_2026[3], GENAP_2026[4]],
  5: [GENAP_2026[8], GENAP_2026[9]],
  6: [GENAP_2026[10]],
  7: [GENAP_2026[11]],
  9: [GANJIL_2025[8]],
  10: [GANJIL_2025[9]],
  11: [GANJIL_2025[10]],
  12: [GANJIL_2025[11]],
  13: [GANJIL_2025[12]],
  14: [GENAP_2026[12], GENAP_2026[13]],
  15: [GANJIL_2025[14]],
};
// Materials remain available in the source mapping for publication later.
const PUBLISHED_SUPPLEMENT_MEETINGS = new Set([1, 2, 3]);
for (const meeting of GANJIL_2026) {
  if (!PUBLISHED_SUPPLEMENT_MEETINGS.has(meeting.num)) {
    meeting.praktikum = [];
    meeting.lain = [];
    continue;
  }
  const sources = SUPPLEMENT_SOURCES[meeting.num];
  if (!sources) continue;
  for (const column of ['praktikum', 'lain']) {
    const seen = new Set();
    meeting[column] = sources.flatMap(source => source[column] || []).filter(item => {
      const key = item.href || item.text;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}

// Independent working copy for this semester; revisions must preserve the Genap archive.
GANJIL_2026[1].slides = [L('https://github.com/irfanradarma/Audit-SI/raw/main/Slides/ganjil2026/02%20-%20IT%20Governance%20Audit.pptx?v=c4061bd60b19','02 – IT Governance Audit',I.file)];
GANJIL_2026[1].lain.push(L('Externals/cobit-2019-core-model-explorer.html','COBIT 2019 Core Model — Interactive Explorer',I.link));
