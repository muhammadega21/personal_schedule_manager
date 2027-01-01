# Development Plan

## Personal Schedule Manager

| Informasi     | Keterangan                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------- |
| Dokumen       | `DEVELOPMENT_PLAN.md`                                                                                             |
| Versi         | 1.0                                                                                                               |
| Tanggal       | 30 Desember 2026                                                                                                  |
| Status        | Rancangan eksekusi pengembangan                                                                                   |
| Sumber utama  | `PRD_Personal_Schedule_Manager_v1.0.md`, `DATABASE_DESIGN.md`, `SYSTEM_DESIGN.md`, `DESIGN.md`, `UI_UX_DESIGN.md` |
| Target rilis  | MVP web responsive                                                                                                |
| Arsitektur    | Modular monolith + database-backed background worker                                                              |
| Estimasi awal | 10–16 minggu part-time; diperbarui setelah Phase 0 dan Phase 1                                                    |

> Dokumen ini menerjemahkan spesifikasi produk dan sistem menjadi urutan pekerjaan teknis. Dokumen ini bukan pengganti PRD, Database Design, System Design, atau UI/UX Design. Jika terdapat konflik, aturan produk pada PRD dan batasan teknis pada Database/System Design menjadi acuan; keputusan yang belum ditetapkan dicatat sebagai keputusan terbuka di dokumen ini.

---

# 1. Tujuan Dokumen

`DEVELOPMENT_PLAN.md` digunakan sebagai pedoman untuk:

1. Menentukan urutan implementasi berdasarkan dependensi antarmodul.
2. Memecah produk menjadi fase, milestone, dan pekerjaan yang dapat diselesaikan satu per satu.
3. Menentukan hasil yang harus tersedia pada akhir setiap fase.
4. Menetapkan kriteria penerimaan dan Definition of Done.
5. Mengurangi risiko membangun fitur AI atau UI sebelum fondasi data dan aturan penjadwalan siap.
6. Menjadi konteks kerja bagi developer maupun AI coding assistant seperti Codex atau Claude Code.

## 1.1 Prinsip Eksekusi

- **Bangun fondasi sebelum fitur kompleks.** Database, autentikasi, validasi, dan kontrak API disiapkan sebelum AI dan rescheduler.
- **Vertical slice.** Implementasikan fitur dari UI hingga database secara bertahap, bukan membuat seluruh frontend lalu seluruh backend tanpa integrasi.
- **Backend adalah sumber kebenaran.** Jadwal, konflik, status, dan persetujuan divalidasi di backend.
- **AI bukan scheduling engine.** AI hanya menafsirkan bahasa alami dan mengembalikan data terstruktur; backend memvalidasi dan menjadwalkan.
- **No silent changes.** Jadwal aktif tidak boleh berubah karena AI atau rescheduler tanpa persetujuan eksplisit pengguna.
- **Test business rules sejak awal.** Aturan waktu, recurrence, konflik, versi occurrence, dan reminder harus memiliki automated tests.
- **MVP tetap kecil.** PWA, aplikasi native, desktop, integrasi kalender eksternal, dan AI habit prediction tidak menghambat rilis pertama.

---

# 2. Ruang Lingkup Pengembangan

## 2.1 Target MVP (P0)

MVP harus mendukung alur lengkap berikut:

1. Pengguna membuat akun dan masuk.
2. Pengguna mengatur zona waktu, jam aktif, hari aktif, buffer time, dan preferensi pengingat.
3. Pengguna membuat serta mengelola kategori dan master aktivitas.
4. Pengguna membuat aktivitas satu kali atau template aktivitas berulang.
5. Sistem menghasilkan occurrence untuk tanggal tertentu tanpa duplikasi.
6. Pengguna melihat jadwal dalam Day View dan Week View.
7. Pengguna memasukkan aktivitas melalui teks bahasa alami.
8. AI menghasilkan draft, meminta klarifikasi bila perlu, dan tidak menyimpan sebelum dikonfirmasi.
9. Sistem mendeteksi konflik dan menyediakan pilihan aman.
10. Sistem menghasilkan proposal rescheduling yang dapat diterima, diedit, atau ditolak.
11. Pengguna dapat memulai, menyelesaikan, menunda, atau melewati aktivitas.
12. Sistem menyiapkan pengingat in-app dan Web Push pada perangkat/browser yang mendukung.

## 2.2 Fitur yang Ditunda (P1 / Post-MVP)

- Productivity Report yang lebih lengkap dan insight kebiasaan.
- PWA installability sebagai target rilis khusus.
- Google Calendar atau Outlook synchronization.
- Aplikasi desktop dengan Tauri/Electron.
- Aplikasi Android/iOS native.
- AI yang mempelajari kebiasaan secara otomatis.
- Prediksi durasi berbasis machine learning.
- Integrasi WhatsApp, Telegram, atau email.
- Fitur kolaborasi dan berbagi jadwal.

Dashboard boleh memiliki ringkasan aktivitas dasar sesuai PRD, tetapi laporan produktivitas lanjutan tidak boleh menunda fitur P0.

---

# 3. Sumber Kebenaran dan Ketergantungan Dokumen

| Dokumen                                 | Digunakan untuk                                              | Tidak boleh digantikan oleh                          |
| --------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------- |
| `PRD_Personal_Schedule_Manager_v1.0.md` | Tujuan, scope, kebutuhan, aturan bisnis, acceptance criteria | Asumsi developer atau output AI                      |
| `DATABASE_DESIGN.md`                    | Entitas, kolom, relasi, constraint, index, transaksi         | State frontend atau struktur JSON sementara          |
| `SYSTEM_DESIGN.md`                      | Arsitektur, batas modul, alur data, background worker        | Implementasi monolitik tanpa batas domain            |
| `DESIGN.md`                             | Token warna, typography, spacing, komponen, visual style     | Style baru yang dibuat per halaman                   |
| `UI_UX_DESIGN.md`                       | Sitemap, screen behavior, user flow, responsive behavior     | Screenshot yang tidak memiliki state/interaksi jelas |
| `DEVELOPMENT_PLAN.md`                   | Urutan kerja, dependensi, milestone, DoD                     | Daftar fitur tanpa urutan                            |

## 3.1 Hierarki Keputusan

1. Ketentuan keamanan, privasi, integritas data, dan aturan bisnis pada PRD/Database/System Design tidak boleh dilanggar demi kemudahan UI.
2. UI/UX dapat disesuaikan jika mockup bertentangan dengan aturan produk.
3. Perubahan scope atau aturan bisnis harus dicatat sebagai revisi PRD atau Architecture Decision Record (ADR), bukan hanya diimplementasikan diam-diam.
4. Design token yang berubah harus diperbarui pada `DESIGN.md` agar semua halaman dan komponen mengikuti sumber yang sama.

---

# 4. Arsitektur Target dan Struktur Repository

## 4.1 Arsitektur

Gunakan **modular monolith** untuk backend dan satu React SPA untuk frontend. Background worker dapat berjalan sebagai proses terpisah dari API, tetapi tetap menggunakan codebase backend dan PostgreSQL yang sama.

