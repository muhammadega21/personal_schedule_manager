# UI/UX Design Specification

## Personal Schedule Manager

| Item | Detail |
|---|---|
| Dokumen | UI/UX Design Specification |
| Versi | 1.0 |
| Tanggal | 30 Desember 2026 |
| Status | Rancangan awal untuk Google Stitch dan Figma |
| Sumber utama | `PRD_Personal_Schedule_Manager_v1.0.md`, `DATABASE_DESIGN.md`, `SYSTEM_DESIGN.md` |
| Design system | `DESIGN.md` |
| Platform MVP | Responsive web application |
| Bahasa UI | Bahasa Indonesia |
| Format waktu | 24 jam, contoh `08.00–12.00` |
| Zona waktu default | `Asia/Jakarta` |

> Dokumen ini menjelaskan struktur halaman, interaksi, state, dan komposisi layar. `DESIGN.md` adalah sumber kebenaran untuk visual style, warna, tipografi, komponen, dan motion. Jika ada perbedaan, aturan bisnis dalam PRD/System Design lebih tinggi daripada visual mockup.

---

# 1. Tujuan Rancangan UI/UX

UI/UX Personal Schedule Manager dirancang untuk membantu pengguna memasukkan aktivitas dengan cepat, memahami rencana hari ini, menjalankan aktivitas, dan menyesuaikan jadwal saat kondisi berubah.

Fokus desain bukan membuat dashboard yang penuh statistik, melainkan membantu pengguna menjawab empat pertanyaan utama:

1. Apa yang perlu saya lakukan hari ini?
2. Aktivitas apa yang sedang berlangsung atau akan dimulai berikutnya?
3. Apakah ada aktivitas yang terlambat, konflik, atau perlu dijadwalkan ulang?
4. Perubahan apa yang perlu saya setujui?

## 1.1 Prinsip UX

- **Today-first:** Dashboard/Today menjadi halaman pertama setelah login.
- **Fast capture:** Quick Add mudah ditemukan dan menerima bahasa sehari-hari.
- **Draft before save:** interpretasi AI harus terlihat sebagai draft dan dapat diperbaiki.
- **Explainable changes:** rekomendasi rescheduling selalu menunjukkan alasan dan dampaknya.
- **No silent edits:** jadwal aktif tidak berubah sebelum pengguna mengonfirmasi.
- **Recover, don't blame:** aktivitas yang tertunda atau terlewat ditangani dengan bahasa netral.
- **Responsive by design:** penggunaan di desktop dan HP sama-sama menjadi kebutuhan inti.

## 1.2 Batasan rancangan

- MVP tidak mencakup aplikasi native Android/iOS atau desktop.
- PWA dapat direncanakan setelah alur web stabil, tetapi bukan screen set wajib MVP.
- Month View bukan bagian utama MVP; Day View dan Week View diprioritaskan.
- Google Calendar sync, AI habit prediction, Focus Mode tingkat sistem, dan integrasi pesan tidak ditampilkan sebagai fitur tersedia.
- Productivity Report adalah P1: dapat didesain sebagai screen lanjutan, tetapi implementasinya setelah alur P0 stabil.

---

# 2. Informasi Arsitektur dan Navigasi

## 2.1 Sitemap

```text
Personal Schedule Manager
│
├── Authentication
│   ├── Login
│   └── Register
│
├── Onboarding (first login)
│   ├── Timezone & Active Hours
│   ├── Active Days & Buffer Time
│   └── Notification Permission (optional)
│
└── Main Application
    ├── Dashboard / Today
    ├── Calendar
    │   ├── Day View
    │   └── Week View
    ├── My Activities
    │   ├── Activity List
    │   ├── Create / Edit Activity
    │   └── Activity Detail & History
    ├── Schedule Templates
    │   ├── Template List
    │   └── Create / Edit Template
    ├── AI Activity Input
    │   ├── Input Composer
    │   ├── Clarification
    │   ├── Draft Preview
    │   ├── Conflict Review
    │   └── Saved Result
    ├── Reschedule Proposals
    │   ├── Proposal Preview
    │   ├── Edit Recommendation
    │   └── Stale Proposal
    ├── Productivity Report (P1)
    └── Settings
        ├── General Preferences
        ├── Schedule Preferences
        ├── Reminder Preferences
        └── Categories
```

## 2.2 Desktop navigation

Gunakan sidebar tetap di sisi kiri dengan urutan:

1. Dashboard
2. Calendar
3. My Activities
4. Schedule Templates
5. AI Assistant
6. Productivity Report (P1, dapat diberi label “Segera” atau disembunyikan selama belum tersedia)

Settings ditempatkan di bagian bawah sidebar.

**Aturan navigasi:**
- Halaman aktif memiliki penanda Juniper Teal yang jelas.
- Item navigasi memakai ikon outline dan label teks.
- AI Assistant boleh memperoleh penekanan visual ringan, tetapi tidak boleh terlihat seperti fitur terpisah yang lebih penting daripada kalender.
- Jangan menampilkan tautan yang menuju fitur belum tersedia seolah-olah fitur tersebut sudah aktif.

## 2.3 Mobile navigation

Pada lebar kurang dari 768 px:

- Top bar menampilkan nama halaman/tanggal dan menu tambahan.
- Bottom navigation berisi Today, Calendar, Activities, dan More.
- More membuka menu untuk Templates, AI Assistant, Reports, dan Settings.
- Quick Add tersedia sebagai tombol dengan label, bukan hanya ikon tanpa nama.
- Form panjang dan detail edit dapat muncul sebagai full-screen sheet.
- Calendar Week View berubah menjadi agenda untuk tanggal terpilih dengan date strip.

---

# 3. Peran Informasi dan Hierarki

Setiap entitas memiliki cara penyajian berbeda agar pengguna tidak mencampuradukkannya.

| Konsep | Label UI | Informasi yang ditampilkan |
|---|---|---|
| Task | Aktivitas | Nama, kategori, prioritas, fleksibilitas, estimasi durasi, status master |
| Schedule Template | Jadwal berulang | Hari, jam lokal, durasi, rentang tanggal, status template |
| Schedule Occurrence | Jadwal pada tanggal | Tanggal, waktu rencana, status pelaksanaan, fleksibilitas, task terkait |
| Activity Log | Riwayat aktivitas | Waktu aktual, tindakan, catatan |
| AI Interaction | Input AI | Teks asli, status interpretasi, draft, waktu kedaluwarsa |
| Reschedule Proposal | Rekomendasi perubahan | Pemicu, jadwal sebelum/sesudah, alasan, status persetujuan |
| Reminder | Pengingat | Waktu pengingat, status, kanal yang tersedia |

