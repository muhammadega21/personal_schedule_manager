# Product Requirements Document (PRD)

## Personal Schedule Manager

| Informasi | Keterangan |
|---|---|
| Nama produk | Personal Schedule Manager (nama kerja) |
| Versi dokumen | 1.0 |
| Tanggal | 30 Desember 2026 |
| Status | Draft dasar untuk pengembangan MVP |
| Platform target | Web application responsive |
| Model penggunaan awal | Aplikasi pribadi berbasis akun; arsitektur disiapkan agar dapat mendukung lebih dari satu pengguna |
| Bahasa utama | Bahasa Indonesia |
| Zona waktu awal | `Asia/Jakarta` (dapat diubah pengguna) |
| Strategi rescheduling | Semi-otomatis: sistem memberi rekomendasi, pengguna menyetujui |
| Input aktivitas | Manual dan AI Natural Language Input |
| Task enforcement | Moderate |

> **Catatan:** Personal Schedule Manager merupakan nama kerja. Nama produk, identitas visual, penyedia LLM, domain, dan layanan hosting belum ditetapkan dalam PRD ini.

---

# 1. Ringkasan Produk

Personal Schedule Manager adalah aplikasi pengelolaan jadwal pribadi berbasis web yang membantu pengguna merencanakan, menjalankan, dan menyesuaikan aktivitas sehari-hari. Aplikasi menyediakan input aktivitas manual dan berbasis bahasa alami (AI Activity Input), template aktivitas berulang, kalender, pengingat bertahap, pemantauan pelaksanaan aktivitas, serta rekomendasi penjadwalan ulang ketika terjadi perubahan.

Berbeda dari To-Do List biasa yang terutama berfungsi mencatat pekerjaan, Personal Schedule Manager berfokus pada hubungan antara **aktivitas, waktu, prioritas, fleksibilitas, dan kondisi aktual pengguna**. Sistem harus membantu pengguna menghadapi perubahan yang umum terjadi, seperti kegiatan mendadak, aktivitas yang berlangsung lebih lama, atau pekerjaan yang belum sempat dilakukan.

AI digunakan untuk memahami maksud pengguna dan mengubah kalimat sehari-hari menjadi data aktivitas terstruktur. AI bukan pengambil keputusan akhir untuk penjadwalan. Pemeriksaan konflik, pencarian slot waktu, dan penerapan perubahan dilakukan oleh Scheduling Engine berdasarkan aturan yang dapat diuji. Setiap rekomendasi perubahan jadwal harus ditampilkan kepada pengguna dan tidak diterapkan sebelum disetujui.

## 1.1 Pernyataan Nilai Produk

**Plan smarter, adapt better.** Pengguna dapat merencanakan aktivitas dengan cepat, sementara sistem membantu menyesuaikan rencana ketika hari berjalan tidak sesuai perkiraan.

## 1.2 Masalah yang Diselesaikan

1. Pengguna harus menginput aktivitas yang berulang secara manual setiap hari.
2. Aktivitas yang telah dijadwalkan sering tidak terlaksana karena kegiatan mendadak, keterlambatan, atau kurangnya motivasi.
3. Durasi aktivitas aktual dapat melebihi durasi yang direncanakan dan mengganggu aktivitas berikutnya.
4. Aktivitas mendadak dapat menimbulkan benturan jadwal dan memaksa pengguna mengatur ulang beberapa aktivitas.
5. Pengingat sederhana belum cukup membantu pengguna memulai aktivitas tepat waktu.
6. Pengguna membutuhkan akses melalui browser desktop maupun browser ponsel dengan tampilan yang nyaman.

## 1.3 Solusi Utama

- Memasukkan aktivitas melalui teks biasa berbahasa Indonesia.
- Menyimpan template aktivitas harian atau mingguan.
- Menghasilkan occurrence/jadwal aktual dari aktivitas dan template.
- Mendeteksi konflik waktu dan mencari alternatif slot.
- Menampilkan rekomendasi rescheduling yang dapat diedit, diterima, atau ditolak.
- Memberikan pengingat bertahap dan pilihan tindakan yang jelas.
- Mencatat status serta waktu aktual aktivitas untuk evaluasi.

---

# 2. Visi, Tujuan, dan Prinsip Produk

## 2.1 Visi

Membantu pengguna mengelola waktu dan aktivitas secara realistis melalui sistem penjadwalan yang fleksibel, adaptif, dan tetap berada di bawah kendali pengguna.

## 2.2 Tujuan Produk

1. Mengurangi waktu dan langkah yang diperlukan untuk memasukkan aktivitas.
2. Mengurangi pekerjaan manual ketika jadwal berubah.
3. Membantu pengguna menemukan waktu pengganti untuk aktivitas yang tertunda.
4. Meningkatkan kesadaran pengguna terhadap aktivitas yang sedang, telah, atau belum dilakukan.
5. Membantu pengguna membentuk jadwal harian yang lebih realistis dengan memperhitungkan prioritas, durasi, dan jeda.
6. Menyediakan pengalaman web yang responsif untuk desktop dan ponsel.

## 2.3 Bukan Tujuan Produk

Pada versi MVP, produk **tidak** bertujuan untuk:

- Menggantikan kalender profesional atau sistem manajemen proyek tim.
- Mengunci perangkat atau memaksa pengguna secara teknis agar bekerja.
- Mengubah jadwal tetap secara otomatis tanpa persetujuan.
- Menjadi asisten percakapan umum untuk seluruh topik.
- Mengoptimalkan jadwal menggunakan machine learning atau prediksi kebiasaan yang kompleks.
- Menyediakan aplikasi Android/iOS native atau aplikasi desktop khusus.
- Menyinkronkan seluruh data dengan Google Calendar pada MVP.

## 2.4 Prinsip Produk

| Prinsip | Penerapan |
|---|---|
| User-controlled | Pengguna menyetujui perubahan jadwal sebelum diterapkan. |
| Flexible | Aktivitas fleksibel dapat direkomendasikan untuk dipindahkan. |
| Realistic | Sistem memperhitungkan jam aktif, jeda, durasi, dan waktu kosong. |
| Explainable | Rekomendasi menyertakan alasan perubahan. |
| Reliable | Jadwal lama tetap aman jika rekomendasi ditolak atau gagal diterapkan. |
| Privacy-aware | Data pribadi hanya dikirim ke layanan AI jika dibutuhkan untuk interpretasi. |
| Consistent | AI menafsirkan bahasa; backend memvalidasi dan menjalankan aturan sistem. |

---

# 3. Target Pengguna dan Kebutuhan

## 3.1 Target Pengguna Utama

Pengguna individu yang memiliki beragam aktivitas harian, seperti kuliah, pekerjaan, belajar mandiri, mengerjakan tugas, olahraga, istirahat, dan kegiatan pribadi. Jadwal pengguna dapat berubah dan sebagian aktivitas memiliki waktu tetap, sedangkan aktivitas lainnya dapat dipindahkan.

## 3.2 Persona Awal

**Persona: Pengguna dengan jadwal harian yang berubah-ubah**

- Menggunakan laptop dan ponsel untuk mengakses aplikasi.
- Memiliki aktivitas tetap seperti kuliah atau janji temu.
- Memiliki aktivitas fleksibel seperti belajar programming, membaca, atau olahraga.
- Ingin memasukkan aktivitas dengan cepat tanpa mengisi banyak kolom.
- Membutuhkan pengingat untuk memulai aktivitas.
- Tidak ingin seluruh jadwal berubah secara otomatis tanpa persetujuan.

Persona ini merupakan gambaran target awal, bukan pembatas produk untuk satu jenis pekerjaan atau pendidikan.

## 3.3 Jobs to Be Done