```text
personal-schedule-manager/
├── docs/
│   ├── PRD_Personal_Schedule_Manager_v1.0.md
│   ├── DATABASE_DESIGN.md
│   ├── SYSTEM_DESIGN.md
│   ├── DESIGN.md
│   ├── UI_UX_DESIGN.md
│   ├── DEVELOPMENT_PLAN.md
│   ├── API_SPEC.md                 # dibuat pada Phase 0
│   ├── SCHEDULING_RULES.md         # dibuat pada Phase 0
│   ├── AI_SPEC.md                  # dibuat sebelum Phase 5
│   └── TEST_PLAN.md                # dibuat sebelum pengujian terpadu
│
├── frontend/
│   ├── public/
│   └── src/
│       ├── app/
│       ├── layouts/
│       ├── pages/
│       ├── features/
│       ├── components/
│       ├── hooks/
│       ├── lib/
│       └── styles/
│
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   └── src/
│       ├── config/
│       ├── routes/
│       ├── middlewares/
│       ├── modules/
│       ├── integrations/
│       ├── workers/
│       ├── shared/
│       └── tests/
│
├── .env.example
├── .gitignore
└── README.md
```

Struktur folder dapat bertambah ketika kebutuhan nyata muncul. Jangan membuat abstraksi atau folder kosong hanya untuk memenuhi template.

## 4.2 Stack Implementasi

| Lapisan         | Teknologi                                     | Catatan                                                                         |
| --------------- | --------------------------------------------- | ------------------------------------------------------------------------------- |
| Frontend        | React.js + Vite                               | SPA responsive                                                                  |
| Bahasa frontend | TypeScript (rekomendasi)                      | Selaras dengan contoh struktur `.tsx` di System Design; konfirmasi pada Phase 0 |
| Styling         | Tailwind CSS                                  | Terapkan design tokens dari `DESIGN.md`                                         |
| Backend         | Node.js + Express.js                          | REST API dengan prefix `/api`                                                   |
| Bahasa backend  | TypeScript (rekomendasi)                      | Kontrak dan tipe domain lebih konsisten                                         |
| ORM             | Prisma                                        | Schema dan migration                                                            |
| Database        | PostgreSQL                                    | Sumber data utama                                                               |
| Validation      | Zod                                           | Request, response internal, dan structured output AI                            |
| Server state    | TanStack Query                                | Cache dan invalidation API pada frontend                                        |
| AI              | LLM API melalui provider adapter              | Penyedia belum diputuskan                                                       |
| Background job  | DB-backed worker + `node-cron`                | Mulai sederhana; job wajib idempotent                                           |
| Notification    | In-app + Web Push                             | Push diuji setelah reminder dasar stabil                                        |
| Testing         | Vitest/Jest, Supertest, React Testing Library | Pilih runner final sekali pada Phase 0                                          |
| Version control | Git + GitHub                                  | Branch dan pull request sesuai kapasitas proyek pribadi                         |

**Catatan:** TypeScript merupakan rekomendasi implementasi karena System Design menggunakan contoh file `.ts` dan `.tsx`. Jika diputuskan menggunakan JavaScript, konsistensi dokumentasi, validation schema, dan testing tetap wajib dipertahankan.

## 4.3 Batas Modul Backend

- `auth`: registrasi, login, logout, session/cookie, dan middleware autentikasi.
- `preferences`: zona waktu, jam aktif, hari aktif, buffer, dan reminder settings.
- `categories`: kategori milik pengguna.
- `tasks`: master aktivitas dan arsip.
- `schedule-templates`: aturan recurrence mingguan.
- `occurrences`: jadwal aktual per tanggal.
- `scheduling`: conflict detection, availability, slot search, dan scoring.
- `ai-activity`: interpretasi, klarifikasi, draft, dan konfirmasi.
- `rescheduler`: proposal, approval, rejection, expiry, dan history.
- `activity-tracking`: start, complete, postpone, skip, dan activity log.
- `reminders`: pembuatan dan pengelolaan reminder/subscription.
- `analytics`: ringkasan sederhana; laporan lengkap P1.

Controller hanya menangani HTTP dan pemetaan response. Business rules berada pada service/domain layer agar dapat diuji tanpa menjalankan HTTP server.

---

# 5. Keputusan yang Harus Dikunci Sebelum Implementasi

Keputusan ini belum sepenuhnya ditentukan dalam dokumen sumber. Catat jawaban final pada `docs/DECISIONS.md` atau ADR terpisah.

| ID     | Keputusan                     | Rekomendasi awal                                                                                    | Batas waktu        |
| ------ | ----------------------------- | --------------------------------------------------------------------------------------------------- | ------------------ |
| DEC-01 | JavaScript atau TypeScript    | TypeScript untuk frontend dan backend                                                               | Phase 0            |
| DEC-02 | Package manager dan workspace | npm; frontend/backend tetap folder terpisah                                                         | Phase 0            |
| DEC-03 | Auth strategy                 | Secure HTTP-only cookie; pilih session server-side atau access/refresh cookie secara eksplisit      | Sebelum auth       |
| DEC-04 | AI provider/model             | Provider belum ditetapkan; gunakan adapter agar bisa diganti                                        | Sebelum Phase 5    |
| DEC-05 | AI data retention             | Retensi raw input dan draft ditetapkan; hindari menyimpan data melebihi kebutuhan                   | Sebelum AI rilis   |
| DEC-06 | Reminder policy               | Maksimal 3 push otomatis: -15 menit, saat mulai, +5 menit; +15 menit berupa in-app confirmation     | Sebelum Phase 7    |
| DEC-07 | Recurrence generation horizon | Mulai dari 30 hari ke depan sebagai konfigurasi awal, bukan angka hard-coded                        | Phase 3            |
| DEC-08 | Reschedule search window      | Tetapkan apakah pencarian hari yang sama dapat meluas ke beberapa hari berikutnya                   | Sebelum Phase 6    |
| DEC-09 | AI batch behavior             | Konfirmasi batch atomik; gagal satu item berarti tidak ada penyimpanan parsial                      | Sebelum Phase 5    |
| DEC-10 | Initial launch audience       | Penggunaan pribadi terlebih dahulu; data tetap terisolasi per akun                                  | Phase 0            |
| DEC-11 | Hosting/domain                | Belum ditetapkan; pilih setelah kebutuhan background worker dan PostgreSQL dipastikan               | Sebelum deployment |
| DEC-12 | Local development setup       | PostgreSQL lokal terpasang pada mesin development; frontend/backend/worker dijalankan secara native | Phase 1            |

Tidak semua keputusan perlu diselesaikan pada hari pertama. Namun, keputusan yang menjadi prasyarat sebuah fase harus sudah terkunci sebelum fase tersebut dimulai.

---

# 6. Roadmap dan Dependensi Implementasi

Urutan utama:

```mermaid
flowchart TD
    A[Phase 0: Finalisasi & API Contract] --> B[Phase 1: Project Setup]
    B --> C[Phase 2: Database & Authentication]
    C --> D[Phase 3: Activity & Templates]
    D --> E[Phase 4: Calendar & Scheduling Engine]
    E --> F[Phase 5: AI Activity Input]
    E --> G[Phase 6: Smart Rescheduler]
    F --> G
    C --> H[Phase 7: Activity Tracking & Reminder]
    E --> H
    G --> H
    H --> I[Phase 8: Testing & Release]
    I --> J[Phase 9: P1 & Improvements]
```

Fase dapat berjalan sebagian paralel setelah kontrak modul stabil. Untuk dikerjakan sendiri, jalankan satu fase dominan pada satu waktu agar konteks dan perubahan schema tetap terkendali.