## 3.1 Empat dimensi yang tidak boleh digabung

- **Kategori:** aktivitas jenis apa? Contoh Akademik atau Learning.
- **Prioritas:** seberapa penting? Critical, Important, Normal, Optional.
- **Fleksibilitas:** boleh dipindahkan? Fixed atau Flexible.
- **Status occurrence:** sedang berada di tahap apa? Scheduled, In Progress, Completed, Postponed, Skipped.

Dalam form dan detail aktivitas, tampilkan atribut ini sebagai field yang terpisah.

---

# 4. Daftar Screen dan Prioritas

| ID | Screen | Tujuan | Prioritas |
|---|---|---|---|
| UX-01 | Login / Register | Masuk atau membuat akun | P0 |
| UX-02 | Onboarding Preferences | Menentukan zona waktu dan pola waktu aktif | P0 |
| UX-03 | Dashboard / Today | Memahami jadwal dan tindakan hari ini | P0 |
| UX-04 | Calendar — Day View | Melihat timeline aktivitas berdasarkan waktu | P0 |
| UX-05 | Calendar — Week View | Melihat distribusi jadwal mingguan | P0 |
| UX-06 | My Activities | Mengelola master aktivitas | P0 |
| UX-07 | Activity Form / Detail | Membuat, mengubah, dan melihat detail aktivitas | P0 |
| UX-08 | Schedule Templates | Mengelola aktivitas berulang | P0 |
| UX-09 | AI Activity Input — Composer | Memasukkan aktivitas dalam bahasa alami | P0 |
| UX-10 | AI Clarification | Melengkapi informasi yang ambigu | P0 |
| UX-11 | AI Draft Preview | Memeriksa dan mengubah hasil interpretasi | P0 |
| UX-12 | AI Conflict Review / Save Result | Menangani benturan dan hasil penyimpanan | P0 |
| UX-13 | Reschedule Proposal | Membandingkan jadwal lama dan rekomendasi | P0 |
| UX-14 | Activity In Progress / Reminder | Memulai, menunda, menyelesaikan, atau melewati aktivitas | P0 |
| UX-15 | Settings | Mengelola preferensi dan notifikasi | P0 |
| UX-16 | Productivity Report | Melihat ringkasan aktivitas | P1 |

**Rekomendasi Stitch:** jangan menghasilkan seluruh screen secara acak. Mulai dari application shell dan Dashboard, lalu gunakan hasilnya sebagai referensi visual untuk screen berikutnya.

---

# 5. Spesifikasi Screen

## UX-01 — Login / Register

### Tujuan
Memberi akses masuk yang sederhana ke aplikasi pribadi.

### Struktur desktop
- Area utama split 5/7 atau 4/8: panel identitas produk yang ringkas di kiri; form di kanan.
- Hindari hero marketing dengan foto stok. Gunakan typographic composition dan satu ilustrasi garis abstrak yang menggambarkan timeline jika dibutuhkan.
- Form login: email, password, tampilkan/sembunyikan password, lupa password bila fitur tersedia, tombol Masuk.
- Link ke Buat akun.

### Struktur mobile
- Satu kolom dengan wordmark kecil, judul, form, dan link pindah mode.
- Semua field full-width dan target tombol minimal 44 px.

### States
- Default, invalid email, wrong password, submitting, server error.
- Pertahankan email yang sudah diketik ketika request gagal.

### Copy utama
- Judul: “Atur hari dengan lebih realistis.”
- Deskripsi: “Masuk untuk melihat dan menyesuaikan jadwalmu.”
- Tombol: “Masuk”.

---

## UX-02 — Onboarding Preferences

### Tujuan
Mengumpulkan preferensi minimum yang diperlukan Scheduling Engine.

### Step 1 — Waktu dan zona waktu
- Zona waktu: default `Asia/Jakarta` (label tampilan: WIB / Asia/Jakarta).
- Jam aktif: mulai dan selesai, default awal 07.00–22.00.
- Tampilkan catatan bahwa jam aktif adalah rentang umum penempatan aktivitas, bukan pembatas untuk aktivitas Fixed yang sengaja dikecualikan.

### Step 2 — Hari dan buffer
- Pilihan hari aktif dengan tombol/chip Senin–Minggu.
- Buffer time antaraktivitas: 0, 5, 10, 15, 20, 30 menit; default 15 menit.
- Penjelasan singkat bahwa buffer membantu memberi ruang untuk perjalanan atau jeda.

### Step 3 — Notifikasi
- Ajukan izin notifikasi setelah pengguna memahami manfaatnya.
- Sediakan “Nanti saja”; jangan memblokir onboarding jika permission ditolak.
- Berikan informasi bahwa dukungan push berbeda menurut browser dan perangkat.

### Actions
- Lanjut, Kembali, Lewati bagian opsional, Selesaikan pengaturan.
- Setelah selesai, arahkan ke Dashboard / Today.

---

## UX-03 — Dashboard / Today

### Tujuan
Memberikan ringkasan yang langsung menjawab aktivitas hari ini dan keputusan yang perlu dilakukan.

### Desktop layout

Gunakan shell utama dengan:

1. Sidebar navigasi 240 px.
2. Header halaman dengan sapaan singkat, tanggal lengkap, dan Quick Add.
3. Baris metrik kompak, bukan tiga kartu besar:
   - Selesai.
   - Tersisa.
   - Perlu perhatian (tertunda/konflik/proposal pending).
4. Grid utama 8/4:
   - **Main (8 kolom):** Today Timeline.
   - **Context rail (4 kolom):** Current / Next Up, Pending Reschedule, Unscheduled Activities.
5. Timeline menampilkan jam, garis waktu, event blocks, dan current-time marker bila tanggal adalah hari ini.

### Komponen dashboard

**A. Header**
- Sapaan ringkas (contoh: “Selamat sore”).
- Tanggal: “Rabu, 30 Desember 2026”.
- Navigasi tanggal sebelumnya/berikutnya.
- Tombol utama: “Tambah aktivitas”.

**B. Today metrics**
- Angka dinamis dari data pengguna; jangan gunakan angka dekoratif.
- Klik metrik dapat memfilter atau mengarahkan ke daftar yang sesuai.

