# Bahan tugas: Resume CISA Domain 1-3

Status: bahan dan prototipe mandiri untuk ditinjau dosen, dipublikasikan dari repository Audit-SI; belum menjadi tugas resmi di portal dan belum terhubung ke database. Modul Kuis belum dibuat.

## Cakupan

Sumber adalah PDF CISA Review Manual 27th Edition (2019) yang tersedia di repository Audit SI. Skeleton menggunakan judul bab dan subbab bernomor dari daftar isi, tanpa menyalin isi pembahasannya. Domain 1 terdiri atas 11 bab/38 isian, Domain 2 12 bab/44 isian, Domain 3 8 bab/43 isian. Total 31 bab/125 isian. Pengantar, soal latihan, jawaban dan studi kasus buku bukan isian terpisah. Untuk bab tanpa subbab bernomor, bab tersebut menjadi satu isian. Materi pengantar/umum suatu bab dapat dipadukan ke subbab yang paling relevan.

Rancangan dikerjakan individu, karena hasilnya menjadi catatan referensi pribadi saat kuis. Batas 1.000 karakter per subbab adalah batas maksimum, bukan target minimum. Hitung karakter teks yang terlihat, termasuk spasi dan newline, tanpa judul otomatis atau markup HTML. Prototipe menggunakan grapheme Unicode agar emoji/tanda gabungan tidak dihitung sebagai beberapa karakter.

Deadline: 25 Desember 2026 pukul 23.59 WIB; cutoff server yang disarankan `2026-12-25T16:59:59.999Z`.

## Pengalaman yang ditinjau

`cisa-domain-1-3-resume-prototype.html` adalah file HTML mandiri. Memuat skeleton lengkap, pilihan domain, navigasi subbab, pencarian judul, counter, formatting teks, autosave lokal, backup/pemulihan JSON, dan preview seluruh ringkasan per domain dalam satu halaman. Tidak memiliki tombol Submit.

Formatting mencakup bold/italic/underline, font, ukuran/warna huruf, paragraf, perataan, indentasi, bullet dan numbering. Paste dibersihkan dari elemen aktif. Panjang teks diuji sesudah perubahan maupun saat import. Preview menggunakan HTML yang dibersihkan dan tetap mempertahankan formatting dan gambar.

### Excel dan bantuan AI

Tombol Download template Excel menghasilkan workbook mandiri dengan sheet Domain 1, Domain 2, dan Domain 3, total 125 baris subbab. Kolom Kode disimpan sebagai teks; kolom Resume diberi warna input. Isi hanya Resume. Jangan mengubah kode, header, atau nama sheet. Template kosong dan parser Excel disematkan di HTML sehingga download/import tidak membutuhkan internet.

Upload `.xlsx` maksimal 5 MB, dengan batas ukuran ZIP terurai, tanpa macro/tautan eksternal. Validasi memeriksa ketiga sheet, header, kode yang lengkap/tidak duplikat, formula, tipe teks, dan 1.000 karakter per subbab. Bila ada kesalahan, tidak ada perubahan draft. Impor valid menampilkan daftar perubahan dan memerlukan konfirmasi di halaman. Sel kosong dilewati; sel berisi mengganti seluruh isian subbab terkait (teks, format, gambar). Teks dan pergantian baris diimpor; gaya dan gambar workbook tidak diimpor.

Panduan Excel & AI berisi langkah penggunaan dan contoh prompt yang dapat disalin. AI boleh membantu mengisi kolom Resume berdasarkan sumber; mahasiswa harus memeriksa isi terhadap manual, memahami isinya, dan merevisi dengan bahasa sendiri. Hasil akhir `.xlsx`, bukan CSV.

### Gambar dan penyimpanan

PNG, JPG, dan WebP diperbolehkan. Batas memakai MB desimal: 1.000.000 byte per gambar dan 3.000.000 byte total gambar yang masih digunakan di seluruh Domain 1–3, bukan per subbab. Ukuran diperiksa dari byte asli, termasuk saat pemulihan backup; metadata ukuran dari file tidak dipercaya. Tipe/signature dan decoding gambar diperiksa; SVG/URL gambar eksternal tidak diterima. Clipboard dan drag/drop file melewati pemeriksaan yang sama. Gambar maksimal 20 megapiksel untuk membatasi beban decoding.

Klik gambar untuk ukuran 25/50/75/100%, perataan kiri/tengah/kanan, deskripsi alternatif, geser posisi antarblok ke atas/bawah, atau hapus. Menghapus gambar mengembalikan kuota. Gambar tidak dihitung dalam batas karakter teks. Gambar dan tata letaknya muncul dalam preview dan backup JSON.