## Ringkasan Fase

| Fase | Fokus                            |       Estimasi | Milestone                      |
| ---- | -------------------------------- | -------------: | ------------------------------ |
| 0    | Finalisasi keputusan dan kontrak | 3–5 hari kerja | M0 — Ready to Build            |
| 1    | Project initialization           | 3–5 hari kerja | M1 — Foundation Running        |
| 2    | Database dan authentication      |     1–2 minggu | M2 — Account & Data Foundation |
| 3    | Activity dan schedule templates  |     1–2 minggu | M3 — Activity Management       |
| 4    | Calendar dan Scheduling Engine   |     1–2 minggu | M4 — Scheduling Core           |
| 5    | AI Activity Input                |     1–2 minggu | M5 — AI Draft to Save          |
| 6    | Smart Rescheduler                |     1–2 minggu | M6 — Approved Rescheduling     |
| 7    | Tracking dan reminder            |     1–2 minggu | M7 — Activity Execution        |
| 8    | QA, hardening, deployment        |     1–2 minggu | M8 — MVP Launch                |
| 9    | P1 dan post-MVP                  |    Setelah MVP | M9 — Product Improvements      |

Estimasi keseluruhan tetap sekitar 10–16 minggu part-time, tergantung waktu belajar, debugging, integrasi layanan eksternal, dan seberapa banyak desain yang masih berubah.

---

# 7. Rincian Fase Implementasi

## Phase 0 — Finalisasi dan Build Readiness

**Tujuan:** memastikan seluruh keputusan yang dibutuhkan untuk mulai coding sudah jelas dan spesifikasi yang dipakai developer tidak saling bertentangan.

### Pekerjaan

- [x] Review PRD dan tandai semua requirement sebagai P0 atau P1.
- [x] Review Database Design, terutama relasi task-template-occurrence dan transaksi proposal.
- [x] Review System Design dan pastikan batas modul sesuai kebutuhan MVP.
- [x] Review Stitch: desktop screen inti, mobile adaptation, state AI, conflict, rescheduler, dan reminder.
- [x] Kunci penggunaan TypeScript atau JavaScript.
- [x] Kunci strategi autentikasi.
- [x] Tentukan format response API dan format error standar.
- [x] Buat `docs/API_SPEC.md` berisi endpoint, auth, request, response, pagination/filter bila ada, dan error codes.
- [x] Buat `docs/SCHEDULING_RULES.md` berisi hard constraints, soft constraints, aturan slot search, dan contoh kasus uji.
- [x] Buat `docs/DECISIONS.md` untuk keputusan yang sudah disepakati.
- [x] Buat `docs/TEST_PLAN.md` dari acceptance criteria PRD.

### Output

- Kontrak API awal.
- Keputusan stack dan auth.
- Aturan scheduler yang dapat diuji.
- Checklist kesiapan desain.
- Dokumen keputusan dan test plan awal.

### Exit Criteria

- Tidak ada keputusan terbuka yang menghalangi project setup.
- Endpoint utama dan bentuk payload dapat dipahami frontend/backend.
- Aturan Fixed/Flexible dan priority dipisahkan secara eksplisit.
- Tidak ada perbedaan yang belum diselesaikan pada reminder policy.

---

## Phase 1 — Project Initialization

**Tujuan:** membuat lingkungan pengembangan yang dapat dijalankan dan diuji secara konsisten.

### Backend

- [x] Inisialisasi project backend.
- [x] Pasang Express dan dependency dasar.
- [x] Setup TypeScript jika dipilih.
- [x] Setup ESLint dan Prettier.
- [x] Setup environment validation; aplikasi gagal start jika env penting tidak valid.
- [x] Buat `app` dan `server` terpisah.
- [x] Buat endpoint `GET /api/health`.
- [x] Siapkan centralized error handler dan response format.
- [x] Siapkan konfigurasi Prisma client tanpa membuat semua model sekaligus.

### Frontend

- [x] Inisialisasi React + Vite.
- [x] Setup TypeScript jika dipilih.
- [x] Pasang Tailwind CSS.
- [x] Setup router.
- [x] Setup TanStack Query dan query client.
- [x] Buat API client dengan base URL dari environment.
- [x] Terapkan font dan design token dari `DESIGN.md`.
- [x] Buat app shell awal: sidebar desktop, header, dan mobile navigation.
- [x] Buat route placeholder hanya untuk struktur navigasi; jangan dianggap fitur selesai.

### Environment dan Repository

- [x] Buat root README berisi cara menjalankan project.
- [x] Buat `.env.example` tanpa secret.
- [x] Buat `.gitignore` untuk `node_modules`, build output, `.env`, log, dan file lokal.
- [x] Pastikan PostgreSQL lokal terpasang dan dapat diakses dari mesin development.
- [x] Pastikan frontend, backend, dan database dapat dijalankan secara bersamaan.
- [x] Tambahkan format/lint/test scripts.

### Output

- Frontend dapat dibuka.
- Backend dapat merespons health check.
- PostgreSQL lokal dapat diakses.
- Developer dapat menjalankan project dari instruksi README.

### Exit Criteria

- Tidak ada secret yang committed.
- `lint`, `typecheck` (jika TS), dan test kosong awal berhasil.
- API health check berhasil.
- Frontend dapat memanggil API melalui konfigurasi lokal.

---

## Phase 2 — Database Foundation dan Authentication

**Tujuan:** membangun skema data inti serta akses akun yang aman.

### Database

- [x] Implementasikan enum: priority, flexibility, task status, template status, occurrence status, activity event, AI interaction status, proposal status, reminder type/status, dan enum lain sesuai Database Design.
- [x] Implementasikan tabel users dan user_preferences.
- [x] Implementasikan categories dan tasks.
- [x] Implementasikan schedule_templates dan template_days.
- [x] Implementasikan schedule_occurrences dan activity_logs.
- [x] Implementasikan AI interactions/draft items.
- [x] Implementasikan reschedule proposals/items dan schedule_history.
- [x] Implementasikan reminders dan notification_subscriptions.
- [x] Tambahkan foreign key, unique constraints, check constraints, dan index.
- [x] Tambahkan `origin_key` untuk idempotensi occurrence.
- [x] Tambahkan `version` pada occurrence untuk optimistic concurrency.
- [x] Buat migration awal dan jalankan pada database kosong.
- [x] Buat seed kategori default yang idempotent.

### Authentication

> [!NOTE]
> **Keputusan sementara (`DEC-03A`):** Fitur autentikasi (register, login, logout, session cookie, Remember Me, dan halaman login/register) **dihapus sementara** karena aplikasi sedang digunakan secara pribadi (single-user lokal). Backend menggunakan satu user workspace lokal (`local@personal.local` melalui `getOrCreateLocalUser()`), sementara tabel `users` dan relasi `user_id` tetap dipertahankan. Fitur autentikasi dan isolasi multi-user akan **dikembangkan ulang sebelum rilis publik**.

- [ ] *(Ditunda untuk rilis publik — `DEC-03A`)* Implementasikan ulang register, login, logout, session/cookie, rate limit auth, dan isolasi antar akun.

### Preferences

- [x] Buat pembacaan dan perubahan preferensi pengguna.
- [x] Validasi timezone menggunakan daftar IANA yang didukung runtime.
- [x] Validasi active start/end, active days, dan buffer minutes.
- [x] Sediakan default timezone `Asia/Jakarta`.
- [x] Buat UI onboarding/settings minimum untuk menyimpan preferensi.