- Ketika ingin mencatat kegiatan, saya ingin cukup mengetik kalimat biasa agar aktivitas dapat dimasukkan dengan cepat.
- Ketika saya memiliki kegiatan berulang, saya ingin membuat template agar tidak perlu memasukkannya satu per satu setiap hari.
- Ketika suatu kegiatan berlangsung lebih lama, saya ingin mengetahui aktivitas mana yang terdampak dan mendapatkan pilihan penyesuaian.
- Ketika saya melewatkan aktivitas, saya ingin mendapatkan pilihan waktu pengganti yang masuk akal.
- Ketika waktu aktivitas dimulai, saya ingin menerima pengingat dan dapat menyatakan apakah saya mulai, menunda, atau melewatinya.
- Ketika saya membuka aplikasi dari ponsel, saya ingin dapat melihat dan mengelola jadwal tanpa kesulitan.

---

# 4. Ruang Lingkup Produk

## 4.1 Ruang Lingkup MVP

| Modul | Ruang lingkup MVP | Prioritas |
|---|---|---|
| Authentication | Registrasi, login, logout, dan pengamanan data per pengguna | P0 |
| User Preferences | Zona waktu, jam aktif, buffer time, dan preferensi dasar | P0 |
| Activity Management | CRUD aktivitas, kategori, prioritas, durasi, dan fleksibilitas | P0 |
| Schedule Templates | Aktivitas berulang berdasarkan hari dan rentang tanggal | P0 |
| Calendar & Daily Schedule | Tampilan harian dan mingguan | P0 |
| AI Activity Input | Interpretasi bahasa alami, validasi, preview, konfirmasi | P0 |
| Scheduling Engine | Penempatan aktivitas fleksibel dan deteksi konflik | P0 |
| Smart Rescheduler | Rekomendasi perubahan jadwal; persetujuan pengguna | P0 |
| Activity Tracking | Status dan waktu aktual aktivitas | P0 |
| Reminder | In-app reminder dan Web Push pada browser/perangkat yang mendukung | P0 |
| Productivity Summary | Ringkasan sederhana aktivitas selesai/tertunda/terlewat | P1 |

**P0** berarti wajib untuk MVP. **P1** berarti dapat diselesaikan setelah alur inti P0 stabil, tetapi masih menjadi bagian dari rilis awal jika waktu memungkinkan.

## 4.2 Di Luar Ruang Lingkup MVP

- Aplikasi Android atau iOS native.
- Aplikasi desktop melalui Electron atau Tauri.
- Instalasi PWA sebagai target rilis tersendiri (struktur web dapat disiapkan agar mudah ditambahkan kemudian).
- Sinkronisasi dua arah dengan Google Calendar atau Outlook.
- AI yang mempelajari kebiasaan pengguna secara otomatis.
- Prediksi durasi aktivitas berdasarkan machine learning.
- Kolaborasi, pembagian jadwal, dan manajemen tim.
- Integrasi WhatsApp, Telegram, atau email untuk notifikasi.
- Pemblokiran aplikasi atau penguncian perangkat sebagai bentuk enforcement.
- Chatbot umum yang dapat melakukan semua perubahan sistem melalui percakapan bebas.

---

# 5. Konsep dan Aturan Aktivitas

Agar istilah prioritas, kategori, dan fleksibilitas tidak tercampur, aplikasi menggunakan tiga atribut yang terpisah.

## 5.1 Kategori Aktivitas

Kategori menjelaskan jenis kegiatan, bukan tingkat kepentingannya. Contoh kategori awal:

- Akademik
- Pekerjaan
- Learning / Pengembangan Diri
- Kesehatan / Olahraga
- Personal
- Istirahat
- Hiburan
- Lainnya

Pengguna dapat menambah, mengubah, atau menghapus kategori sendiri. Kategori bawaan dapat disediakan saat onboarding.

## 5.2 Prioritas Aktivitas

| Nilai | Makna | Contoh |
|---|---|---|
| `critical` | Memiliki konsekuensi atau waktu yang harus dipenuhi; tidak boleh dipindah sembarangan | Kuliah, janji temu, deadline hari ini |
| `important` | Penting untuk tujuan pengguna, tetapi masih dapat dijadwalkan ulang | Belajar programming, mengerjakan skripsi |
| `normal` | Aktivitas rutin yang dapat disesuaikan | Membaca, beres-beres |
| `optional` | Tidak wajib dan boleh dilewati | Menonton film, aktivitas hiburan |

Prioritas tidak otomatis menentukan apakah aktivitas memiliki waktu tetap. Aktivitas Critical dapat memiliki waktu tetap atau fleksibel, sesuai pengaturan pengguna.

## 5.3 Fleksibilitas Penjadwalan

| Nilai | Makna | Aturan |
|---|---|---|
| `fixed` | Waktu tidak boleh digeser oleh rescheduler | Sistem hanya memberi peringatan konflik; pengguna harus mengubahnya sendiri |
| `flexible` | Waktu dapat direkomendasikan untuk dipindahkan | Sistem boleh mencari slot pengganti dan meminta persetujuan |

## 5.4 Jenis Aktivitas

- **One-time:** dilakukan satu kali pada tanggal tertentu.
- **Recurring:** berulang sesuai aturan hari/periode tertentu.
- **Unscheduled/flexible task:** sudah dicatat tetapi belum mempunyai waktu mulai; dapat ditempatkan melalui Schedule Generator.

## 5.5 Entitas Aktivitas dan Jadwal

Aplikasi harus membedakan:

- **Task:** definisi/master aktivitas, misalnya “Belajar React.js”.
- **Schedule Template:** pola aktivitas berulang, misalnya setiap Senin–Jumat.
- **Schedule Occurrence:** kejadian aktivitas pada tanggal tertentu, misalnya “Belajar React.js pada 30 Desember pukul 19.00–20.00”.
- **Activity Log:** catatan pelaksanaan aktual, misalnya mulai 19.10 dan selesai 20.15.

Pemisahan ini diperlukan agar perubahan pada satu tanggal tidak mengubah seluruh jadwal berulang.

---

# 6. Kebutuhan Fungsional

## FR-01 — Autentikasi dan Kepemilikan Data

**Deskripsi:** Pengguna dapat membuat akun dan mengakses data miliknya sendiri.

**Kebutuhan:**
- Sistem menyediakan registrasi, login, dan logout.
- Setiap data aktivitas, preferensi, dan jadwal terhubung ke pengguna pemilik.
- Pengguna tidak dapat membaca atau mengubah data pengguna lain.
- Sistem menyediakan mekanisme penghapusan akun/data sesuai kebijakan produk.

**Acceptance Criteria:**
- Pengguna yang belum login tidak dapat membuka halaman privat.
- Request untuk data milik pengguna lain ditolak.
- Logout mengakhiri sesi pengguna.

## FR-02 — Preferensi Pengguna

**Deskripsi:** Pengguna mengatur batasan dasar penjadwalan.

**Data minimum:**
- Zona waktu.
- Jam aktif harian.
- Hari aktif.
- Default buffer time antaraktivitas.
- Preferensi jam produktif (opsional untuk MVP).
- Pengaturan pengingat.

**Acceptance Criteria:**
- Zona waktu dapat diubah.
- Jadwal ditampilkan sesuai zona waktu pengguna.
- Schedule Generator tidak menempatkan aktivitas di luar jam aktif kecuali pengguna mengizinkan.

## FR-03 — Manajemen Aktivitas

**Deskripsi:** Pengguna dapat mengelola master aktivitas.

**Data minimum:**
- Judul aktivitas (wajib).
- Deskripsi/catatan (opsional).
- Kategori.
- Prioritas.
- Estimasi durasi.
- Fleksibilitas (`fixed` atau `flexible`).
- Deadline (opsional).
- Status aktif/arsip.

**Acceptance Criteria:**
- Pengguna dapat menambah, melihat, mengubah, dan mengarsipkan aktivitas.
- Judul tidak boleh kosong.
- Durasi harus berupa bilangan positif dan berada dalam batas yang ditentukan produk.
- Perubahan master task tidak boleh diam-diam mengubah occurrence yang sudah selesai.

## FR-04 — Schedule Template dan Aktivitas Berulang

**Deskripsi:** Pengguna menyimpan aturan aktivitas berulang.