**C. Today Timeline**
- Sumbu vertikal dengan label waktu setiap 60 menit atau sesuai kepadatan.
- Event block mengikuti durasi.
- Tampilkan judul, jam, status, priority, dan Fixed/Flexible.
- Aktivitas tanpa waktu muncul di bagian “Belum dijadwalkan”, bukan dipaksakan ke timeline.
- Aktivitas Completed tetap terlihat dengan penekanan lebih rendah.

**D. Current / Next Up panel**
- Jika ada aktivitas In Progress: judul, waktu rencana, waktu mulai aktual jika tersedia, tombol “Selesaikan”.
- Jika belum ada yang berjalan: tampilkan aktivitas berikutnya dan tombol “Mulai” ketika waktunya tiba atau sesuai aturan produk.

**E. Pending Reschedule panel**
- Tampilkan jumlah aktivitas terdampak.
- Tampilkan alasan singkat dan waktu proposal.
- Tombol: “Tinjau perubahan”.
- Jangan tampilkan “Jadwal berhasil diperbarui” sebelum persetujuan.

**F. Unscheduled Activities**
- Daftar ringkas task yang belum memiliki occurrence terjadwal.
- CTA “Atur waktu” membuka pencarian slot atau kalender.

### Mobile layout
Urutan vertikal:
1. Tanggal dan Quick Add.
2. Metrik ringkas horizontal yang boleh wrap ke dua baris.
3. Current / Next Up.
4. Pending Reschedule (bila ada).
5. Timeline.
6. Unscheduled Activities.

### Dashboard states
- Normal day dengan aktivitas.
- Hari tanpa jadwal: empty state dengan CTA “Tambah aktivitas”.
- Aktivitas sedang berlangsung.
- Ada konflik.
- Proposal reschedule menunggu persetujuan.
- Loading skeleton.
- Gagal memuat jadwal dengan tombol coba lagi.

---

## UX-04 — Calendar / Day View

### Tujuan
Melihat dan mengelola aktivitas pada satu hari dengan akurasi waktu.

### Layout
- Page header: Calendar, tanggal terpilih, tombol Today, prev/next.
- Day / Week segmented switch.
- Timeline vertikal dengan rentang waktu yang mencakup jam aktif.
- Panel samping (desktop) opsional untuk detail event terpilih.
- Tombol tambah aktivitas tetap tersedia.

### Event interaction
- Klik event membuka detail occurrence.
- Tombol edit waktu membuka form, bukan mengharuskan drag-and-drop.
- Jika event Flexible diubah sehingga menimbulkan konflik, tampilkan proposal/konfirmasi dampak.
- Event Fixed menampilkan lock + label “Tetap”.
- Untuk mobile, event dapat diketuk dengan area cukup besar.

### Event information
- Judul.
- Start–end time.
- Kategori.
- Prioritas.
- Fixed/Flexible.
- Status occurrence.

### Calendar states
- No events.
- Collision/conflict.
- Occurrence without scheduled time.
- Selected event.
- Loading and fetch error.

---

## UX-05 — Calendar / Week View

### Tujuan
Memahami distribusi kegiatan selama satu minggu dan menemukan waktu kosong.

### Desktop
- Header menampilkan rentang minggu, prev/next, tombol Today.
- Grid hari Senin–Minggu dengan time axis yang konsisten.
- Week View tidak perlu mengisi seluruh tinggi layar jika aktivitas sedikit.
- Tampilkan fixed/flexible dan status sama seperti Day View.
- Jika kepadatan tinggi, tampilkan label jumlah aktivitas tersembunyi dan akses detail; jangan menumpuk teks terlalu kecil.

### Mobile
- Jangan tampilkan tujuh kolom sempit.
- Gunakan date strip untuk memilih tanggal, lalu tampilkan agenda harian.
- Beri ringkasan kecil jumlah aktivitas per hari jika data tersedia.

### Interactions
- Tap/click tanggal memilih hari.
- Tap/click event membuka occurrence detail.
- Quick Add mengisi tanggal terpilih sebagai konteks, tetapi tetap dapat diedit.

---

## UX-06 — My Activities

### Tujuan
Mengelola master task yang dapat digunakan satu kali atau menghasilkan jadwal berulang.

### Struktur
- Header: “Aktivitas” dan tombol “Aktivitas baru”.
- Search field.
- Filter: kategori, prioritas, fleksibilitas, status aktif/arsip.
- List/table dengan kolom:
  - Nama aktivitas.
  - Kategori.
  - Prioritas.
  - Fleksibilitas.
  - Estimasi durasi.
  - Jenis penggunaan (sekali/berulang/belum dijadwalkan) bila relevan.
  - Menu tindakan.

### Behavior
- Klik row membuka Activity Detail.
- Edit tidak mengubah occurrence selesai.
- Archive menyembunyikan task dari daftar aktif, tetapi menjaga riwayat yang sudah ada.
- Hapus hanya tersedia bila aman berdasarkan dependency; bila task punya riwayat, tawarkan arsip.

### Mobile
- Table berubah menjadi list row bertumpuk dengan judul, dua metadata utama, dan menu.
- Filter terbuka melalui bottom sheet.

### States
- Empty list.
- No search result.
- Filtered result.
- Loading.
- Error.

---

## UX-07 — Activity Form and Detail

### Activity Form fields

| Field | Control | Behavior |
|---|---|---|
| Nama aktivitas | Text input | Wajib |
| Kategori | Select | Pilih kategori atau “Lainnya” |
| Prioritas | Segmented/select | Critical, Important, Normal, Optional |
| Fleksibilitas | Segmented | Fixed, Flexible; jelaskan perbedaannya |
| Estimasi durasi | Number / duration input | Menit; wajib untuk aktivitas berdurasi |
| Deadline | Date/time optional | Boleh kosong |
| Catatan | Textarea | Optional |
| Penjadwalan | Choice | Jadwalkan sekarang / Simpan tanpa waktu |
| Tanggal dan jam | Date + time | Ditampilkan bila “Jadwalkan sekarang” dipilih |

### UX rules
- Jangan campur Priority dan Flexibility dalam satu opsi.
- Jika Fixed dipilih, sediakan alasan/waktu yang jelas dan hindari default mengasumsikan aktivitas tidak dapat dipindah tanpa konfirmasi.
- Jika aktivitas disimpan tanpa waktu, tampilkan label “Belum dijadwalkan”.
- Validation error ditampilkan tepat di bawah field.