Dokumen/gambar disimpan di IndexedDB, dengan cache teks sinkron untuk menjaga ketikan terakhir saat reload. Draft `v1` lama dimigrasikan dan backup `v1` tetap bisa dipulihkan; backup baru menggunakan `v2`. Prototipe lokal belum memiliki akun: kuota berlaku bagi satu dokumen resume lokal pada browser ini, belum menjadi kuota server per mahasiswa.

Draft lokal hanya tersedia pada browser/perangkat yang sama. Backup JSON adalah alat prototipe, bukan mekanisme pengumpulan resmi. Jangan membagikan prototipe ini sebagai tugas aktif sebelum integrasi server selesai. Prototipe tidak menerapkan penguncian deadline resmi atau autentikasi mahasiswa.

## Integrasi portal pada tahap berikutnya

- Tugas memiliki target kelas dan deadline. Setiap mahasiswa memiliki dokumen sendiri; tidak mengikuti kelompok tugas governance sebelumnya.
- Autosave menyimpan setiap subbab ke server beserta revisi dan timestamp server. Counter dan sanitasi juga wajib ditegakkan server-side; HTML serta timestamp dari browser tidak dipercaya.
- Kuota gambar harus ditegakkan secara atomik di server per mahasiswa untuk seluruh assignment (1 MB/file, 3 MB total), termasuk jalur upload/backup/impor. Simpan gambar privat dan hanya izinkan pemilik/admin mengaksesnya; bersihkan berkas yang sudah tidak dirujuk.
- Simpan progres/status terkonfirmasi setelah server berhasil. Bila offline/gagal, tampilkan belum tersinkron dan sediakan retry; jangan memberi label sudah dikumpulkan hanya berdasarkan localStorage.
- Debounce autosave dan flush saat berpindah subbab; tangani konflik revisi antar tab dengan jelas tanpa menimpa tulisan diam-diam.
- Simpan versi yang diterima sebelum cutoff. Setelah deadline, server menolak perubahan dan menyediakan snapshot referensi yang dibekukan. Autosave terakhir di server adalah submission, tanpa klik Submit. Isian kosong tetap terlihat sebagai belum diisi; jangan mengarang isi.
- Mahasiswa dapat membaca snapshot sendiri dan admin dapat memeriksa progres/submission per kelas. Preview menggabungkan semua subbab dengan urutan tetap dan tab Domain 1/2/3.
- Modul Kuis nanti membuka snapshot milik peserta yang bersangkutan sebagai panel referensi read-only. Prototipe tidak menjamin pembatasan aplikasi/browser/perangkat lain saat ujian; mekanisme pengawasan kuis akan dibahas terpisah.

## Regenerasi

`python scripts/generators/build-cisa-resume-prototype.py` membaca daftar isi/bookmark PDF sumber, lalu menggabungkannya dengan template HTML di folder generator. Nomor halaman link mengarah ke awal bab dalam PDF, bukan nomor halaman cetak atau selalu awal subbab. Struktur manual edisi ini tidak diklaim sebagai outline ujian CISA terbaru.

Template workbook dibuat oleh `scripts/generators/build-cisa-resume-excel.mjs` dengan paket `@oai/artifact-tool` dari runtime, berdasarkan `tmp/cisa-resume/outline.json` yang dihasilkan generator Python. Hasil berada di `docs/template-resume-cisa-domain-1-3.xlsx`. Sesudah memperbarui workbook, jalankan kembali generator Python untuk menyematkan versi terbaru. Parser browser menggunakan SheetJS yang disimpan pada `vendor/xlsx.full.min.js`; lisensi disertakan di `vendor/xlsx.LICENSE.txt`.

Pengujian browser: `node tests/browser/test-cisa-resume-prototype.cjs` untuk alur dasar dan `node tests/browser/test-cisa-resume-excel-images.cjs` untuk round-trip Excel, konfirmasi/pembatalan, penolakan invalid atomik, kuota gambar lintas domain, posisi/ukuran, reload, backup, preview, dan tampilan mobile.

Tes memerlukan paket `playwright-core` dan `xlsx` serta Microsoft Edge. Pada workspace ini, gunakan dependency jurnal tanpa menyalin aplikasinya: `$env:NODE_PATH=(Resolve-Path ../supa/node_modules).Path`, lalu jalankan kedua tes dari root Audit SI. Untuk generator Python dibutuhkan PyMuPDF. Tidak ada dependency jaringan saat halaman digunakan; HTML menyematkan parser dan template Excel.