### Output

- Pengguna dapat register, login, logout, dan membaca profil sendiri.
- Database memiliki migration yang dapat diulang pada environment baru.
- Preferensi dan kategori default tersimpan.

### Exit Criteria

- User A tidak dapat membaca atau memodifikasi data User B.
- Password tidak pernah disimpan dalam bentuk plaintext.
- Unique constraints dan foreign keys diuji.
- Migration berjalan dari database kosong.
- Seed dapat dijalankan ulang tanpa menghasilkan kategori duplikat.

---

## Phase 3 — Activity Management dan Schedule Templates

**Tujuan:** menyediakan fungsi inti untuk mencatat aktivitas dan mengatur pengulangan tanpa AI.

### Backend

- [x] CRUD categories (buat, edit, hapus dengan pemeriksaan dependency).
- [x] CRUD tasks.
- [x] Archive/restore task sesuai kebutuhan UX.
- [x] Validasi title, priority, flexibility, estimated duration, deadline, dan category ownership.
- [x] Implementasikan filter task berdasarkan search, category, priority, flexibility, dan status.
- [x] CRUD schedule templates.
- [x] Implementasikan weekly recurrence berdasarkan ISO weekday (1=Senin sampai 7=Minggu).
- [x] Validasi `starts_on`, `ends_on`, jam lokal, durasi, dan minimal satu repeat day.
- [x] Buat recurring occurrence generator dengan horizon konfigurasi awal (rekomendasi 30 hari).
- [x] Gunakan `origin_key` dan unique constraint agar generator aman dijalankan ulang.
- [x] Pastikan perubahan/pause template tidak menghapus occurrence historis.
- [x] Tetapkan aturan untuk occurrence mendatang yang belum dimulai ketika template diubah.

### Frontend

- [x] Buat My Activities list.
- [x] Buat search dan filter.
- [x] Buat Activity Form: title, category, priority, flexibility, duration, deadline, notes.
- [x] Buat pilihan `Jadwalkan sekarang` atau `Simpan tanpa waktu`.
- [x] Buat Activity Detail: definisi aktivitas, jadwal mendatang, riwayat aktual.
- [x] Buat Schedule Templates list.
- [x] Buat Template Editor dengan repeat day chips, jam, durasi, rentang tanggal, status, dan preview occurrence.
- [x] Pastikan label dan kontrol sesuai format Indonesia/24 jam.

### Testing

- [x] Unit test validasi task.
- [x] Integration test CRUD dan ownership.
- [x] Test kategori yang masih dipakai tidak terhapus secara cascade.
- [x] Test recurrence hari yang dipilih.
- [x] Test generator dijalankan dua kali tanpa occurrence duplikat.
- [x] Test pause/edit template menjaga riwayat.

### Output

Pengguna dapat mengelola aktivitas satu kali dan aktivitas berulang secara manual.

### Exit Criteria

- CRUD dan filter berjalan.
- Task dan occurrence tidak tercampur.
- Recurrence bekerja untuk semua hari ISO.
- Generator idempotent.
- Tanggal dan jam lokal ditafsirkan dengan timezone akun/template.

---

## Phase 4 — Calendar dan Scheduling Engine

**Tujuan:** menampilkan jadwal serta membangun kemampuan menentukan slot dan mendeteksi konflik secara deterministik.

### Scheduling Engine

- [x] Buat domain function murni untuk overlap detection.
- [x] Buat time interval utilities dengan timezone-aware conversion.
- [x] Buat active window calculation per hari.
- [x] Buat occupied intervals berdasarkan occurrence aktif.
- [x] Perlakukan Fixed, Completed, dan In Progress sebagai occurrence yang tidak boleh dipindah oleh engine.
- [x] Implementasikan buffer time.
- [x] Implementasikan slot search dalam search window yang ditentukan.
- [x] Implementasikan hard constraints sebelum soft scoring.
- [x] Implementasikan rule-based scoring awal.
- [x] Kembalikan kandidat slot beserta alasan dan `no_valid_slot` bila tidak ada slot.
- [x] Buat test untuk batas interval (mis. satu event berakhir tepat saat event lain mulai), durasi, active hours, deadline, dan buffer.

### Calendar API dan UI

- [x] Implementasikan endpoint daily schedule.
- [x] Implementasikan endpoint weekly schedule.
- [x] Pastikan query hanya mengambil occurrence pada rentang tanggal yang relevan.
- [x] Buat Day View sebagai kalender utama.
- [x] Buat Week View dengan kolom yang tetap terbaca pada desktop.
- [x] Buat selected event detail.
- [x] Tampilkan Fixed/Flexible, priority, status, dan conflict marker dengan ikon/teks, bukan warna saja.
- [x] Tampilkan unscheduled activities terpisah dari time grid.
- [x] Buat empty/loading/error states.
- [x] Buat responsive mobile: date strip + agenda harian untuk Week View.

### Testing

- [x] Test overlap detection untuk interval yang bertumpuk.
- [x] Test interval yang bersentuhan tetapi tidak overlap.
- [x] Test timezone Asia/Jakarta dan tanggal lintas tengah malam bila didukung.
- [x] Test fixed event tidak dapat digeser.
- [x] Test aktivitas di luar jam aktif sesuai pengecualian produk.
- [x] Test tidak ada slot yang valid.

### Output

Kalender harian dan mingguan menampilkan jadwal aktual; sistem dapat memeriksa konflik dan menawarkan slot valid.

### Exit Criteria

- Tidak ada overlap yang tidak terdeteksi dalam skenario uji.
- Tidak ada event Fixed/Completed/In Progress yang dipindahkan engine.
- Semua slot yang diberikan engine memenuhi hard constraints.
- Tampilan kalender dapat dipakai pada desktop dan mobile.

---

## Phase 5 — AI Activity Input

**Tujuan:** mengubah kalimat bahasa Indonesia menjadi draft aktivitas yang valid, dapat diedit, dan baru disimpan setelah konfirmasi.

### Persiapan AI

- [x] Finalisasi `docs/AI_SPEC.md`.
- [x] Pilih provider/model sesuai keputusan DEC-04. OpenRouter, lewat adapter; model dari env.
- [x] Buat provider adapter/interface agar provider dapat diganti.
- [x] Simpan API key di environment/secrets, bukan frontend.
- [x] Buat prompt dengan batasan: jangan mengarang tanggal/jam/durasi; gunakan null untuk informasi yang tidak diketahui.
- [x] Tentukan structured output schema.
- [x] Validasi output provider dengan Zod.
- [x] Tetapkan timeout, retry terbatas, dan rate limit.

### Backend AI Interaction

- [x] Implementasikan `POST /api/ai/parse-activity`.
- [x] Ambil reference date/time dari server saat request diterima.
- [x] Ambil timezone akun dari preferences; jangan mempercayai timezone sembarang dari client.
- [x] Simpan interaction dan status processing.
- [x] Panggil provider adapter.
- [x] Validasi, normalisasi, dan simpan draft items.
- [x] Implementasikan clarification state dengan batas putaran.
- [x] Implementasikan update/delete draft item.
- [x] Periksa konflik awal melalui Scheduling Engine.
- [x] Implementasikan konfirmasi berdasarkan draft ID milik user.
- [x] Saat konfirmasi, baca ulang draft dari database dan validasi ulang.
- [x] Simpan task/template/occurrence/reminder dalam satu transaksi atomik.
- [x] Ubah status interaction menjadi confirmed hanya ketika transaksi berhasil.
- [x] Pertahankan draft ketika penyimpanan gagal.
- [x] Implementasikan expiry draft.