### Activity Detail
- Header judul dan metadata master task.
- Seksi “Jadwal mendatang” untuk occurrence.
- Seksi “Riwayat pelaksanaan” untuk activity logs.
- Actions: Edit, Buat jadwal, Arsipkan.
- Jangan tampilkan actual duration jika belum ada actual timestamps.

---

## UX-08 — Schedule Templates

### Tujuan
Mengurangi input manual untuk aktivitas berulang.

### Template List
- Nama aktivitas.
- Hari berulang.
- Jam lokal.
- Durasi.
- Rentang berlaku.
- Status Active / Paused / Archived.
- Next occurrence bila tersedia.

### Template Editor
- Pilih task yang akan dijadwalkan atau buat task baru.
- Pilih hari dengan chip Senin–Minggu.
- Waktu mulai dan selesai atau durasi.
- Tanggal mulai dan tanggal akhir (akhir opsional).
- Zona waktu (default mengikuti preferensi pengguna; tampilkan bila perlu).
- Status template.
- Area “Contoh jadwal berikutnya” untuk preview beberapa tanggal.

### Interactions
- Simpan template tidak boleh menggandakan occurrence yang sudah dibuat.
- Pause menghentikan occurrence baru; jadwal yang telah dibuat tidak dihapus diam-diam.
- Edit template memberikan informasi bahwa perubahan memengaruhi occurrence mendatang yang belum dikunci.

### Mobile
- Editor satu kolom dengan hari sebagai multi-select chips.

---

## UX-09 — AI Activity Input / Composer

### Tujuan
Memberi cara cepat untuk memasukkan satu atau beberapa aktivitas dengan bahasa alami.

### Entry points
- Quick Add di Dashboard.
- Tombol AI Assistant di navigasi.
- Quick Add dari Calendar dengan tanggal terpilih sebagai konteks.

### Composer layout
- Judul: “Tambahkan aktivitas dengan AI”.
- Textarea besar dengan placeholder: “Contoh: Besok belajar React selama 1 jam setelah kuliah.”
- Contoh prompt dalam chips/links kecil, bukan tiga kartu besar.
- Context note: “AI akan membuat draft yang bisa kamu periksa sebelum disimpan.”
- Primary action: “Interpretasikan”.
- Secondary action: “Input manual”.

### Request state
- Tampilkan teks asli yang sedang diproses.
- Skeleton untuk calon draft.
- Tombol interpretasi dinonaktifkan selama request berjalan; hindari pengiriman ganda.
- Jika gagal, pertahankan teks dan tawarkan “Coba lagi” atau “Input manual”.

### Privacy note
Berikan disclosure yang mudah ditemukan: teks yang dimasukkan akan diproses oleh layanan AI untuk mengambil detail aktivitas. Hindari paragraf legal yang panjang; sediakan tautan ke kebijakan privasi saat kebijakan sudah tersedia.

---

## UX-10 — AI Clarification

### Tujuan
Mengumpulkan satu informasi yang diperlukan tanpa membuat pengguna mengisi form panjang.

### Layout
- Tampilkan ringkasan singkat input asli.
- Tampilkan pertanyaan AI dalam satu panel.
- Gunakan pilihan cepat bila opsi terbatas; jika tidak, gunakan satu input sederhana.
- Tombol utama “Kirim jawaban”.
- Tombol sekunder “Edit kalimat awal” dan “Batal”.

### Example
Input: “Besok saya ingin belajar programming.”

Question: “Berapa lama kamu ingin belajar programming?”

Quick choices: 30 menit, 1 jam, 2 jam, Isi sendiri.

### Behavior
- Jangan bertanya ulang untuk field opsional yang dapat diberi default.
- Jika jumlah klarifikasi maksimum tercapai dan informasi masih ambigu, tawarkan form manual.
- Jangan mengisi waktu mulai secara otomatis kecuali pengguna meminta sistem mengatur waktunya.

---

## UX-11 — AI Draft Preview

### Tujuan
Memberi kesempatan pengguna memeriksa seluruh hasil interpretasi sebelum menyimpan.

### Header
- “Periksa aktivitas sebelum disimpan”.
- Jumlah item draft, misalnya “2 aktivitas”.
- Label status “Draft AI — belum disimpan”.

### Draft item layout
Setiap item memiliki:
- Nama aktivitas (editable).
- Tanggal atau “Tanggal belum ditentukan”.
- Waktu mulai–selesai atau “Belum dijadwalkan”.
- Durasi.
- Kategori.
- Prioritas.
- Fleksibilitas.
- Recurrence dan deadline jika relevan.
- Notes jika ada.
- Menu edit/hapus item.

### Batch behavior
- Pengguna dapat mengedit item secara independen.
- Pengguna dapat menghapus satu item dari batch.
- Jumlah item yang akan disimpan harus terlihat.
- Primary action: “Konfirmasi dan simpan”.
- Secondary: “Kembali edit input” dan “Batalkan”.
- Konfirmasi batch berjalan atomik sesuai PRD; jika satu item gagal, tampilkan error dan pertahankan draft.

### Unscheduled state
Jika tanggal/waktu tidak cukup untuk membuat occurrence, tampilkan “Belum dijadwalkan”. Jangan menyamarkan item tersebut sebagai event kalender.

---

## UX-12 — AI Conflict Review and Save Result

### Conflict review
Jika draft memiliki waktu yang bertabrakan:
- Tampilkan label “Benturan jadwal” pada item yang terpengaruh.
- Sebutkan aktivitas yang menjadi penyebab konflik dan jamnya.
- Berikan tindakan yang jelas:
  1. “Ubah waktu”.
  2. “Simpan tanpa jadwal”.
  3. “Minta rekomendasi penyesuaian”.
- Jangan langsung memindahkan aktivitas lama.

### Save result
Jika penyimpanan berhasil:
- Pesan “Aktivitas berhasil disimpan”.
- Tampilkan jumlah task/occurrence/template yang dibuat secara ringkas.
- Aksi: “Lihat jadwal” dan “Tambah aktivitas lagi”.
- Update kalender/dashboard setelah server mengembalikan hasil sukses.

### Save failure
- Pertahankan draft di layar.
- Jelaskan penyebab dengan bahasa yang bisa ditindaklanjuti.
- Tampilkan “Coba simpan lagi” jika aman.
- Hindari membuat ulang draft AI dari awal.

---

## UX-13 — Smart Reschedule Proposal

### Tujuan
Membantu pengguna memahami dampak perubahan sebelum menyetujuinya.