**Kebutuhan:**
- Pengguna dapat memilih hari berulang.
- Pengguna dapat menentukan waktu dan durasi.
- Template dapat memiliki tanggal mulai dan tanggal akhir.
- Sistem menghasilkan occurrence untuk tanggal yang relevan.
- Perubahan template berlaku untuk occurrence mendatang yang belum dikunci, bukan mengubah riwayat.

**Acceptance Criteria:**
- Template Senin–Jumat menghasilkan occurrence pada hari yang dipilih.
- Tidak terjadi occurrence ganda untuk task, template, dan tanggal yang sama.
- Pengguna dapat menonaktifkan template tanpa menghapus riwayat occurrence.

## FR-05 — Kalender dan Daily Schedule

**Deskripsi:** Pengguna melihat aktivitas berdasarkan waktu.

**Kebutuhan:**
- Tampilan harian berupa timeline.
- Tampilan mingguan untuk melihat distribusi aktivitas.
- Pengguna dapat berpindah tanggal/minggu.
- Aktivitas menampilkan waktu, judul, kategori, prioritas, dan status.
- Pengguna dapat membuka detail dan mengubah aktivitas.

**Acceptance Criteria:**
- Aktivitas ditampilkan berdasarkan waktu mulai.
- Aktivitas yang bertabrakan ditandai dengan jelas.
- Tampilan tetap dapat digunakan pada lebar layar ponsel.

## FR-06 — AI Activity Input

**Deskripsi:** Pengguna memasukkan satu atau beberapa aktivitas menggunakan bahasa alami.

**Contoh input:**
- “Besok kuliah dari jam 8 sampai 12.”
- “Setiap Senin sampai Jumat belajar programming selama satu jam.”
- “Hari ini jam 4 sore olahraga selama 45 menit.”
- “Besok kerjakan skripsi dua jam dan baca buku 30 menit.”

**Kebutuhan:**
- AI mengekstrak judul, tanggal, waktu/durasi, recurrence, kategori, prioritas, dan fleksibilitas jika dinyatakan.
- Sistem memberikan tanggal acuan dan zona waktu ke proses interpretasi.
- Sistem memvalidasi output AI di backend.
- Jika informasi penting tidak jelas, sistem meminta klarifikasi.
- Hasil interpretasi ditampilkan sebagai draft yang dapat diedit.
- Pengguna harus menyetujui sebelum data aktivitas/jadwal disimpan.
- Pengguna dapat membatalkan draft.
- Jika input berisi beberapa aktivitas, setiap aktivitas dapat diedit atau dihapus dari draft sebelum disimpan.

**Acceptance Criteria:**
- AI tidak mengarang jam atau tanggal ketika informasi tidak tersedia.
- Tanggal relatif seperti “besok” dihitung dari tanggal dan zona waktu saat request dibuat.
- Output yang tidak sesuai schema ditolak atau diminta diproses ulang dengan batas percobaan.
- Konflik ditampilkan sebelum penyimpanan atau disampaikan sebagai peringatan yang jelas.
- Tidak ada aktivitas yang tersimpan sebelum pengguna menekan konfirmasi.

Detail interaksi tersedia pada Bagian 8.

## FR-07 — Scheduling Engine

**Deskripsi:** Sistem menyusun aktivitas fleksibel berdasarkan aturan dan ketersediaan waktu.

**Aturan:**
- Aktivitas Fixed menjadi blok waktu yang tidak dapat ditempati aktivitas lain.
- Aktivitas Completed dan In Progress tidak boleh dipindahkan otomatis.
- Aktivitas Flexible dapat ditempatkan atau direkomendasikan untuk dipindahkan.
- Sistem menghormati jam aktif, deadline, durasi, buffer time, dan preferensi pengguna.
- Sistem tidak membuat jadwal yang saling bertabrakan.
- Jika tidak ada slot yang memenuhi batasan, sistem menyatakan tidak ada slot yang sesuai.

**Acceptance Criteria:**
- Algoritma tidak menghasilkan overlap untuk aktivitas yang membutuhkan slot eksklusif.
- Aktivitas Fixed tidak dipindahkan oleh sistem.
- Jadwal yang tidak dapat ditempatkan ditandai sebagai belum terjadwalkan, bukan dipaksakan ke slot yang tidak valid.

## FR-08 — Smart Rescheduler

**Deskripsi:** Sistem menganalisis perubahan dan memberikan usulan penyesuaian jadwal.

**Pemicu:**
- Pengguna memperpanjang waktu selesai aktivitas.
- Pengguna menambahkan aktivitas baru yang bertabrakan.
- Pengguna menandai aktivitas sebagai tidak terlaksana/tertunda.
- Pengguna meminta pencarian waktu pengganti.

**Kebutuhan:**
- Sistem mendeteksi occurrence yang terdampak.
- Sistem mencari kandidat slot alternatif.
- Sistem membuat proposal berisi jadwal lama, jadwal baru, dan alasan.
- Pengguna dapat menerima, mengedit, atau menolak proposal.
- Proposal yang ditolak tidak mengubah jadwal aktif.
- Proposal yang diterima diterapkan dalam satu transaksi database.
- Riwayat perubahan dicatat.

**Acceptance Criteria:**
- Jadwal tidak berubah sebelum persetujuan.
- Jika penerapan perubahan gagal, seluruh perubahan dalam proposal dibatalkan.
- Aktivitas Fixed, Completed, dan In Progress tidak dipindahkan otomatis.
- Pengguna dapat melihat dampak perubahan sebelum menyetujui.

## FR-09 — Activity Tracking

**Deskripsi:** Pengguna mencatat pelaksanaan aktivitas.

**Status occurrence:**
- `scheduled`
- `in_progress`
- `completed`
- `postponed`
- `skipped`

`overdue` dihitung sebagai kondisi turunan ketika waktu yang direncanakan telah berlalu dan aktivitas belum diselesaikan atau diberi status lain.

**Kebutuhan:**
- Pengguna dapat memulai aktivitas.
- Pengguna dapat menyelesaikan aktivitas.
- Pengguna dapat mencatat waktu aktual mulai dan selesai.
- Pengguna dapat menunda atau melewati aktivitas dengan alasan opsional.
- Aktivitas yang belum direspons tetap tercatat sebagai belum selesai; sistem tidak otomatis menganggapnya selesai atau gagal.

## FR-10 — Reminder dan Task Enforcement Moderate

**Deskripsi:** Sistem mengingatkan pengguna sebelum dan ketika aktivitas dimulai.

**Default awal yang dapat dikonfigurasi:**
- 15 menit sebelum waktu mulai: pengingat persiapan.
- Saat waktu mulai: pengingat mulai aktivitas.
- 5 menit setelah waktu mulai jika belum dimulai: pengingat lanjutan.
- 15 menit setelah waktu mulai jika belum ada respons: permintaan konfirmasi status.

**Pilihan tindakan:**
- Mulai sekarang.
- Tunda 10 menit.
- Jadwalkan ulang.
- Lewati dengan alasan.

**Batasan:**
- Maksimal tiga notifikasi pengingat otomatis per occurrence pada konfigurasi awal, tidak termasuk notifikasi konfirmasi perubahan.
- Sistem tidak mengunci browser/perangkat.
- Sistem tidak mengubah status menjadi `completed` atau `skipped` hanya karena notifikasi tidak direspons.
- Web Push hanya tersedia jika pengguna memberikan izin dan browser/perangkat mendukungnya.
- Saat aplikasi dibuka kembali, sistem memeriksa reminder dan aktivitas yang tertinggal.

## FR-11 — Productivity Summary

**Deskripsi:** Menampilkan ringkasan sederhana aktivitas.

**Data awal:**
- Jumlah aktivitas selesai.
- Jumlah aktivitas tertunda.
- Jumlah aktivitas dilewati.
- Rasio penyelesaian aktivitas.
- Total durasi aktual jika tersedia.