### Frontend AI

- [x] Buat AI composer dari Dashboard dan halaman AI Assistant.
- [x] Buat processing skeleton.
- [x] Buat clarification screen dengan satu pertanyaan utama pada satu waktu.
- [x] Buat draft preview dengan edit/remove per item.
- [x] Pisahkan kategori, priority, flexibility, dan occurrence status.
- [x] Tampilkan waktu kosong sebagai `Belum dijadwalkan`.
- [x] Buat conflict review dengan detail nama aktivitas, tanggal, dan jam benturan.
- [x] Sediakan `Ubah waktu`, `Simpan tanpa jadwal`, dan `Minta rekomendasi penyesuaian`.
- [x] Buat batch confirmation.
- [x] Buat save success dan save failure state.
- [x] Pertahankan raw input dan draft ketika provider/API gagal.

### Testing

- [x] Dataset uji bahasa Indonesia: tanggal relatif/absolut, jam, durasi, recurrence, multi-activity, typo, dan input ambigu.
- [x] Test AI tidak mengisi jam yang tidak disebutkan tanpa instruksi penjadwalan.
- [x] Test schema output invalid tidak pernah tersimpan.
- [x] Test klarifikasi tidak menanyakan field opsional yang memiliki default aman.
- [x] Test draft milik user lain tidak dapat diakses.
- [x] Test confirmation idempotent dan tidak menggandakan task/occurrence.
- [x] Test batch atomic: kegagalan satu item tidak menghasilkan partial save.
- [x] Test AI provider timeout/failure mempertahankan draft/input.

### Output

Pengguna dapat memasukkan aktivitas dengan kalimat natural, memeriksa draft, memperbaiki hasil, dan menyimpannya secara aman.

### Exit Criteria

- Hasil AI selalu melewati validasi backend.
- Draft tidak menjadi jadwal aktif sebelum konfirmasi.
- Tidak ada waktu yang dikarang oleh AI.
- Save failure tidak kehilangan input.
- Acceptance test AI pada PRD lulus.

---

## Phase 6 — Smart Rescheduler

**Tujuan:** memberikan rekomendasi perubahan jadwal dengan alasan yang dapat dipahami dan persetujuan eksplisit pengguna.

### Backend

- [x] Definisikan pemicu rescheduling: aktivitas baru bentrok, aktivitas terlambat, postponed/skipped yang meminta slot, atau perubahan aktual.
- [x] Identifikasi occurrence yang benar-benar terdampak.
- [x] Kecualikan Fixed, Completed, dan In Progress dari occurrence yang akan dipindah.
- [x] Cari kandidat slot menggunakan Scheduling Engine.
- [x] Urutkan kandidat berdasarkan scoring dan disruption cost.
- [x] Buat proposal dengan status pending dan masa berlaku.
- [x] Simpan proposal items: waktu lama, waktu baru, tanggal lama/baru, expected version, alasan.
- [x] Buat endpoint detail proposal.
- [x] Buat edit proposal yang memvalidasi ulang kandidat.
- [x] Implementasikan reject.
- [x] Implementasikan expiry job.
- [x] Implementasikan approval dengan transaction, lock, ownership check, status check, expiry check, dan version check.
- [x] Revalidate seluruh konflik tepat sebelum commit.
- [x] Jika occurrence berubah, tandai proposal stale; jangan menerapkan perubahan parsial.
- [x] Simpan `schedule_history` dalam transaksi yang sama.
- [x] Batalkan dan buat ulang reminder yang terdampak setelah approval.

### Frontend

- [x] Buat pending proposal panel pada Dashboard.
- [x] Buat detail proposal dengan before/after comparison.
- [x] Tampilkan jumlah aktivitas terdampak.
- [x] Tampilkan alasan per perubahan.
- [x] Tampilkan bahwa Fixed dan Completed tidak berubah.
- [x] Buat action `Terapkan perubahan`, `Edit rekomendasi`, `Tolak`.
- [x] Buat stale state dengan `Hitung ulang rekomendasi` dan tanpa tombol approve.
- [x] Cegah double submit saat approval.
- [x] Perbarui kalender hanya setelah server mengembalikan sukses.

### Testing

- [x] Proposal pending tidak mengubah occurrence aktif.
- [x] Reject menjaga jadwal lama.
- [x] Approval mengubah semua item dalam satu transaksi.
- [x] Satu item gagal menyebabkan seluruh transaksi rollback.
- [x] Version mismatch membuat proposal stale.
- [x] Proposal expired tidak dapat disetujui.
- [x] Dua approval request tidak menghasilkan perubahan ganda.
- [x] Fixed/Completed/In Progress tidak dapat menjadi item pindah.
- [x] Reminder lama dibatalkan dan jadwal baru dibuat setelah approval.

### Output

Pengguna dapat meninjau dan menyetujui rekomendasi rescheduling yang aman.

### Exit Criteria

- [x] Tidak ada silent rescheduling.
- [x] Proposal selalu memiliki before/after dan alasan.
- [x] Persetujuan mengulang validasi pada data terbaru.
- [x] Atomicity dan optimistic concurrency lulus pengujian.

### Sisa Pekerjaan Phase 6

Tidak ada sisa pekerjaan Phase 6.

---

## Phase 7 — Activity Tracking dan Reminder

**Tujuan:** mendukung pelaksanaan aktivitas dan mengirim pengingat dengan fallback yang dapat diandalkan.

### Activity Tracking

- [x] Implementasikan state transition `scheduled → in_progress → completed`.
- [x] Implementasikan postpone dan skip sesuai aturan PRD.
- [x] Catat actual start/end.
- [x] Buat activity log append-only.
- [x] Validasi perubahan status di backend.
- [x] Hitung `overdue` sebagai kondisi turunan, bukan status utama tersimpan.
- [x] Ketika durasi aktual memengaruhi event berikutnya, tawarkan analisis rescheduling.

### Reminder Service

- [x] Hitung reminder dari planned start dan user settings.
- [x] Buat reminder idempotent menggunakan `dedupe_key`.
- [x] Terapkan konfigurasi maksimal tiga push otomatis.
- [x] Implementasikan in-app confirmation pada follow-up 15 menit bila diputuskan demikian.
- [x] Batalkan reminder ketika occurrence dibatalkan, dipindah, atau selesai.
- [x] Buat worker yang meng-claim job dengan lock agar dua worker tidak memproses job yang sama.
- [x] Implementasikan retry terbatas dan error code aman.
- [x] Tangani expired/invalid Web Push subscription.
- [x] Tambahkan catch-up behavior ketika worker kembali aktif.

### Web Push

- [x] Buat endpoint subscribe/unsubscribe.
- [x] Implementasikan VAPID key di server environment.
- [x] Buat Service Worker receiver.
- [x] Minta izin hanya setelah pengguna melakukan tindakan yang relevan.
- [x] Tampilkan Granted, Denied, Not Requested, atau Unsupported.
- [x] Sediakan in-app fallback jika push tidak tersedia/ditolak.
- [ ] Uji pada browser dan perangkat target yang benar-benar digunakan.