### Entry points
- Dashboard Pending Reschedule.
- Conflict Review.
- Activity Detail setelah pengguna menunda atau memperpanjang aktivitas.
- Calendar conflict marker.

### Proposal layout
1. Header “Rekomendasi penyesuaian jadwal”.
2. Trigger/reason, contoh “Kuliah selesai lebih lambat dari rencana”.
3. Ringkasan dampak, contoh “2 aktivitas akan dipindahkan”.
4. Daftar perubahan before/after:
   - Nama aktivitas.
   - Waktu lama.
   - Waktu rekomendasi.
   - Prioritas dan fleksibilitas.
   - Alasan pemilihan slot.
5. Catatan hard constraint yang tetap dipertahankan (contoh aktivitas Fixed tidak berubah).
6. Primary action “Terapkan perubahan”.
7. Secondary action “Edit rekomendasi”.
8. Tertiary action “Tolak”.

### Approval behavior
- Tombol “Terapkan perubahan” memerlukan confirmation step ringkas bila banyak occurrence berubah.
- Setelah klik, tampilkan loading pada tombol dan cegah double submit.
- Jadwal baru hanya ditampilkan setelah server mengembalikan sukses.
- Jika stale/version conflict, tampilkan “Jadwal berubah sejak rekomendasi dibuat” dan CTA “Hitung ulang rekomendasi”.
- Jika proposal ditolak, jadwal lama tetap dipertahankan.

### Mobile
- Before/after menjadi stacked rows.
- Action bar menempel di bawah hanya jika tidak menutupi konten dan tetap menghormati safe area.

---

## UX-14 — Reminder and Activity In Progress

### Reminder timing as currently proposed
Sesuai rancangan System Design, gunakan maksimal tiga push reminder otomatis per occurrence:
- 15 menit sebelum waktu mulai.
- Saat waktu mulai.
- 5 menit setelah waktu mulai bila belum dimulai.

Pada menit ke-15 setelah waktu mulai, tampilkan prompt konfirmasi di dalam aplikasi (in-app) untuk menjaga batas tiga push reminder. **Ini merupakan keputusan desain yang perlu diselaraskan secara final dengan PRD sebelum implementasi**, karena PRD awal mencantumkan empat titik pengingat tetapi membatasi maksimal tiga pengingat otomatis.

### Notification content
- Judul aktivitas.
- Waktu rencana.
- Aksi yang relevan jika browser mendukung action button; fallback membuka halaman aktivitas.
- Tidak menampilkan informasi sensitif secara berlebihan pada notifikasi lock screen.

### In-app prompt actions
- Mulai sekarang.
- Tunda 10 menit.
- Jadwalkan ulang.
- Lewati dengan alasan.

### In Progress panel
- Nama aktivitas.
- Planned time vs actual start.
- Durasi berjalan (jika disediakan; jangan menebak actual end).
- Tombol “Selesaikan”.
- Aksi sekunder “Catat selesai dengan waktu aktual” jika pengguna perlu memperbaiki waktu.

### Postpone / Skip dialogs
- Postpone: pilihan tunda 10 menit, pilih waktu lain, atau simpan sebagai belum dijadwalkan.
- Skip: alasan opsional; jelaskan bahwa aktivitas akan dicatat sebagai dilewati, tidak dihapus.
- Semua aksi harus memperbarui status dan catatan secara konsisten.

---

## UX-15 — Settings

### Sections

**General**
- Nama tampilan.
- Zona waktu.
- Format waktu (MVP default 24 jam).

**Schedule Preferences**
- Jam aktif mulai/selesai.
- Hari aktif.
- Buffer time.
- Jam produktif pilihan (opsional).

**Reminder Preferences**
- Default pengingat persiapan.
- Pengingat saat mulai.
- Follow-up.
- Izin browser notification: Granted / Denied / Not requested / Unsupported.
- Tombol uji notifikasi bila didukung.

**Categories**
- Daftar kategori.
- Tambah/edit/arsip kategori.
- Warna kategori hanya sebagai penanda kecil dan tetap mengikuti palet netral.

### Settings behavior
- Perubahan preferensi jadwal tidak boleh diam-diam mengubah occurrence yang sudah terjadwal. Bila berdampak, tampilkan penjelasan dan opsi untuk membuat rekomendasi perubahan.
- Perubahan zona waktu harus menjelaskan konsekuensinya terhadap jadwal lokal.
- Permission browser tidak boleh diminta berulang kali tanpa aksi pengguna.

---

## UX-16 — Productivity Report (P1)

### Tujuan
Memberi ringkasan sederhana, bukan gamifikasi berlebihan.

### Content
- Rentang tanggal (hari ini / 7 hari terakhir / pilih rentang).
- Jumlah aktivitas selesai, tertunda, dilewati.
- Total waktu aktual jika log tersedia.
- Perbandingan planned vs actual duration jika keduanya ada.
- Breakdown kategori atau prioritas jika data cukup.
- Insight copy netral seperti “Beberapa aktivitas belajar sering dipindahkan ke sore hari” hanya jika didukung data yang memadai.

### Rules
- Jangan menampilkan angka persentase tanpa denominator yang jelas.
- Jangan menyimpulkan pengguna malas atau tidak disiplin.
- Jangan menyatakan pola produktivitas dari data yang terlalu sedikit.
- Report adalah P1; jangan menghambat rilis P0.

---

# 6. Core User Flows

## 6.1 Add a one-time activity using AI

```mermaid
flowchart TD
    A[Dashboard / Calendar] --> B[Open Quick Add]
    B --> C[Type natural-language request]
    C --> D[Interpret request]
    D --> E{Need clarification?}
    E -->|Yes| F[Ask one focused question]
    F --> G[Submit answer]
    G --> D
    E -->|No| H[Show editable draft preview]
    H --> I{Conflict?}
    I -->|Yes| J[Show conflict and safe options]
    J --> H
    I -->|No| K[Confirm and save]
    K --> L{Save success?}
    L -->|Yes| M[Update calendar and dashboard]
    L -->|No| N[Keep draft and show error]
```

## 6.2 Add recurring activity

```mermaid
flowchart TD
    A[AI Input or Manual Form] --> B[Set activity details]
    B --> C[Choose recurrence days]
    C --> D[Set local time, duration, date range]
    D --> E[Preview next occurrences]
    E --> F[Confirm]
    F --> G[Create task + template + days]
    G --> H[Generate occurrences safely]
    H --> I[Show next scheduled dates]
```