Rasio penyelesaian harus menjelaskan denominator yang digunakan. Aktivitas yang dibatalkan oleh pengguna sebelum waktu pelaksanaan tidak dihitung sebagai aktivitas gagal.

---

# 7.1 Aturan Bisnis Penjadwalan

## Hard Constraints (wajib dipenuhi)

1. Dua aktivitas yang membutuhkan waktu eksklusif tidak boleh overlap.
2. Aktivitas Fixed tidak boleh digeser oleh algoritma.
3. Aktivitas Completed tidak boleh dipindahkan.
4. Aktivitas In Progress tidak boleh dipindahkan sampai pengguna menyelesaikan atau menghentikannya.
5. Aktivitas harus berada dalam jam aktif, kecuali pengguna mengizinkan pengecualian.
6. Durasi slot harus mencukupi durasi aktivitas.
7. Perubahan jadwal aktif hanya diterapkan setelah persetujuan pengguna.

## Soft Constraints (dioptimalkan)

1. Mendekatkan jadwal baru dengan waktu yang disukai pengguna.
2. Meminimalkan jumlah aktivitas yang ikut bergeser.
3. Mengutamakan aktivitas dengan prioritas lebih tinggi.
4. Memperhatikan deadline terdekat.
5. Menjaga buffer time.
6. Menghindari penumpukan aktivitas berat tanpa jeda.

## Urutan Penempatan Awal

1. Masukkan occurrence Fixed terlebih dahulu.
2. Periksa dan tandai konflik pada jadwal Fixed jika memang terjadi.
3. Tempatkan aktivitas Critical yang fleksibel berdasarkan deadline dan slot yang tersedia.
4. Tempatkan aktivitas Important.
5. Tempatkan aktivitas Normal.
6. Tempatkan aktivitas Optional jika masih tersedia waktu.
7. Sisakan buffer time sesuai preferensi pengguna.

Prioritas hanya salah satu faktor. Sistem tidak boleh menggeser aktivitas hanya karena prioritasnya lebih rendah jika pemindahan akan melanggar deadline, batasan, atau preferensi yang ditetapkan pengguna.

## Perilaku ketika tidak ada slot

Jika tidak tersedia slot yang valid, sistem harus:
- Menyatakan bahwa slot yang sesuai belum ditemukan.
- Menampilkan batasan yang menyebabkan kegagalan, misalnya durasi tidak cukup atau jam aktif telah penuh.
- Menawarkan pilihan yang aman, seperti memperpanjang rentang tanggal pencarian, mengubah durasi, atau mengubah preferensi.
- Tidak memindahkan aktivitas Fixed atau Completed secara otomatis.

---

# 8. Rancangan Interaksi AI Activity Input

Bagian ini menjadi spesifikasi utama untuk interaksi input aktivitas berbasis AI.

## 8.1 Tujuan

Mengurangi langkah input aktivitas dan mengurangi kesalahan pencatatan dengan mengubah bahasa sehari-hari menjadi draft aktivitas terstruktur yang dapat diperiksa pengguna.

## 8.2 Batas Tanggung Jawab AI

AI bertanggung jawab untuk:
- Mengenali maksud input.
- Mengekstrak informasi yang dinyatakan pengguna.
- Mengidentifikasi tanggal/waktu relatif berdasarkan konteks yang diberikan.
- Menandai informasi yang belum jelas.
- Menghasilkan output sesuai schema.

Backend bertanggung jawab untuk:
- Memvalidasi schema dan nilai.
- Memastikan tanggal dan waktu masuk akal.
- Memeriksa kategori/prioritas/fleksibilitas yang diizinkan.
- Memeriksa jadwal yang bertabrakan.
- Menghitung kandidat slot jika dibutuhkan.
- Menyimpan data setelah persetujuan.

AI tidak boleh:
- Mengarang jam mulai ketika pengguna tidak menyebutkan jam dan tidak meminta sistem menjadwalkannya.
- Menganggap aktivitas pasti selesai.
- Menimpa aktivitas lama tanpa konfirmasi.
- Menyetujui proposal rescheduling atas nama pengguna.
- Mengabaikan konflik yang disampaikan backend.

## 8.3 Titik Masuk Input

MVP menyediakan:
- Kolom Quick Add pada Dashboard.
- Halaman/area AI Activity Input yang dapat diakses dari navigasi.

Placeholder contoh: **“Contoh: Besok belajar React selama 1 jam setelah kuliah.”**

## 8.4 Alur Interaksi

1. Pengguna mengetik kalimat.
2. Frontend mengirim teks, tanggal/waktu saat request, zona waktu, bahasa, dan preferensi relevan ke backend.
3. Backend memanggil layanan LLM dengan schema output yang ditentukan.
4. Backend memvalidasi hasil AI.
5. Jika informasi wajib kurang atau ambigu, sistem menampilkan pertanyaan klarifikasi.
6. Jika data cukup, backend memeriksa konflik dan menyusun preview.
7. Frontend menampilkan draft yang dapat diedit.
8. Pengguna mengonfirmasi atau membatalkan.
9. Setelah konfirmasi, backend menyimpan task, template/occurrence yang diperlukan, dan reminder dalam transaksi.
10. Sistem menampilkan hasil penyimpanan dan memperbarui kalender.

## 8.5 Data yang Diekstrak

| Field | Wajib? | Aturan |
|---|---|---|
| `title` | Ya | Nama aktivitas yang jelas |
| `date` | Kondisional | Wajib untuk one-time scheduled activity; dapat berupa tanggal mulai recurrence |
| `start_time` | Tidak selalu | Wajib jika pengguna meminta waktu tetap atau menyatakan rentang waktu |
| `end_time` | Tidak | Dapat dihitung dari start time + duration |
| `duration_minutes` | Kondisional | Diperlukan untuk mencari slot atau membuat occurrence berdurasi |
| `priority` | Tidak | Default `normal`; tampilkan sebagai nilai default yang dapat diubah |
| `category` | Tidak | Default `Lainnya` atau tidak dikategorikan |
| `flexibility` | Tidak | Default `flexible`, kecuali bahasa pengguna menunjukkan janji/waktu yang harus tetap |
| `recurrence` | Tidak | Diisi hanya jika pola pengulangan disebut dengan jelas |
| `deadline` | Tidak | Diisi jika disebutkan |
| `notes` | Tidak | Catatan tambahan |

Jika pengguna hanya menyatakan nama aktivitas tanpa tanggal, sistem meminta tanggal atau memberi pilihan menyimpan sebagai unscheduled task. Jika durasi tidak diketahui tetapi aktivitas memiliki waktu mulai dan selesai, durasi dihitung. Jika pengguna hanya menyebut aktivitas dan durasi tanpa jam, sistem dapat menyimpan aktivitas sebagai fleksibel/unscheduled untuk dijadwalkan kemudian.

## 8.6 Format Structured Output

Contoh struktur internal yang diharapkan dari AI:

```json
{
  "intent": "create_activities",
  "activities": [
    {
      "title": "Belajar React.js",
      "date": "2026-12-31",
      "start_time": null,
      "end_time": null,
      "duration_minutes": 60,
      "priority": "important",
      "category_name": "Learning",
      "flexibility": "flexible",
      "recurrence": null,
      "deadline": null,
      "notes": null,
      "missing_fields": []
    }
  ],
  "clarification_required": false,
  "clarification_questions": []
}
```

Contoh tersebut hanya ilustrasi. Backend tetap harus memvalidasi setiap field dan tidak mempercayai output model secara langsung.

## 8.7 Aturan Klarifikasi

Sistem meminta klarifikasi ketika:
- Judul aktivitas tidak dapat diidentifikasi.
- Tanggal relatif tidak dapat ditentukan dari konteks.
- Pengguna meminta penjadwalan pada waktu tertentu tetapi waktu tidak jelas.
- Durasi dan rentang waktu tidak cukup untuk menentukan slot.
- Frasa memiliki lebih dari satu interpretasi yang berdampak pada jadwal.

