# Portal Audit SI

Portal materi kuliah: https://audit-si.irfanradarma.my.id

Repository ini adalah situs statis yang dipublikasikan langsung dari root melalui GitHub Pages. Nama dan lokasi berkas publik merupakan URL yang sudah dibagikan kepada mahasiswa; pertahankan saat melakukan pemeliharaan.

## Peta materi dan aplikasi

| Lokasi | Isi |
| --- | --- |
| `index.html` | Halaman utama dan pemilihan semester |
| `semester-ganjil2026.js` | Agenda serta tautan materi Ganjil 2026 |
| `portal-auth*`, `portal-admin*`, `portal-activity*` | Login, pengelolaan pengguna/log, dan bintang pertemuan |
| `portal-assignments*`, `portal-assignment-content.js` | Tombol Tugas setelah login, konteks pribadi, upload laporan, dan monitoring admin |
| `Slides/ganjil2026/` | Slide semester aktif, viewer HTML, dan gambar pendukung |
| `Slides/2026/`, `Slides/` | Materi semester sebelumnya; tautan lama tetap berlaku |
| `Externals/` | PDF, dataset, toolkit, dan COBIT core model explorer |
| `rps-ganjil2026.html`, PDF RPS | Rencana pembelajaran |
| HTML/JSON lain di root | Aplikasi latihan dan materi lama yang memiliki URL tersendiri |
| `vendor/` | Library browser yang disimpan lokal |
| `docs/cisa-domain-1-3-resume-prototype.html` | Prototipe resume CISA Domain 1–3, editor, Excel, gambar, dan preview; belum pengumpulan resmi |
| `portal-resume.js`, `docs/cisa-domain-1-3-resume.html` | Tugas 2 individu di menu Tugas; autosave server, preview, Excel/gambar dan monitoring admin |
| `compiler_uts.py`, `requirements.txt`, notebook, Python di `Externals/` | Alat pemeliharaan lama; bukan proses build situs |

Jurnal mahasiswa adalah aplikasi terpisah di repository `padjoh`, folder tetangga `../supa`, dengan domain https://jurnal.irfanradarma.my.id. Perubahan materi portal tidak perlu build React.

## Menjalankan lokal dan memeriksa perubahan

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

Buka http://127.0.0.1:8080. Konfigurasi autentikasi tetap menunjuk backend yang dikonfigurasi pada portal, sehingga operasi akun/bintang melalui halaman lokal dapat menggunakan layanan yang sama dengan live.

Pengujian browser dengan mock login tersedia di repository tetangga:

```powershell
cd ..\supa
npm ci
npm run test:browser
```

Pengujian tersebut memakai Edge di Windows. Lihat `../supa/tests/README.md` untuk prasyarat. Untuk slide, periksa navigasi, gambar, dan unduhan PPTX; bila mengganti file dengan URL sama, perbarui cache-buster pada tautan yang sesuai.

Menu Tugas: `npm run test:assignments` dari repository `supa`. Materi tugas pertama berada di `Externals/assignments/`; narasi organisasi diambil melalui RPC terautentikasi, tidak dibundel di JavaScript publik. Dokumentasi backend/seed ada di `../supa/docs/portal-assignments.md`.

## Aturan penyimpanan

Jangan memindahkan materi yang sudah dipublikasikan tanpa mempertahankan URL lama. Sumber RPS `.mhtml`, salinan worksheet lokal, kredensial, dan file sementara diabaikan Git. Scan, transkrip, dan rekap nilai mahasiswa tetap dikelola sebagai data lokal pada repository Jurnal, bukan bahan publik portal.

Perapihan Desember 2026 menambahkan peta ini dan memperluas aturan ignore. Semua materi dan file aplikasi portal yang sebelumnya dilacak dipertahankan pada path dan isi yang sama, termasuk slide terbaru.