## 6.3 Adjust schedule after an unexpected activity

```mermaid
flowchart TD
    A[Quick Add unexpected activity] --> B[Set date, time, duration]
    B --> C[Check current schedule]
    C --> D{Conflict?}
    D -->|No| E[Save activity]
    D -->|Yes| F[Show conflicting occurrence]
    F --> G[Ask user for desired action]
    G --> H[Generate reschedule proposal]
    H --> I[Show before/after and reasons]
    I --> J{User decision}
    J -->|Approve| K[Revalidate and apply transaction]
    J -->|Edit| L[Edit proposed time]
    J -->|Reject| M[Keep old schedule]
    L --> I
```

## 6.4 Activity runs late / user misses activity

```mermaid
flowchart TD
    A[Reminder arrives] --> B{User action}
    B -->|Start| C[Mark In Progress]
    B -->|Snooze| D[Schedule short delay]
    B -->|Reschedule| E[Create proposal]
    B -->|Skip| F[Mark Skipped + optional reason]
    C --> G[Complete with actual time]
    G --> H{Other events affected?}
    H -->|Yes| E
    H -->|No| I[Update activity history]
```

---

# 7. Interaction and State Matrix

| Component | Default | Loading | Success | Warning / Error |
|---|---|---|---|---|
| Quick Add | Textarea + Interpretasikan | Skeleton draft + disabled submit | Draft preview | Keep text and show retry/manual input |
| Draft Item | Editable fields | Per-item skeleton | Included in batch | Inline field error / conflict warning |
| Calendar Event | Scheduled block | Placeholder block | Updated event after API success | Conflict marker / stale data notice |
| Reschedule Proposal | Pending preview | Applying state | Approved + updated calendar | Stale / rejected / expired state |
| Reminder | Scheduled reminder | Sending state where relevant | Sent/acknowledged | Permission denied / unsupported / failed |
| Activity Action | Start / complete / postpone | Disabled while request runs | Updated status | Invalid transition with explanation |
| Template | Active/paused | Save pending | Generated dates visible | Invalid recurrence or date range |

## 7.1 Global feedback patterns

- Success: compact toast plus changed content in place.
- Warning: inline banner with one clear next action.
- Error: inline field or page-level error; preserve user input.
- Loading: skeletons matching final content shape.
- Empty: one short explanation plus relevant primary action.
- Destructive: confirmation dialog, explicit object name, cancel action.

---

# 8. Shared Component Inventory

Create reusable components in Stitch/Figma wherever possible.

| Component | Variants / properties | Used in |
|---|---|---|
| App Sidebar | default, active item, collapsed | All desktop pages |
| Mobile Bottom Navigation | active item, More sheet | All mobile pages |
| Page Header | title, date context, actions | Dashboard, Calendar, lists |
| Button | primary, secondary, ghost, danger; default/loading/disabled | All screens |
| Text Field | default, focused, error, disabled | Forms |
| Textarea Composer | empty, typing, processing, error | AI Input |
| Select / Date / Time Field | default, selected, error | Forms/settings |
| Segmented Control | Day/Week, priority, flexibility | Calendar/forms |
| Priority Label | Critical, Important, Normal, Optional | Activity/task/occurrence |
| Flexibility Label | Fixed, Flexible | Activity/occurrence |
| Occurrence Status | Scheduled, In Progress, Completed, Postponed, Skipped | Calendar/activity detail |
| Schedule Event Block | fixed/flexible × status variants | Dashboard/calendar |
| Activity List Row | default, selected, archived | My Activities/templates |
| Draft Activity Card | one-time, recurring, unscheduled, conflict | AI Input |
| Clarification Panel | text answer, quick choices | AI Input |
| Conflict Banner | info/warning/error | Calendar/AI/rescheduler |
| Proposal Change Row | old/new, unchanged, affected | Rescheduler |
| Notification Toast | success, warning, error | Global |
| Empty State | dashboard, calendar, list, templates | Empty pages |
| Skeleton | timeline, list, panel, draft | Loading states |
| Confirmation Dialog | default, destructive, multi-change | Rescheduler/archive/skip |

### Naming conventions for Figma components

Use slash-separated names:

```text
Button/Primary/Default
Button/Primary/Loading
Button/Secondary/Default
Field/Text/Default
Field/Text/Error
Navigation/Sidebar/Active
Navigation/Bottom/Active
Schedule/Event/Fixed/Scheduled
Schedule/Event/Flexible/InProgress
Schedule/Event/Completed
Badge/Priority/Critical
Badge/Priority/Important
Badge/Flexibility/Fixed
Badge/Flexibility/Flexible
Badge/Occurrence/Completed
AI/DraftItem/Default
AI/DraftItem/Conflict
Reschedule/ChangeRow/Default
Reschedule/Proposal/Stale
```

---

# 9. Responsive Behavior Matrix

| Area | Desktop ≥1024 | Tablet 768–1023 | Mobile <768 |
|---|---|---|---|
| App navigation | 240 px sidebar | Collapsible rail/drawer | Top bar + bottom nav |
| Dashboard | 8/4 content split | Single column or narrow split | Single column |
| Timeline | Full time rail + event blocks | Compact timeline | Vertical agenda |
| Calendar Day | Full width with optional side detail | Full width | Full width |
| Calendar Week | Week grid | Week grid only if readable; else agenda | Date strip + day agenda |
| Activities | Table/list | Compact list | Stacked rows |
| Template editor | Two-column form/preview | Single column | Single column, full-width controls |
| AI draft | Multi-item list with side summary | Stacked cards | One-column cards and sticky action bar |
| Reschedule | Before/after rows in panel | Stacked comparison | Stacked comparison + bottom actions |
| Dialog | Center modal | Center modal | Bottom sheet/full screen for long forms |

**Required verification widths:** 1440 px, 1024 px, 834 px, 390 px, and 360 px.

---

# 10. Accessibility and Content Rules

- Minimum target size is 44 × 44 px.
- All fields have explicit labels.
- Every icon-only button has an accessible name.
- Focus is visible and keyboard order is logical.
- Dialogs trap focus and return focus to the trigger when closed.
- Status uses text and icon in addition to color.
- Avoid tiny type for calendar timestamps.
- 24-hour format is used consistently.
- Date labels should include the day/date where ambiguity is possible.
- Use neutral language: “Belum dimulai”, “Ditunda”, “Dilewati”, “Perlu ditinjau”. Avoid guilt or shame copy.
- Avoid fake or illustrative KPI data being mistaken for real product data; use an “Contoh data” label in prototypes when appropriate.
- Do not include real personal data in Stitch prompts or shared prototype screens.