Sistem tidak perlu bertanya untuk setiap field opsional. Nilai default dapat digunakan selama ditampilkan pada preview dan dapat diedit.

**Contoh:**

Input: “Besok saya ingin belajar programming.”

Respons: “Berapa lama kamu ingin belajar programming? Kamu juga bisa menyimpannya sebagai aktivitas fleksibel tanpa menentukan jam sekarang.”

Input: “Besok kuliah pagi.”

Respons: “Jam berapa kuliah dimulai dan selesai?”

## 8.8 Validasi Backend

Validasi minimum:
- Judul tidak kosong.
- Tanggal valid dan dapat ditafsirkan dalam zona waktu pengguna.
- Waktu mulai lebih awal daripada waktu selesai.
- Durasi lebih besar dari nol dan berada dalam batas produk.
- Enum priority dan flexibility termasuk nilai yang diizinkan.
- Recurrence memiliki aturan yang valid.
- Tanggal akhir recurrence tidak lebih awal dari tanggal mulai.
- Aktivitas yang sudah lewat harus meminta konfirmasi atau diperlakukan sebagai catatan, bukan diam-diam dijadwalkan pada masa lalu.
- Semua referensi kategori harus dimiliki pengguna atau merupakan kategori sistem.
- Konflik jadwal diperiksa kembali sebelum penyimpanan.

## 8.9 Draft dan Preview Konfirmasi

Setelah validasi, sistem menampilkan:
- Judul aktivitas.
- Tanggal.
- Waktu mulai dan selesai, atau label “Belum dijadwalkan”.
- Durasi.
- Kategori.
- Prioritas.
- Fleksibilitas.
- Pola pengulangan jika ada.
- Peringatan konflik atau informasi yang perlu diperhatikan.

Pengguna dapat:
- Mengedit tiap field.
- Menghapus satu aktivitas dari draft.
- Membatalkan seluruh draft.
- Menyimpan semua aktivitas yang valid.

Untuk input berisi beberapa aktivitas, penyimpanan menggunakan transaksi agar sistem tidak menyimpan sebagian data secara tidak sengaja. Jika produk kelak mendukung penyimpanan parsial, pilihan itu harus ditampilkan secara eksplisit.

## 8.10 Penanganan Konflik pada AI Input

Jika draft memiliki waktu yang bertabrakan dengan jadwal aktif:
- Sistem tidak langsung menggeser aktivitas lama.
- Sistem menandai konflik pada preview.
- Pengguna dapat mengubah waktu, menyimpan sebagai unscheduled task, atau meminta rekomendasi rescheduling.
- Jika pengguna meminta rekomendasi, Smart Rescheduler membuat proposal terpisah.

## 8.11 Penyimpanan dan Audit

Setelah pengguna mengonfirmasi:
- Master task dibuat atau dipakai ulang sesuai aturan duplikasi yang jelas.
- Recurring activity membuat schedule template dan occurrence sesuai horizon pembuatan jadwal.
- One-time activity membuat occurrence.
- Reminder dibuat untuk occurrence yang memiliki waktu mulai.
- Riwayat sumber input disimpan seperlunya untuk troubleshooting, dengan perlindungan data.
- Hasil interpretasi yang belum dikonfirmasi tidak menjadi jadwal aktif.

## 8.12 Kondisi Gagal

| Kondisi | Respons sistem |
|---|---|
| Layanan AI tidak tersedia | Tampilkan pesan gagal dan sediakan input manual |
| Output AI tidak valid | Validasi ulang terbatas; jika tetap gagal, minta pengguna mengisi manual |
| Informasi ambigu | Tanyakan klarifikasi |
| Konflik jadwal | Tampilkan konflik dan pilihan tindakan |
| Gagal menyimpan | Pertahankan draft di layar dan tawarkan coba lagi |
| Pengguna membatalkan | Jangan membuat task, occurrence, atau reminder aktif |

---

# 9. Rancangan Smart Rescheduler

## 9.1 Pemicu Rescheduling

- Aktivitas aktual selesai lebih lambat dari jadwal.
- Pengguna menambahkan aktivitas baru yang menimbulkan konflik.
- Pengguna menandai aktivitas sebagai postponed atau meminta waktu pengganti.
- Pengguna mengubah waktu aktivitas Fixed secara manual sehingga aktivitas lain terdampak.

## 9.2 Alur Rescheduler

1. Terima perubahan dari pengguna.
2. Identifikasi occurrence yang terdampak.
3. Kecualikan occurrence yang tidak boleh dipindahkan.
4. Bentuk rentang waktu pencarian.
5. Cari slot yang memenuhi hard constraints.
6. Beri skor kandidat berdasarkan soft constraints.
7. Buat satu atau beberapa alternatif.
8. Tampilkan jadwal sebelum dan sesudah beserta alasan.
9. Tunggu tindakan pengguna.
10. Jika disetujui, validasi ulang konflik dan terapkan dalam transaksi.
11. Simpan schedule history dan sesuaikan reminder.

## 9.3 Skor Kandidat Slot

MVP menggunakan rule-based scoring, bukan machine learning. Faktor penilaian:
- Prioritas aktivitas.
- Deadline.
- Kedekatan dengan waktu yang direncanakan sebelumnya.
- Preferensi waktu pengguna.
- Kecukupan durasi.
- Buffer time dan jam aktif.
- Jumlah aktivitas lain yang perlu digeser.

Hard constraints harus disaring lebih dahulu. Skor hanya digunakan untuk mengurutkan kandidat yang sudah valid.

## 9.4 Contoh Rekomendasi

Perubahan: kegiatan kampus yang semula dijadwalkan sampai pukul 12.00 ternyata selesai pukul 13.30.

Sistem dapat menyarankan:
- Belajar programming dipindahkan dari 13.00–14.00 menjadi 14.00–15.00.
- Aktivitas lain tetap jika tidak terkena konflik.
- Jika tidak ada slot yang cukup, aktivitas ditawarkan untuk dijadwalkan pada hari berikutnya.

Contoh ini bukan aturan mutlak; hasil sesungguhnya bergantung pada ketersediaan slot dan preferensi pengguna.

## 9.5 Persetujuan dan Konsistensi

- Proposal memiliki status `pending`, `approved`, `rejected`, atau `expired`.
- Saat proposal dibuat, simpan versi/waktu jadwal awal yang menjadi dasar rekomendasi.
- Saat pengguna menyetujui, backend memeriksa ulang apakah jadwal berubah sejak proposal dibuat.
- Jika berubah, proposal harus dihitung ulang atau ditampilkan sebagai sudah kedaluwarsa.
- Penerapan banyak perubahan dilakukan dalam satu transaksi database.
- Reminder lama yang terdampak dibatalkan/dijadwalkan ulang secara konsisten.

---

# 10. Model Data Konseptual

Model berikut adalah entitas konseptual. Detail kolom, tipe data, index, constraint, dan relasi final akan ditetapkan dalam dokumen Database Design sebelum implementasi.

| Entitas | Fungsi | Field penting (konseptual) |
|---|---|---|
| `users` | Akun pengguna | id, name, email, password_hash, created_at |
| `user_preferences` | Preferensi penjadwalan | user_id, timezone, active_hours, active_days, buffer_minutes |
| `categories` | Kategori aktivitas | id, user_id, name, color, is_default |
| `tasks` | Master aktivitas | id, user_id, category_id, title, priority, flexibility, estimated_duration, deadline |
| `schedule_templates` | Aturan aktivitas berulang | id, task_id, start_date, end_date, recurrence_rule, start_time, duration |
| `schedule_occurrences` | Jadwal pada tanggal tertentu | id, task_id, template_id, start_at, end_at, status, locked_at |
| `activity_logs` | Pelaksanaan aktual | id, occurrence_id, actual_start, actual_end, notes |
| `reschedule_proposals` | Proposal perubahan | id, user_id, status, trigger_reason, created_at, expires_at |
| `reschedule_proposal_items` | Detail perubahan per aktivitas | id, proposal_id, occurrence_id, old_start, old_end, new_start, new_end |
| `schedule_history` | Riwayat perubahan jadwal | id, occurrence_id, changed_by, reason, old_values, new_values |
| `reminders` | Jadwal pengingat | id, occurrence_id, scheduled_at, reminder_type, status |
| `notification_subscriptions` | Endpoint Web Push | id, user_id, endpoint, keys, created_at |
| `ai_interactions` | Audit input AI seperlunya | id, user_id, raw_input, parsed_output, status, created_at |