### Frontend

- [x] Buat reminder UI dan in-app prompt.
- [x] Buat in-progress panel dengan planned time dan actual start.
- [x] Buat action `Mulai sekarang`, `Tunda 10 menit`, `Jadwalkan ulang`, `Lewati`, `Selesaikan`.
- [x] Buat dialog postpone dan skip dengan alasan opsional.
- [x] Tampilkan status aktivitas secara netral.

### Testing

- [x] Test reminder timing.
- [x] Test dedupe key mencegah duplikasi.
- [x] Test worker lock mencegah double processing.
- [x] Test perubahan jadwal membatalkan reminder lama.
- [x] Test browser menolak permission dan in-app fallback tetap berjalan.
- [x] Test occurrence completed tidak menerima reminder yang tidak relevan.
- [x] Test worker recovery/catch-up.

### Output

Pengguna dapat menjalankan dan menandai aktivitas; pengingat diproses server-side dan ditampilkan melalui kanal yang didukung.

### Exit Criteria

- [x] Status dan activity log konsisten.
- [x] Reminder tidak terkirim ganda akibat job retry.
- [x] Reminder lama tidak tetap aktif setelah jadwal berubah.
- [x] In-app fallback tetap berfungsi tanpa Web Push.

---

## Phase 8 — Testing Terpadu, Hardening, dan Deployment

**Tujuan:** memastikan seluruh alur MVP bekerja bersama dan dapat digunakan pada lingkungan produksi.

### Testing

- [x] Lengkapi `docs/TEST_PLAN.md` berdasarkan requirement ID PRD.
- [x] Jalankan unit test untuk domain rules dan utility waktu.
- [x] Jalankan integration test endpoint dengan database test.
- [ ] Jalankan end-to-end flow register → create task → schedule → AI draft → confirm → reschedule → approve → reminder → complete.
- [x] Uji account ownership untuk semua resource privat.
- [x] Uji error provider AI, database, dan notification service.
- [ ] Uji responsive layout pada 1440, 1024, 834, 390, dan 360 px.
- [ ] Uji keyboard navigation dan visible focus pada alur utama.
- [ ] Uji timezone, daylight changes untuk zona waktu yang kelak didukung, dan tanggal lintas hari.
- [x] Uji database backup dan restore.

### Security dan Reliability

- [ ] Pastikan HTTPS.
- [x] Pastikan secret hanya di environment/secrets manager.
- [x] Pastikan cookie flags sesuai strategi auth.
- [x] Terapkan CSRF protection jika menggunakan cookie auth dan diperlukan.
- [x] Terapkan rate limit pada auth, AI, dan endpoint sensitif.
- [x] Pastikan error response tidak membocorkan stack trace atau secret.
- [x] Pastikan log tidak menyimpan password, token, prompt sensitif, atau data yang tidak perlu.
- [ ] Pastikan database backup aktif (belum ada jadwal production).
- [x] Pastikan worker dapat dipantau dan restart tanpa menggandakan job.

### Deployment

- [ ] Pilih hosting frontend, backend API, worker, dan PostgreSQL.
- [ ] Setup domain dan HTTPS.
- [ ] Setup production environment variables.
- [ ] Jalankan database migration melalui prosedur deployment yang aman.
- [ ] Deploy frontend dan API.
- [ ] Deploy/aktifkan worker sebagai proses persisten.
- [ ] Konfigurasi VAPID dan AI provider key.
- [ ] Tambahkan health check dan error monitoring.
- [ ] Uji alur utama pada production/staging.
- [ ] Siapkan prosedur rollback dan restore.

### Output

MVP dapat digunakan melalui browser desktop dan mobile pada lingkungan produksi.

### Exit Criteria

- Semua acceptance criteria P0 lulus.
- Tidak ada bug blocker atau critical pada alur utama.
- Migrasi dan backup tervalidasi.
- Worker dan notifikasi memiliki fallback/monitoring.
- Pengguna dapat menjalankan seluruh alur inti.

---

## Phase 9 — Post-MVP dan P1

Dikerjakan setelah MVP stabil:

- [ ] Productivity Report lebih lengkap.
- [ ] PWA manifest dan installability.
- [ ] Offline read-only behavior jika diperlukan.
- [ ] Calendar sync setelah aturan konflik integrasi ditetapkan.
- [ ] Optimasi AI usage dan prompt berdasarkan data penggunaan yang diizinkan.
- [ ] Preferensi produktivitas berdasarkan pola yang benar-benar tercatat.
- [ ] Aplikasi desktop bila ada kebutuhan nyata.
- [ ] Evaluasi kebutuhan queue/Redis berdasarkan volume worker.

---

# 8. Task Breakdown Lintas Modul

Bagian ini dipakai untuk memantau pekerjaan secara lebih granular. Task yang bergantung pada fase sebelumnya tidak boleh ditandai selesai sebelum dependency terpenuhi.

## 8.1 Foundation

- [ ] `DEV-001` Buat repository dan struktur folder.
- [ ] `DEV-002` Setup frontend toolchain.
- [ ] `DEV-003` Setup backend toolchain.
- [ ] `DEV-004` Setup dan verifikasi PostgreSQL lokal.
- [ ] `DEV-005` Setup environment validation.
- [ ] `DEV-006` Setup lint, format, typecheck, dan test scripts.
- [ ] `DEV-007` Buat API health check.
- [ ] `DEV-008` Buat shared UI tokens dari `DESIGN.md`.
- [ ] `DEV-009` Buat app shell responsive.

## 8.2 Data dan Auth

- [ ] `DEV-010` Implementasikan Prisma schema dan enum.
- [ ] `DEV-011` Buat migration awal.
- [ ] `DEV-012` Buat seed kategori bawaan.
- [x] `DEV-013` Implementasikan register.
- [x] `DEV-014` Implementasikan login/logout.
- [x] `DEV-015` Implementasikan auth middleware dan ownership guard.
- [ ] `DEV-016` Implementasikan user preferences.

## 8.3 Activities dan Schedule

- [ ] `DEV-017` Implementasikan category CRUD.
- [ ] `DEV-018` Implementasikan task CRUD dan archive.
- [ ] `DEV-019` Implementasikan search/filter task.
- [ ] `DEV-020` Implementasikan template CRUD.
- [ ] `DEV-021` Implementasikan weekly recurrence generator.
- [ ] `DEV-022` Implementasikan occurrence idempotency.
- [ ] `DEV-023` Implementasikan daily schedule API.
- [ ] `DEV-024` Implementasikan weekly schedule API.
- [ ] `DEV-025` Implementasikan Calendar Day dan Week UI.
- [ ] `DEV-026` Implementasikan time utilities dan overlap detection.
- [ ] `DEV-027` Implementasikan availability/slot search.
- [ ] `DEV-028` Implementasikan rule-based slot scoring.

## 8.4 AI dan Rescheduler

- [ ] `DEV-029` Finalisasi AI specification dan JSON schema.
- [ ] `DEV-030` Implementasikan LLM provider adapter.
- [ ] `DEV-031` Implementasikan parse activity endpoint.
- [ ] `DEV-032` Implementasikan clarification flow.
- [ ] `DEV-033` Implementasikan editable AI draft items.
- [ ] `DEV-034` Implementasikan AI confirmation transaction.
- [ ] `DEV-035` Implementasikan conflict review.
- [x] `DEV-036` Implementasikan reschedule proposal generator.
- [x] `DEV-037` Implementasikan proposal edit/reject/expiry.
- [x] `DEV-038` Implementasikan proposal approval dengan version check.
- [x] `DEV-039` Implementasikan schedule history.