---

# 11. Stitch Generation Plan

## 11.1 Preparation

Before generating screens:

1. Add `DESIGN.md` to the Stitch project/context as the design-system reference.
2. Keep `UI_UX_DESIGN.md` available as the product and screen specification.
3. Generate one major screen at a time. Do not ask Stitch to create the whole application as one giant design.
4. Start with the desktop application shell and Dashboard / Today.
5. Approve the navigation, spacing, timeline event style, and typography before generating other screens.
6. Use the approved Dashboard as the visual reference for Calendar, Activities, Templates, AI, and Rescheduler screens.
7. Generate mobile versions after desktop layouts are stable.

## 11.2 Global prompt prefix

Copy this prefix into each Stitch request:

> Use `DESIGN.md` as the binding visual system and `UI_UX_DESIGN.md` as the screen behavior specification. Continue the same Personal Schedule Manager product, shell, typography, color tokens, spacing, event components, and interaction language. Use Indonesian UI copy and 24-hour time format. Design the requested screen as an editable web application interface, not a marketing page. Keep the page schedule-first and restrained. Do not invent features outside the PRD. A schedule proposal is only a recommendation until the user approves it.

## 11.3 Screen prompts

### Prompt A — Application Shell + Dashboard / Today

> Generate the desktop application shell and Dashboard / Today at 1440 × 1000 px. Use a 240 px left sidebar with Dashboard, Calendar, My Activities, Schedule Templates, AI Assistant, and Settings. Use a 68 px top header. The main dashboard is an asymmetric 8/4 layout: an 8-column Today Timeline on the left and a 4-column context rail on the right. The header includes a greeting, full Indonesian date, date navigation, and one primary “Tambah aktivitas” action. Add a compact inline metric strip for Selesai, Tersisa, and Perlu perhatian. The timeline has a readable time rail, one subtle current-time marker, and realistic event blocks for Kuliah Sistem Informasi 08.00–12.00 (Fixed, Critical), Belajar React.js 13.00–14.00 (Flexible, Important), and Mengerjakan skripsi 19.00–21.00 (Flexible, Important). The right rail includes Current / Next Up, a pending reschedule proposal preview, and Unscheduled Activities. Use the `DESIGN.md` style exactly. Do not use equal cards or decorative charts.

### Prompt B — Calendar / Day View and Week View

> Generate Calendar screens using the approved application shell. Create two desktop frames: Day View and Week View. Day View is the primary view with a precise vertical time grid, date navigation, Day/Week segmented switch, fixed/flexible event blocks, and an optional event detail panel. Week View uses a readable weekday/time grid and the same event component. Include a clear state for overlapping events and a task that has not yet been scheduled. Do not add Month View. Use 24-hour time labels and maintain the `DESIGN.md` typography, palette, and spacing.

### Prompt C — My Activities and Activity Detail

> Generate the My Activities screen in the approved shell. Include a page title, search, filters for category, priority, flexibility, and active/archived state, plus a primary “Aktivitas baru” action. Use a compact high-legibility list/table with activity name, category, priority, Fixed/Flexible, estimated duration, and row actions. Also generate an Activity Detail frame showing the master activity, upcoming scheduled occurrences, and actual activity history. Make clear that the reusable activity definition is separate from each dated occurrence. Avoid oversized dashboard cards.

### Prompt D — Schedule Templates

> Generate a Schedule Templates list and a Create/Edit Template screen in the same application shell. The list shows activity, repeat days, local time, duration, date range, and Active/Paused status. The editor lets the user choose an activity, weekdays Monday–Sunday, start/end time or duration, start date, optional end date, and timezone context. Include a small “Contoh jadwal berikutnya” preview. Explain that pausing a template prevents future occurrences but does not silently delete already-created schedule history. Use clear form labels and `DESIGN.md` components.

### Prompt E — AI Activity Input: Composer, Clarification, Draft Preview

> Generate three connected AI Activity Input states in the approved shell. State 1 is a focused composer with the title “Tambahkan aktivitas dengan AI”, a large textarea with placeholder “Contoh: Besok belajar React selama 1 jam setelah kuliah.”, compact prompt examples, a privacy/context note, and one primary “Interpretasikan” button. State 2 is a clarification panel asking one focused question: “Berapa lama kamu ingin belajar programming?” with choices 30 menit, 1 jam, 2 jam, Isi sendiri. State 3 is a draft preview clearly labeled “Draft AI — belum disimpan”, with editable activity items, date/time or “Belum dijadwalkan”, duration, category, priority, flexibility, and recurrence only when relevant. Include per-item edit/remove and a primary “Konfirmasi dan simpan” action. Do not make the AI output look saved or final.

### Prompt F — AI Conflict Review and Save Result

> Generate an AI draft conflict-review state and a successful save-result state. The conflict state shows a new activity colliding with an existing Fixed activity, names the conflicting occurrence and time, and offers three safe actions: “Ubah waktu”, “Simpan tanpa jadwal”, and “Minta rekomendasi penyesuaian”. Do not move existing activities automatically. The save-result state confirms the number of activities saved and offers “Lihat jadwal” and “Tambah aktivitas lagi”. Also create an error state where the draft remains editable after a failed save.

### Prompt G — Smart Rescheduler Proposal

> Generate a Reschedule Proposal review screen in the approved application shell. The trigger is “Kuliah selesai lebih lambat dari rencana”. Show that two flexible activities are affected. Use clear before/after comparisons with old time, proposed time, activity title, priority, and a short reason for each new slot. Explicitly show that Fixed and Completed activities remain unchanged. Main action: “Terapkan perubahan”; secondary: “Edit rekomendasi”; tertiary: “Tolak”. Also generate a stale proposal state stating that the schedule changed after this recommendation was created, with a “Hitung ulang rekomendasi” action and no approval action.

### Prompt H — Reminder and In-Progress Activity

> Generate the activity execution states in the approved shell: a reminder for an upcoming activity, an in-progress activity panel, a postpone dialog, and a skip-with-optional-reason dialog. Reminder actions are “Mulai sekarang”, “Tunda 10 menit”, “Jadwalkan ulang”, and “Lewati”. The in-progress panel shows planned time and actual start, plus “Selesaikan”. Use neutral, non-judgmental wording. Do not show device locking or forced blocking features.