## 10.1 Relasi Utama

- Satu user memiliki banyak task, kategori, template, occurrence, proposal, reminder, dan interaksi AI.
- Satu task dapat memiliki beberapa template atau occurrence.
- Satu template dapat menghasilkan banyak occurrence.
- Satu occurrence dapat memiliki beberapa activity log dan reminder.
- Satu reschedule proposal dapat berisi beberapa item perubahan.

## 10.2 Aturan Data

- Gunakan UUID sebagai primary key.
- Gunakan foreign key untuk menjaga integritas relasi.
- Semua query data privat harus dibatasi berdasarkan user pemilik.
- Gunakan timestamp yang konsisten; simpan waktu absolut dengan tipe yang mendukung zona waktu dan tampilkan berdasarkan timezone pengguna.
- Untuk aktivitas berulang, simpan aturan recurrence dan rentang berlakunya.
- Jangan menghapus riwayat occurrence yang sudah selesai hanya karena template diubah.
- Gunakan transaksi ketika menyimpan beberapa aktivitas atau menerapkan proposal rescheduling.
- Tambahkan unique constraint atau mekanisme idempotensi untuk mencegah occurrence dan reminder ganda.

---

# 11. Arsitektur dan Teknologi yang Direkomendasikan

## 11.1 Stack Awal

| Lapisan | Teknologi yang disarankan | Tanggung jawab |
|---|---|---|
| Frontend | React.js + Vite | Antarmuka web |
| Styling | Tailwind CSS | Layout dan responsive UI |
| Backend | Node.js + Express.js | REST API dan business logic |
| ORM | Prisma | Akses database dan migration |
| Database | PostgreSQL | Penyimpanan data relasional |
| Validation | Zod | Validasi request dan output AI |
| Data fetching | TanStack Query | Pengelolaan request/cache frontend |
| AI | LLM API melalui adapter backend | Interpretasi bahasa alami |
| Reminder | DB-backed job worker + Web Push | Pengingat terjadwal |
| Testing | Vitest/Jest + Supertest | Unit dan integration testing |
| Version control | Git + GitHub | Kolaborasi dan riwayat kode |

Pemilihan penyedia LLM dan hosting belum menjadi keputusan PRD. Buat adapter AI agar penyedia model dapat diganti tanpa mengubah seluruh modul AI Activity Input.

## 11.2 Batas Tanggung Jawab Komponen

- Frontend menangani input, preview, editing draft, kalender, dan interaksi pengguna.
- Express API menangani autentikasi, otorisasi, validasi, serta orkestrasi proses.
- AI service mengirim prompt dan menerima structured output.
- Scheduling Engine berisi aturan penjadwalan deterministik.
- Database menjadi sumber data utama.
- Background worker memproses reminder dan occurrence berulang.
- Web Push mengirim notifikasi kepada subscription yang valid.

## 11.3 Prinsip Implementasi

- Jangan menempatkan secret key AI di frontend.
- Jangan mempercayai output AI sebelum divalidasi backend.
- Jangan membiarkan AI menjalankan query database secara bebas.
- Pisahkan AI parsing dari scheduling logic.
- Gunakan idempotency untuk proses berulang seperti reminder dan recurring occurrence.
- Mulai dengan modular monolith; microservices belum diperlukan untuk MVP.

## 11.4 Background Processing

Untuk versi awal, background worker sederhana yang membaca tabel reminder dari database setiap interval dapat digunakan. `node-cron` dapat menjalankan pemeriksaan berkala pada satu instance server, dengan syarat status job disimpan di database dan pemrosesan dibuat idempotent.

Jika kebutuhan meningkat, antrean job seperti BullMQ dan Redis dapat dipertimbangkan. Redis tidak wajib ditambahkan sebelum ada kebutuhan nyata.

---

# 12. Rancangan API Tingkat Tinggi

Endpoint berikut merupakan rancangan awal dan belum menjadi kontrak final.