## 8.5 Tracking, Reminder, dan Release

- [ ] `DEV-040` Implementasikan occurrence state transitions.
- [ ] `DEV-041` Implementasikan activity logs.
- [ ] `DEV-042` Implementasikan reminder creation dan dedupe.
- [ ] `DEV-043` Implementasikan DB-backed reminder worker.
- [ ] `DEV-044` Implementasikan Web Push subscription.
- [ ] `DEV-045` Implementasikan Service Worker.
- [ ] `DEV-046` Implementasikan in-app reminder fallback.
- [ ] `DEV-047` Implementasikan dashboard summary.
- [ ] `DEV-048` Implementasikan integration/E2E tests.
- [ ] `DEV-049` Lakukan security dan responsive review.
- [ ] `DEV-050` Setup production deployment, backup, dan monitoring.

---

# 9. API Contract dan Integrasi Frontend/Backend

`API_SPEC.md` perlu dibuat pada Phase 0 dan menjadi kontrak antara frontend dan backend. Minimal setiap endpoint mendefinisikan:

- Method dan path.
- Authentication requirement.
- Request params/body.
- Response sukses.
- Error code dan status HTTP.
- Validasi field.
- Ownership rule.
- Efek samping/transaksi.
- Idempotency/concurrency rule bila relevan.

## 9.1 Domain API yang Dibutuhkan

- Authentication dan current user.
- Preferences dan categories.
- Tasks dan archive.
- Schedule templates.
- Daily/weekly schedules.
- AI parse, clarify, draft edit/delete, confirm, cancel.
- Scheduling availability/conflict.
- Reschedule analyze, detail, edit, approve, reject.
- Occurrence start, complete, postpone, skip.
- Reminder subscription dan settings.
- Productivity summary.

## 9.2 Standar Response

Tetapkan satu bentuk response konsisten, misalnya:

```json
{
  "data": {},
  "meta": null
}
```

Error juga harus konsisten, misalnya:

```json
{
  "error": {
    "code": "SCHEDULE_CONFLICT",
    "message": "Jadwal bertabrakan dengan aktivitas lain.",
    "details": {}
  }
}
```

Contoh di atas bersifat usulan format. Bentuk final harus dikunci dalam `API_SPEC.md` sebelum frontend dan backend mengimplementasikan kontrak yang sama.

---

# 10. Strategi Pengujian

## 10.1 Unit Test

Fokus pada fungsi domain tanpa database/HTTP:

- Timezone conversion dan formatting.
- Date parsing boundaries.
- Interval overlap.
- Active window calculation.
- Buffer time.
- Slot candidate generation.
- Slot scoring.
- Recurrence day matching.
- Occurrence status transitions.
- Reminder time calculation.
- AI output normalization/validation.

## 10.2 Integration Test

Fokus pada service dan database:

- Ownership dan authorization.
- Task/category constraints.
- Template → occurrence generation.
- Idempotency origin key.
- AI interaction → draft → confirmation transaction.
- Proposal → approval/rejection/stale.
- Occurrence update + activity log atomicity.
- Reminder claiming/deduplication.

## 10.3 End-to-End Test

Skenario utama:

1. Register dan onboarding.
2. Membuat aktivitas Fixed seperti kuliah.
3. Membuat aktivitas Flexible seperti belajar programming.
4. Membuat template mingguan.
5. Melihat hasil pada Calendar Day dan Week.
6. Memasukkan aktivitas melalui AI.
7. Menjawab klarifikasi bila ada.
8. Mengedit draft dan mengonfirmasi.
9. Menambahkan aktivitas mendadak yang menimbulkan konflik.
10. Meninjau proposal rescheduling.
11. Menolak proposal dan memastikan jadwal tetap.
12. Membuat proposal baru dan menyetujuinya.
13. Memulai/menyelesaikan aktivitas.
14. Memastikan reminder dan history konsisten.

## 10.4 Responsive Test

| Viewport | Tujuan                            |
| -------: | --------------------------------- |
|  1440 px | Desktop utama                     |
|  1024 px | Desktop sempit / tablet landscape |
|   834 px | Tablet                            |
|   390 px | Mobile utama                      |
|   360 px | Mobile minimum                    |

Periksa overflow, keterbacaan calendar, modal/sheet, bottom navigation, form, dan touch target minimal 44 × 44 px.

---

# 11. Definition of Ready dan Definition of Done

## 11.1 Definition of Ready (DoR)

Sebuah task boleh mulai dikerjakan jika:

- [ ] Tujuan task jelas.
- [ ] Requirement/acceptance criteria terkait dapat ditelusuri ke PRD atau dokumen spesifikasi.
- [ ] Input dan output yang diharapkan diketahui.
- [ ] Dependency telah selesai atau tersedia.
- [ ] Perubahan database/API sudah direncanakan bila diperlukan.
- [ ] State UI (normal, loading, empty, error, success) ditentukan sesuai kebutuhan.
- [ ] Tidak ada keputusan terbuka yang menghalangi implementasi.

## 11.2 Definition of Done (DoD)

Sebuah fitur dianggap selesai jika:

- [ ] Acceptance criteria terpenuhi.
- [ ] Validasi frontend dan backend tersedia sesuai kebutuhan.
- [ ] Otorisasi dan ownership diterapkan untuk data privat.
- [ ] Error, loading, empty, dan success state ditangani.
- [ ] Unit/integration tests yang relevan lulus.
- [ ] UI responsif pada viewport target.
- [ ] Tidak ada secret di repository.
- [ ] Dokumentasi endpoint/aturan diperbarui.
- [ ] Tidak merusak alur utama yang telah selesai.
- [ ] Perubahan sudah direview dan dicommit.

---

# 12. Workflow Pengembangan dengan AI Coding Assistant

AI coding assistant boleh membantu menulis kode, tetapi spesifikasi dan keputusan arsitektur tetap mengendalikan proses.

## 12.1 Siklus Kerja per Task

1. Pilih satu ID task dari Task Breakdown.
2. Baca dokumen relevan sebelum mengubah kode.
3. Minta AI menjelaskan rencana perubahan singkat sebelum implementasi jika task menyentuh banyak file.
4. Batasi implementasi pada satu vertical slice atau satu domain kecil.
5. Minta AI menambahkan/menyesuaikan test.
6. Jalankan lint, typecheck, test, dan aplikasi secara lokal.
7. Periksa diff dan migration secara manual.
8. Commit perubahan dengan pesan yang menjelaskan hasil.
9. Tandai task selesai hanya setelah DoD terpenuhi.

## 12.2 Aturan Prompt untuk AI Coding Assistant

Setiap instruksi implementasi sebaiknya menyertakan:

- Nama task dan ID.
- File/dokumen sumber yang harus dibaca.
- Scope yang boleh diubah.
- Acceptance criteria.
- File/folder yang tidak boleh disentuh tanpa alasan.
- Test yang harus ditambahkan.
- Larangan mengubah business rule di luar task.

Contoh prompt:

```text
Implementasikan DEV-018: Task CRUD.

Baca terlebih dahulu:
- docs/PRD_Personal_Schedule_Manager_v1.0.md
- docs/DATABASE_DESIGN.md
- docs/SYSTEM_DESIGN.md
- docs/API_SPEC.md

Scope:
- Backend task routes, controller, service, validation schema.
- Prisma Task model jika belum tersedia pada migration aktif.
- Integration tests untuk create, list, update, archive, dan ownership.

Acceptance criteria:
- User hanya dapat mengakses task miliknya.
- Title wajib dan di-trim.
- Priority hanya critical/important/normal/optional.
- Flexibility hanya fixed/flexible.
- Kategori harus dimiliki user yang sama.
- Archive tidak menghapus occurrence/history.

Jangan mengimplementasikan AI, calendar, atau rescheduler pada task ini.
Jangan mengubah schema di luar kebutuhan tanpa menjelaskan alasannya.
Jalankan test yang relevan dan laporkan file yang berubah.
```

## 12.3 Aturan Git

- Gunakan branch `main` untuk versi stabil.
- Gunakan branch kerja seperti `feat/auth`, `feat/task-crud`, atau `fix/occurrence-duplicate`.
- Commit setiap vertical slice yang sudah dites.
- Jangan commit `.env`, API keys, database dump berisi data pribadi, atau file hasil build.
- Review generated code dan migrations sebelum merge.

---

# 13. Risiko dan Mitigasi Pengembangan

| Risiko                                      | Dampak                          | Mitigasi                                                                    |
| ------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------- |
| Scope MVP melebar                           | Waktu pengembangan membengkak   | Kunci P0/P1; fitur baru masuk backlog                                       |
| Schema berubah berulang                     | Migration dan API tidak stabil  | Finalisasi entitas inti sebelum Phase 2; perubahan melalui migration        |
| AI salah menafsirkan input                  | Jadwal keliru                   | Structured output, Zod, draft preview, confirmation                         |
| AI provider sulit diganti                   | Ketergantungan vendor           | Provider adapter                                                            |
| Timezone/date bug                           | Jadwal bergeser                 | Satu utilitas waktu terpusat dan automated tests                            |
| Recurrence membuat duplikasi                | Kalender berisi event ganda     | `origin_key`, unique constraint, idempotent worker                          |
| Rescheduler race condition                  | Jadwal tidak konsisten          | expected version, lock, revalidate, transaction                             |
| Reminder duplikat/terlewat                  | Pengguna kehilangan kepercayaan | DB-backed job state, dedupe key, retry, catch-up                            |
| Web Push tidak didukung                     | Pengingat tidak tampil          | In-app fallback dan status permission                                       |
| AI coding assistant mengubah terlalu banyak | Regression dan arsitektur kacau | Task kecil, scope prompt, tests, review diff                                |
| UI Figma belum final                        | Implementasi UI berulang        | Mulai dari komponen dan screen yang sudah disetujui; catat perubahan design |

---

# 14. Milestone dan Kriteria Rilis

| Milestone                      | Kriteria selesai                                                           |
| ------------------------------ | -------------------------------------------------------------------------- |
| M0 — Ready to Build            | Keputusan awal terkunci; API/spec/test plan tersedia                       |
| M1 — Foundation Running        | Frontend, backend, PostgreSQL, tooling dapat dijalankan lokal              |
| M2 — Account & Data Foundation | Auth, preferences, categories, migrations, ownership lulus                 |
| M3 — Activity Management       | Task CRUD, archive, templates, recurrence, occurrence generator lulus      |
| M4 — Scheduling Core           | Calendar Day/Week, overlap detection, slot search lulus                    |
| M5 — AI Activity Input         | Parse, clarification, draft edit, confirm/cancel lulus                     |
| M6 — Smart Rescheduler         | Proposal preview, approve/reject, stale, transaction/history lulus         |
| M7 — Activity Execution        | Tracking, reminder worker, in-app fallback, Web Push sesuai dukungan lulus |
| M8 — MVP Launch                | E2E P0 lulus, security review, deployment, backup/monitoring siap          |

## 14.1 Release Gate MVP

Jangan menyatakan MVP siap rilis sebelum seluruh kondisi berikut terpenuhi:

- [ ] Register/login/logout berjalan aman.
- [ ] Data tiap akun terisolasi.
- [ ] Task dan template dapat dikelola.
- [ ] Occurrence berulang tidak duplikat.
- [ ] Calendar Day dan Week dapat digunakan.
- [ ] Conflict detection lulus skenario uji.
- [ ] AI tidak menyimpan sebelum konfirmasi.
- [ ] AI failure tidak menghilangkan draft/input.
- [ ] Rescheduler tidak mengubah jadwal sebelum approval.
- [ ] Proposal stale tidak dapat diterapkan.
- [ ] Status aktivitas dan activity log konsisten.
- [ ] Reminder idempotent dan in-app fallback tersedia.
- [ ] Layout desktop dan mobile lolos responsive test.
- [ ] Backup, error logging, dan deployment sudah diverifikasi.

---

# 15. Langkah Implementasi Pertama

Setelah dokumen ini ditinjau, mulai dengan urutan berikut. Jangan langsung meminta AI coding assistant membangun seluruh aplikasi dalam satu prompt.

## Sprint 0 — Finalisasi teknis

1. Pastikan file PRD, Database Design, System Design, DESIGN, dan UI/UX Design berada pada folder `docs/` repository.
2. Putuskan TypeScript atau JavaScript.
3. Putuskan strategi autentikasi.
4. Buat `API_SPEC.md` untuk endpoint auth, preferences, categories, dan tasks terlebih dahulu.
5. Buat daftar keputusan terbuka di `DECISIONS.md`.

## Sprint 1 — Project setup

1. Buat repository dan folder frontend/backend.
2. Setup React + Vite + Tailwind.
3. Setup Express + konfigurasi environment.
4. Setup PostgreSQL lokal dan konfigurasi koneksi.
5. Setup Prisma dan koneksi database.
6. Buat health check API.
7. Buat app shell berdasarkan komponen Figma yang sudah disetujui.
8. Pastikan semua service berjalan lokal.

## Sprint 2 — Database dan authentication

1. Implementasikan schema inti.
2. Jalankan migration pertama.
3. Buat seed kategori default.
4. Implementasikan register/login/logout.
5. Implementasikan ownership middleware.
6. Implementasikan preferences.
7. Tambahkan tests untuk auth dan isolasi data.

Setelah Sprint 2 lulus, lanjutkan ke Activity Management. Jangan mulai integrasi AI sebelum Tasks, Occurrences, dan aturan waktu memiliki struktur yang stabil.

---

# 16. Ringkasan Arahan

Personal Schedule Manager dikembangkan sebagai modular monolith dengan React + Vite pada frontend, Node.js + Express pada backend, dan PostgreSQL + Prisma sebagai penyimpanan data. Implementasi dilakukan berurutan: finalisasi kontrak → project setup → database/auth → aktivitas/template → kalender/scheduling engine → AI input → rescheduler → tracking/reminder → testing/deployment.

Keberhasilan MVP bukan diukur dari jumlah halaman atau kecanggihan AI, melainkan dari alur inti yang dapat dipercaya: pengguna memasukkan aktivitas, sistem menyusun dan memeriksa jadwal, perubahan disajikan sebagai proposal, pengguna menyetujui keputusan, dan pelaksanaan aktivitas tercatat dengan konsisten.