### Prompt I — Settings and Onboarding

> Generate the first-run onboarding and Settings screens. Onboarding covers timezone (default Asia/Jakarta), active start/end hours, active weekdays, buffer time, and optional notification permission. Settings groups General, Schedule Preferences, Reminder Preferences, and Categories. Make notification permission status explicit (Granted, Denied, Not requested, Unsupported) and never block onboarding when permission is declined. Use the same field styling and shell.

### Prompt J — Productivity Report (P1, after MVP)

> Generate a restrained Productivity Report screen as a P1 feature. Include a selectable date range, completed/postponed/skipped counts, actual duration only when logs exist, and a small category or priority breakdown when enough data exists. Use neutral insight language and avoid gamification, streak pressure, fake percentages, or decorative charts. Keep this screen visually subordinate to the daily schedule.

## 11.4 Mobile adaptation prompt

> Adapt the approved desktop screen for a 390 × 844 px mobile viewport, and verify at 360 px width. Do not simply scale down. Collapse to one column, replace the sidebar with a compact top bar and four-item bottom navigation (Today, Calendar, Activities, More), keep touch targets at least 44 px, make forms full-width, convert long dialogs to bottom sheets/full-screen sheets, and convert Week View into a date strip plus selected-day agenda. Do not introduce horizontal page overflow. Preserve the same color, typography, components, status meaning, and information hierarchy from `DESIGN.md`.

---

# 12. Figma Handoff Plan

## 12.1 Recommended Figma pages

1. `00 — Foundations`
2. `01 — App Shell & Dashboard`
3. `02 — Calendar`
4. `03 — Activities & Templates`
5. `04 — AI Input & Rescheduling`
6. `05 — Reminders & Tracking`
7. `06 — Settings & Onboarding`
8. `07 — Components & States`
9. `08 — Mobile`
10. `09 — P1 Reports`

## 12.2 Frame naming

Use this format:

```text
Desktop / UX-03 Dashboard / Default
Desktop / UX-03 Dashboard / Empty
Desktop / UX-04 Calendar / Day
Desktop / UX-05 Calendar / Week
Desktop / UX-11 AI Draft / Multi Item
Desktop / UX-12 AI Conflict / Review
Desktop / UX-13 Reschedule / Pending
Desktop / UX-13 Reschedule / Stale
Mobile / UX-03 Dashboard / Default
Mobile / UX-11 AI Draft / Preview
```

## 12.3 Review after export

After moving Stitch output into Figma:

- Confirm that all screens share the same sidebar, top bar, content margins, and typography.
- Convert repeated controls and event blocks into components where the imported structure allows.
- Apply Auto Layout to repeated rows, panels, button groups, and forms.
- Add component variants for status and interaction states.
- Check that event-block content survives resizing and text wrapping.
- Verify keyboard focus, touch-target dimensions, and contrast.
- Review at 1440, 1024, 834, 390, and 360 px.
- Compare generated interactions to PRD: no AI auto-save and no rescheduling without approval.
- Keep the Figma file as the reviewed design reference; update `DESIGN.md` if a visual token changes intentionally.

---

# 13. UI/UX Acceptance Checklist

## Product behavior
- [ ] Dashboard makes today's next action obvious.
- [ ] Calendar Day View is the primary and clearest schedule view.
- [ ] Priority and flexibility are shown as different attributes.
- [ ] AI draft is explicitly labeled as unsaved.
- [ ] AI can ask for clarification without forcing a long form.
- [ ] Multiple draft items can be edited or removed independently.
- [ ] Conflict state provides safe options and never silently moves an existing event.
- [ ] Reschedule proposal shows before/after and reasons.
- [ ] Proposal changes are applied only after explicit approval.
- [ ] Reminder actions map to valid occurrence state transitions.
- [ ] Empty, loading, error, and stale states are designed.

## Visual consistency
- [ ] Uses `DESIGN.md` color and typography tokens.
- [ ] Uses one brand accent only.
- [ ] No gradients, neon glow, purple AI aesthetic, or stock photos.
- [ ] No equal three-card feature rows.
- [ ] Timeline is visually dominant over decorative metrics.
- [ ] 24-hour time format is consistent.

## Responsive and accessibility
- [ ] Desktop shell is consistent across pages.
- [ ] Mobile uses bottom navigation and one-column layout.
- [ ] Week View becomes date strip + agenda on mobile.
- [ ] No horizontal page overflow at 360 px.
- [ ] Interactive targets are at least 44 × 44 px.
- [ ] Status does not rely only on color.
- [ ] Forms have explicit labels and inline errors.
- [ ] Reduced-motion behavior is considered.

---

# 14. Open Design Decisions

Hal-hal berikut perlu dikunci sebelum visual final dan implementasi:

1. **Product naming:** “Personal Schedule Manager” masih nama kerja; wordmark sementara sebaiknya berupa nama teks sederhana.
2. **Brand identity:** Juniper Teal adalah rekomendasi awal; dapat diganti sebelum semua screen selesai, tetapi satu accent harus dipertahankan.
3. **Reminder count:** PRD menyebut empat titik waktu, tetapi membatasi maksimal tiga pengingat otomatis. Rancangan ini mengikuti System Design: tiga push reminder dan satu in-app prompt pada menit ke-15. Selaraskan PRD sebelum coding.
4. **Default active days:** PRD memberi opsi default semua hari atau onboarding; tentukan default final saat onboarding dibuat.
5. **Productivity Report:** tetap P1; jangan menghambat penyelesaian P0.
6. **PWA:** dapat ditambahkan setelah website stabil; jangan membuat visual sebagai native mobile app pada tahap ini.

---

# 15. Ringkasan Arahan Desain

Personal Schedule Manager harus terasa seperti **ruang kerja pribadi yang tenang dan teratur**. Dashboard menempatkan timeline sebagai pusat pengalaman. AI menjadi cara input yang cepat, bukan sumber kebenaran jadwal. Smart Rescheduler menjadi alat bantu pengambilan keputusan, bukan automasi yang mengambil alih kontrol. Semua state penting—draft, konflik, approval, in-progress, postponed, dan completed—harus mudah dipahami dan konsisten di desktop maupun mobile.

Gunakan `DESIGN.md` untuk menjaga visual, dan dokumen ini untuk menjaga struktur, behavior, dan batas fitur. Mulai generasi Stitch dari `UX-03 Dashboard / Today`, lalu lanjutkan screen lain berdasarkan urutan di Bagian 11.