| Method | Endpoint | Fungsi |
|---|---|---|
| POST | `/api/auth/register` | Registrasi |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/me` | Profil pengguna |
| GET/PATCH | `/api/preferences` | Membaca/mengubah preferensi |
| GET/POST | `/api/categories` | Daftar/tambah kategori |
| PATCH/DELETE | `/api/categories/:id` | Ubah/hapus kategori |
| GET/POST | `/api/tasks` | Daftar/tambah task |
| GET/PATCH/DELETE | `/api/tasks/:id` | Detail/ubah/arsip task |
| GET/POST | `/api/schedule-templates` | Daftar/tambah template |
| PATCH/DELETE | `/api/schedule-templates/:id` | Ubah/nonaktifkan template |
| GET | `/api/schedules/daily` | Jadwal harian |
| GET | `/api/schedules/weekly` | Jadwal mingguan |
| POST | `/api/schedules/generate` | Menghasilkan occurrence/jadwal |
| POST | `/api/ai/parse-activity` | Menginterpretasi input aktivitas |
| POST | `/api/ai/clarify` | Mengirim jawaban klarifikasi |
| POST | `/api/ai/confirm-activities` | Menyimpan draft yang dikonfirmasi |
| POST | `/api/rescheduler/analyze` | Membuat proposal rescheduling |
| POST | `/api/rescheduler/:id/approve` | Menyetujui proposal |
| POST | `/api/rescheduler/:id/reject` | Menolak proposal |
| PATCH | `/api/occurrences/:id/status` | Memperbarui status aktivitas |
| POST | `/api/occurrences/:id/start` | Memulai aktivitas |
| POST | `/api/occurrences/:id/complete` | Menyelesaikan aktivitas |
| GET | `/api/analytics/summary` | Ringkasan produktivitas |
| POST | `/api/notifications/subscribe` | Menyimpan Web Push subscription |
| DELETE | `/api/notifications/subscribe` | Menghapus subscription |

Endpoint konfirmasi AI harus menerima draft ID atau token konfirmasi yang memiliki masa berlaku dan terkait dengan user yang sedang login. Jangan menerima data hasil AI tanpa validasi ulang.

---

# 13. Rancangan Halaman dan Navigasi

## 13.1 Navigasi Utama

1. Dashboard
2. Calendar
3. My Activities
4. Schedule Templates
5. AI Activity Input / AI Assistant
6. Productivity Report
7. Settings

## 13.2 Dashboard

Konten utama:
- Sapaan dan tanggal hari ini.
- Ringkasan aktivitas selesai, tersisa, dan tertunda.
- Timeline jadwal hari ini.
- Aktivitas yang sedang berlangsung.
- Aktivitas berikutnya.
- Quick Add AI Activity Input.
- Peringatan konflik dan rekomendasi rescheduling yang menunggu persetujuan.

## 13.3 Calendar

- Day View sebagai tampilan utama.
- Week View untuk perencanaan mingguan.
- Month View dapat ditambahkan setelah tampilan inti stabil.
- Aktivitas Fixed dan Flexible harus memiliki penanda visual berbeda.
- Konflik waktu dan occurrence yang belum dijadwalkan harus terlihat.

## 13.4 My Activities

- Daftar master task.
- Filter kategori, prioritas, jenis aktivitas, dan status.
- Tambah/edit/arsip aktivitas.
- Akses ke occurrence atau riwayat aktivitas terkait.

## 13.5 Schedule Templates

- Daftar aktivitas berulang.
- Pengaturan hari berulang dan rentang tanggal.
- Waktu dan durasi.
- Aktif/nonaktif.

## 13.6 AI Activity Input

- Kolom teks bahasa alami.
- Contoh prompt.
- Status proses interpretasi.
- Pertanyaan klarifikasi jika perlu.
- Preview draft yang dapat diedit.
- Peringatan konflik.
- Tombol konfirmasi dan batal.

## 13.7 Settings

- Zona waktu.
- Jam aktif dan hari aktif.
- Buffer time.
- Pengaturan pengingat.
- Pengaturan notifikasi browser.
- Kategori dan preferensi default.

---

# 14. Kebutuhan Nonfungsional

## NFR-01 — Usability

- Alur menambahkan aktivitas umum harus ringkas.
- Istilah status dan prioritas konsisten.
- Pengguna dapat memahami alasan konflik dan rekomendasi.
- Tindakan berisiko, seperti menyetujui banyak perubahan, harus memiliki preview.

## NFR-02 — Responsive Design

- UI harus dapat digunakan pada desktop, tablet, dan ponsel.
- Target lebar layar minimum untuk pengujian adalah 360 px.
- Kontrol kalender dan tombol utama harus tetap mudah digunakan pada layar sentuh.

## NFR-03 — Performance

Target awal untuk lingkungan produksi yang normal:
- API non-AI: p95 di bawah 700 ms untuk operasi umum.
- Pembacaan jadwal harian: p95 di bawah 1 detik untuk data pengguna normal.
- Perhitungan rescheduling standar: target di bawah 2 detik untuk rentang pencarian terbatas.
- Proses AI memiliki target terpisah karena bergantung pada penyedia LLM; UI harus menampilkan loading, timeout, dan opsi input manual.

Target tersebut adalah sasaran pengujian awal, bukan jaminan layanan.

## NFR-04 — Security

- Gunakan HTTPS pada deployment.
- Password disimpan dalam bentuk hash menggunakan algoritma yang sesuai.
- Gunakan cookie HTTP-only, Secure, dan SameSite bila autentikasi berbasis cookie dipilih.
- Terapkan otorisasi pada setiap endpoint data privat.
- Validasi input pada backend.
- Simpan API key pada environment/secrets manager.
- Batasi request AI dan endpoint sensitif.
- Lindungi endpoint dari CSRF jika arsitektur cookie memerlukannya.
- Hindari menulis password, token, atau data sensitif ke log.

## NFR-05 — Reliability dan Data Integrity

- Kegagalan penyimpanan tidak boleh meninggalkan sebagian perubahan yang tidak konsisten.
- Reminder harus idempotent agar tidak mengirim duplikat karena job berjalan ulang.
- Sistem harus mengejar reminder yang tertinggal secara terkontrol ketika worker kembali aktif.
- Backup database dilakukan berkala dan proses restore diuji.
- Perubahan jadwal memiliki riwayat.

## NFR-06 — Privacy

- Hanya data yang dibutuhkan untuk interpretasi yang dikirim ke LLM.
- Pengguna diberi penjelasan bahwa input aktivitas diproses oleh layanan AI eksternal jika penyedia eksternal digunakan.
- Riwayat input AI memiliki kebijakan retensi yang jelas.
- Pengguna dapat menghapus data akun sesuai kemampuan produk.

## NFR-07 — Accessibility

- Navigasi dasar dapat digunakan dengan keyboard.
- Field memiliki label yang jelas.
- Status tidak dibedakan hanya melalui warna.
- Kontras teks dan kontrol harus memadai.

---

# 15. Analitik Produk dan Indikator Keberhasilan

MVP dinilai berhasil jika pengguna dapat memasukkan, menyusun, menjalankan, dan menyesuaikan aktivitas tanpa proses manual yang berlebihan.

| Metric | Definisi | Target awal |
|---|---|---|
| AI parse success rate | Persentase input uji yang menghasilkan data valid tanpa perbaikan struktural | ≥ 90% pada dataset uji yang disiapkan |
| AI correction rate | Persentase draft yang field-nya harus diedit pengguna | Dipantau; target ditetapkan setelah baseline |
| Time to add activity | Waktu dari mulai input sampai draft siap dikonfirmasi | Lebih cepat daripada form manual pada uji pengguna |
| Conflict detection accuracy | Konflik pada skenario uji terdeteksi dengan benar | 100% pada skenario uji terdefinisi |
| Unauthorized schedule changes | Perubahan tanpa persetujuan pengguna | 0 |
| Reschedule acceptance rate | Proposal yang diterima dibanding proposal yang ditampilkan | Dipantau sebagai indikator relevansi |
| Reminder processing success | Reminder yang berhasil diproses oleh server | Target operasional ditetapkan setelah deployment |
| Occurrence data integrity | Jadwal dan status tidak berubah tidak semestinya | 100% pada pengujian transaksi utama |

## 15.1 Dataset Uji AI

Sebelum rilis, siapkan kumpulan kalimat bahasa Indonesia yang mencakup:
- Tanggal absolut dan relatif.
- Format jam 24 jam dan frasa seperti “jam 4 sore”.
- Durasi dalam menit dan jam.
- Aktivitas berulang.
- Beberapa aktivitas dalam satu kalimat.
- Input tanpa tanggal atau tanpa durasi.
- Input ambigu.
- Input dengan konflik jadwal.
- Kata tidak baku atau salah ketik yang umum.

Penilaian AI harus memisahkan keberhasilan ekstraksi field dari keberhasilan penjadwalan. AI bisa benar memahami kalimat, sementara sistem tetap harus menolak slot yang konflik.

---

# 16. Testing dan Acceptance Test MVP

## 16.1 Functional Test

- Registrasi, login, logout.
- CRUD task dan kategori.
- Pembuatan template berulang.
- Pembuatan occurrence tanpa duplikasi.
- Tampilan jadwal harian dan mingguan.
- Interpretasi input AI dan klarifikasi.
- Preview, edit, konfirmasi, dan batal.
- Deteksi konflik.
- Reschedule proposal, approve, reject, dan expired.
- Perubahan status serta activity log.
- Reminder dan Web Push pada browser yang didukung.

## 16.2 Skenario Uji Kritis

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| AT-01 | Input “Besok belajar React selama 1 jam” | Draft berisi tanggal besok, judul, durasi 60 menit, tanpa waktu mulai yang dikarang |
| AT-02 | Input “Besok kuliah pagi” | Sistem meminta jam mulai dan selesai atau klarifikasi setara |
| AT-03 | Input aktivitas berulang Senin–Jumat | Draft recurrence menampilkan hari yang tepat |
| AT-04 | Input dua aktivitas sekaligus | Dua draft dapat diperiksa dan diedit secara terpisah |
| AT-05 | Input menghasilkan output AI di luar schema | Backend menolak output dan tidak menyimpan data |
| AT-06 | Draft bertabrakan dengan aktivitas Fixed | Konflik ditampilkan; aktivitas Fixed tidak dipindahkan |
| AT-07 | Pengguna membatalkan draft | Tidak ada task/occurrence/reminder aktif yang dibuat |
| AT-08 | Pengguna menyetujui draft | Data tersimpan dan kalender diperbarui |
| AT-09 | Aktivitas selesai lebih lama | Sistem mendeteksi occurrence terdampak dan menawarkan proposal |
| AT-10 | Pengguna menolak proposal | Jadwal aktif tetap sama |
| AT-11 | Pengguna menyetujui proposal | Perubahan diterapkan konsisten dan riwayat dibuat |
| AT-12 | Dua request persetujuan proposal dikirim berulang | Perubahan tidak diterapkan dua kali |
| AT-13 | Notifikasi tidak didukung browser | In-app reminder tetap tersedia dan status izin dijelaskan |
| AT-14 | Pengguna mencoba mengakses data akun lain | Request ditolak |

## 16.3 Definition of Done

Sebuah fitur dianggap selesai jika:
- Kebutuhan dan acceptance criteria terpenuhi.
- Validasi frontend dan backend tersedia sesuai kebutuhan.
- Error dan empty state ditangani.
- Unit test/integration test yang relevan lulus.
- Tampilan responsif pada ukuran layar target.
- Tidak ada secret yang masuk ke repository.
- Dokumentasi endpoint atau aturan fitur diperbarui.
- Perubahan tidak merusak alur utama yang sudah ada.

---

# 17. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| AI salah menafsirkan tanggal/waktu | Jadwal keliru | Context timestamp, timezone, schema validation, preview, konfirmasi |
| AI mengarang data yang tidak disebutkan | Pengguna mendapat jadwal salah | Field tidak diketahui harus `null`/missing; jangan menebak waktu |
| Rescheduler menghasilkan jadwal tidak realistis | Pengguna tidak percaya sistem | Hard constraints, buffer time, alasan rekomendasi, persetujuan |
| Perubahan jadwal bersamaan | Data tidak konsisten | Validasi ulang, optimistic concurrency, transaksi |
| Notifikasi browser tidak tampil | Pengguna melewatkan aktivitas | In-app fallback, status izin, catch-up saat aplikasi dibuka |
| Biaya LLM meningkat | Biaya operasional | Batas penggunaan, prompt ringkas, model sesuai kebutuhan, cache bila aman |
| Data pribadi terekspos | Risiko privasi | Isolasi data per user, HTTPS, secret management, minimisasi data ke AI |
| Scope MVP terlalu besar | Proyek terlambat | Kunci batas MVP dan tunda integrasi/fitur eksperimental |

---

# 18. Roadmap Implementasi

Estimasi di bawah adalah perkiraan untuk pengembangan individu secara part-time. Urutan dan durasi dapat disesuaikan setelah kapasitas waktu dan tingkat kompleksitas diketahui.

| Fase | Fokus | Output |
|---|---|---|
| 1 | Product planning dan UI/UX | PRD, user flow, wireframe, ERD konseptual, API outline |
| 2 | Project setup dan core backend | React, Express, PostgreSQL, Prisma, auth, base API |
| 3 | Activity dan schedule management | CRUD, kategori, prioritas, template, occurrence, kalender |
| 4 | AI Activity Input | LLM adapter, structured output, Zod validation, draft, confirmation |
| 5 | Scheduling Engine dan Rescheduler | Conflict detection, slot search, proposal, approve/reject, history |
| 6 | Reminder dan Activity Tracking | Status aktual, background worker, Web Push, reminder flow |
| 7 | Testing dan refinement | Test suite, perbaikan UX, keamanan, performa |
| 8 | Deployment dan launch | Hosting, domain, HTTPS, backup, monitoring, rilis MVP |

Estimasi keseluruhan awal: sekitar 10–16 minggu part-time. Estimasi bukan tenggat tetap dan perlu diperbarui setelah fase perencanaan serta setup selesai.

## 18.1 Milestone Rilis

- **M0 — Foundation:** autentikasi, database, dan manajemen aktivitas berjalan.
- **M1 — Scheduling:** template, kalender, occurrence, dan deteksi konflik berjalan.
- **M2 — AI Input:** pengguna dapat membuat draft aktivitas dari bahasa alami dan mengonfirmasinya.
- **M3 — Adaptive Schedule:** pengguna dapat menerima rekomendasi rescheduling.
- **M4 — Execution Support:** reminder, status aktivitas, dan activity log berjalan.
- **M5 — MVP Launch:** pengujian utama lulus dan aplikasi dapat digunakan melalui web.

---

# 19. Asumsi dan Keputusan yang Belum Ditentukan

Keputusan berikut belum ditentukan dan tidak boleh diasumsikan sebagai keputusan final selama implementasi:

1. Nama/branding produk.
2. Penyedia dan model LLM.
3. Hosting backend dan database produksi.
4. Domain aplikasi.
5. Apakah MVP langsung mendukung multi-user publik atau hanya penggunaan pribadi dengan arsitektur akun.
6. Kebijakan retensi riwayat input AI.
7. Batas maksimum aktivitas dalam satu input AI.
8. Apakah Schedule Generator akan otomatis menempatkan unscheduled task atau hanya menawarkan rekomendasi.
9. Rentang pencarian rescheduling default (hari yang sama saja atau dapat meluas ke beberapa hari).
10. Apakah notifikasi Web Push masuk rilis pertama atau dilakukan setelah in-app reminder stabil.

**Default implementasi yang disarankan:** mulai dengan web responsive, akun privat, zona waktu dapat diatur, AI Activity Input yang memerlukan konfirmasi, rule-based scheduling, rescheduling berbasis proposal, serta in-app reminder terlebih dahulu. Web Push ditambahkan setelah mekanisme reminder dasar stabil.

---

# 20. Glosarium

| Istilah | Definisi |
|---|---|
| Task | Definisi/master suatu aktivitas |
| Occurrence | Satu kejadian aktivitas pada tanggal dan waktu tertentu |
| Schedule Template | Aturan yang menghasilkan aktivitas berulang |
| Fixed Activity | Aktivitas yang waktu pelaksanaannya tidak dapat digeser oleh algoritma |
| Flexible Activity | Aktivitas yang dapat direkomendasikan untuk dipindahkan |
| Priority | Tingkat kepentingan aktivitas |
| Category | Kelompok atau jenis aktivitas |
| Buffer Time | Jeda yang disediakan di antara aktivitas |
| AI Activity Input | Fitur untuk mengubah bahasa alami menjadi draft aktivitas |
| Structured Output | Hasil AI dalam format data terstruktur sesuai schema |
| Scheduling Engine | Modul deterministik yang memeriksa dan menyusun jadwal |
| Reschedule Proposal | Usulan perubahan jadwal yang menunggu keputusan pengguna |
| Activity Log | Catatan pelaksanaan aktual aktivitas |
| Task Enforcement | Mekanisme pengingat dan konfirmasi untuk membantu pengguna memulai aktivitas |
| Web Push | Notifikasi yang dikirim melalui mekanisme push browser yang didukung perangkat |

---

# 21. Ringkasan Keputusan Produk

| Area | Keputusan PRD v1.0 |
|---|---|
| Platform | Web responsive |
| Input | Manual + AI bahasa alami |
| AI role | Memahami dan menstrukturkan input; bukan pengambil keputusan jadwal akhir |
| Schedule engine | Rule-based/deterministik |
| Rescheduling | Semi-otomatis dengan proposal dan persetujuan pengguna |
| Activity priority | Critical, Important, Normal, Optional |
| Activity flexibility | Fixed atau Flexible; terpisah dari priority |
| Reminder | Moderate, bertahap, dapat dikonfigurasi |
| Tracking | Scheduled, In Progress, Completed, Postponed, Skipped; Overdue sebagai kondisi turunan |
| Database | PostgreSQL |
| Backend | Node.js + Express.js + Prisma |
| Frontend | React.js + Vite + Tailwind CSS |
| AI integration | LLM API melalui backend adapter |
| Rilis pertama | MVP web untuk penggunaan pribadi |

**Definisi keberhasilan produk:** pengguna dapat memasukkan aktivitas dengan cepat, melihat jadwal yang masuk akal, menerima bantuan saat jadwal berubah, dan tetap memegang kendali atas setiap perubahan yang diterapkan.

---

## Dokumen Lanjutan yang Direkomendasikan

Setelah PRD ini ditinjau dan disetujui, dokumen berikutnya disusun secara terpisah:

1. `SYSTEM_DESIGN.md` — arsitektur komponen, modul backend, dan alur data.
2. `DATABASE_DESIGN.md` — ERD final, detail tabel, enum, constraint, dan index.
3. `API_SPEC.md` — request/response, error format, autentikasi, dan kontrak endpoint.
4. `SCHEDULING_RULES.md` — pseudocode serta aturan Schedule Generator dan Smart Rescheduler.
5. `AI_SPEC.md` — prompt, JSON schema, klarifikasi, validasi, serta penanganan error AI.
6. `UI_UX_SPEC.md` — sitemap, user flow, wireframe, dan design system.
7. `IMPLEMENTATION_ROADMAP.md` — task teknis terurut untuk proses coding.
