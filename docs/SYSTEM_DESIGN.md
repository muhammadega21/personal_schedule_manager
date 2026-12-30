# System Design

## Personal Schedule Manager

| Informasi | Keterangan |
|---|---|
| Dokumen | `SYSTEM_DESIGN.md` |
| Versi | 1.0 |
| Berdasarkan | `PRD_Personal_Schedule_Manager_v1.0.md` dan `DATABASE_DESIGN.md` |
| Arsitektur | Modular Monolith + Background Worker |
| Platform | Responsive Web Application |
| Frontend | React.js + Vite + Tailwind CSS |
| Backend | Node.js + Express.js |
| Database | PostgreSQL + Prisma |
| Integrasi AI | LLM API melalui backend adapter |
| Status | Rancangan teknis awal untuk MVP |

> Dokumen ini menjelaskan bagaimana komponen sistem berinteraksi dan bagaimana alur utama dijalankan. Detail kolom dan constraint database berada di `DATABASE_DESIGN.md`; kebutuhan produk dan acceptance criteria berada di `PRD_Personal_Schedule_Manager_v1.0.md`.

---

# 1. Tujuan System Design

System Design menjadi pedoman implementasi agar fitur Personal Schedule Manager dibangun dengan pembagian tanggung jawab yang jelas, konsisten, dan dapat diuji.

Fokus rancangan:

1. Memisahkan frontend, API, integrasi AI, Scheduling Engine, database, dan background worker.
2. Menjamin AI hanya menginterpretasikan bahasa alami dan tidak menjadi sumber kebenaran jadwal.
3. Menjamin jadwal tidak berubah sebelum pengguna menyetujui proposal.
4. Menjamin aktivitas berulang menghasilkan occurrence secara aman tanpa duplikasi.
5. Menangani reminder meskipun halaman web tidak sedang dibuka.
6. Menyediakan batas modul yang cukup jelas tanpa membuat arsitektur MVP menjadi terlalu kompleks.

## 1.1 Keputusan Arsitektur Utama

| Area | Keputusan |
|---|---|
| Backend architecture | Modular monolith |
| API style | REST API versi `/api` |
| Frontend | React SPA dengan Vite |
| Data access | Prisma ORM + PostgreSQL |
| AI | Provider adapter di backend |
| AI output | Structured JSON yang divalidasi Zod |
| Scheduling | Rule-based deterministic engine |
| Rescheduling | Proposal → preview → user approval → transaction |
| Background processing | DB-backed worker; `node-cron` untuk trigger awal |
| Notifications | In-app reminder terlebih dahulu; Web Push jika izin/perangkat mendukung |
| Deployment | Frontend dan API terpisah; worker dapat berjalan sebagai proses backend terpisah |

**Mengapa modular monolith?** MVP belum membutuhkan microservices. Modul yang terpisah secara kode sudah cukup untuk menjaga keteraturan dan memungkinkan ekstraksi service di masa depan jika skala benar-benar memerlukannya.

---

# 2. Gambaran Arsitektur Tingkat Tinggi

```mermaid
flowchart TB
    USER["Pengguna<br/>Browser Desktop / Mobile"]
    subgraph CLIENT["Frontend Layer"]
      APP["React + Vite SPA"]
      SW["Service Worker<br/>Web Push Receiver"]
    end
    subgraph SERVER["Application Layer"]
      API["Express REST API"]
      AUTH["Auth & Authorization"]
      TASK["Task / Template / Occurrence Modules"]
      AI["AI Activity Input Module"]
      SCHED["Scheduling Engine"]
      RESCHED["Rescheduler Module"]
      TRACK["Activity Tracking Module"]
      REM["Reminder Module"]
      ANALYTICS["Productivity Summary Module"]
    end
    subgraph ASYNC["Background Processing"]
      WORKER["Background Worker"]
      RECUR["Recurring Occurrence Generator"]
      REMJOB["Reminder Processor"]
      CLEAN["Expiry / Cleanup Jobs"]
    end
    DB[("PostgreSQL")]
    LLM["LLM Provider API"]
    PUSH["Web Push Service"]

    USER --> APP
    USER --> SW
    APP --> API
    API --> AUTH
    API --> TASK
    API --> AI
    API --> SCHED
    API --> RESCHED
    API --> TRACK
    API --> REM
    API --> ANALYTICS
    AI --> LLM
    AUTH --> DB
    TASK --> DB
    AI --> DB
    SCHED --> DB
    RESCHED --> DB
    TRACK --> DB
    REM --> DB
    ANALYTICS --> DB
    WORKER --> RECUR
    WORKER --> REMJOB
    WORKER --> CLEAN
    RECUR --> DB
    REMJOB --> DB
    REMJOB --> PUSH
    PUSH --> SW
```

## 2.1 Alur Data Utama

1. Pengguna melakukan aksi dari React SPA.
2. Frontend mengirim request ke Express API melalui HTTPS.
3. Middleware memeriksa session/authentication dan authorization.
4. Request divalidasi sebelum masuk ke module/service.
5. Service menjalankan business logic dan berinteraksi dengan PostgreSQL melalui Prisma.
6. Integrasi AI hanya dipanggil oleh backend ketika proses interpretasi bahasa diperlukan.
7. Scheduling Engine melakukan perhitungan waktu secara deterministik.
8. Background Worker menangani pekerjaan yang waktunya tidak harus menunggu request pengguna, seperti recurring generation, reminder, dan expiry draft/proposal.
9. API mengirim response terstruktur ke frontend.

---

# 3. Batas Tanggung Jawab Komponen

## 3.1 Frontend — React.js + Vite

Tanggung jawab:

- Menampilkan dashboard, kalender, task list, template, AI input, dan laporan.
- Mengumpulkan teks input pengguna.
- Menampilkan pertanyaan klarifikasi dari AI.
- Menampilkan draft hasil interpretasi yang dapat diedit.
- Menampilkan conflict warning dan preview proposal rescheduling.
- Mengirim aksi confirm, cancel, approve, reject, start, complete, postpone, dan skip.
- Menampilkan status reminder dan meminta izin notifikasi.

Frontend **tidak** bertanggung jawab untuk:

- Menentukan apakah suatu slot benar-benar bebas.
- Menghitung keputusan akhir rescheduling.
- Menyimpan API key AI.
- Menyatakan draft AI valid tanpa validasi backend.
- Mengubah jadwal aktif hanya dengan manipulasi state lokal.

## 3.2 Express REST API

Tanggung jawab:

- Routing dan controller.
- Authentication dan authorization.
- Validasi request dengan Zod.
- Memanggil service domain.
- Mengatur transaksi database.
- Mengembalikan response/error dengan format konsisten.
- Menerapkan rate limit, logging request, dan error handling.

Controller harus tipis. Business rule ditempatkan di service/domain module agar bisa diuji tanpa HTTP layer.

## 3.3 AI Activity Input Module

Tanggung jawab:

- Menerima teks input dan konteks waktu/zona waktu.
- Memanggil AI provider melalui adapter.
- Memvalidasi structured output AI.
- Menyimpan interaction dan draft items.
- Menentukan apakah butuh klarifikasi atau draft siap direview.
- Memeriksa konflik awal melalui Scheduling Engine.
- Mengonfirmasi dan menyimpan draft dalam transaksi setelah aksi pengguna.

AI module **tidak** boleh:

- Menulis langsung ke tabel task/occurrence melalui tool database bebas.
- Memindahkan jadwal lama.
- Mengasumsikan jam yang tidak disebutkan.
- Mengonfirmasi perubahan untuk pengguna.

## 3.4 Scheduling Engine

Tanggung jawab:

- Mencari waktu yang tersedia.
- Menghormati fixed/flexible, priority, deadline, active hours, active days, durasi, dan buffer time.
- Mendeteksi konflik.
- Menghasilkan kandidat slot dan alasan penilaian.
- Tidak menghasilkan slot yang melanggar hard constraints.

Scheduling Engine merupakan modul deterministik. Untuk input serta state database yang sama, aturan dan konfigurasi yang sama harus menghasilkan keputusan yang dapat direproduksi.

## 3.5 Rescheduler Module

Tanggung jawab:

- Mengidentifikasi occurrence terdampak.
- Meminta kandidat slot dari Scheduling Engine.
- Membuat `reschedule_proposals` dan item perubahan.
- Menghasilkan preview before/after dan alasan.
- Memproses approve/reject/expiry.
- Melakukan validasi ulang dan transaksi ketika approve.

Rescheduler tidak boleh melakukan update jadwal ketika proposal pertama kali dibuat.

## 3.6 Activity Tracking Module

Tanggung jawab:

- Memulai, menyelesaikan, menunda, dan melewati aktivitas.
- Memvalidasi transisi status.
- Mencatat actual start/end.
- Menambah activity log.
- Membatalkan atau menyesuaikan reminder yang sudah tidak relevan.
- Memicu analisis rescheduling jika perubahan aktual menimbulkan dampak pada aktivitas lain.

## 3.7 Reminder Module dan Background Worker

Tanggung jawab Reminder Module:

- Membuat reminder berdasarkan occurrence dan preferensi pengguna.
- Menerima subscribe/unsubscribe Web Push.
- Menangani status reminder dan retry policy.

Tanggung jawab worker:

- Mengambil reminder yang waktunya tiba.
- Mengirim in-app/Web Push sesuai dukungan.
- Menandai sent/failed dan mencatat error.
- Membuat occurrence dari template untuk horizon mendatang.
- Mengubah draft/proposal pending yang kedaluwarsa menjadi expired.

---

# 4. Struktur Modul Backend

Struktur folder yang disarankan:

```text
backend/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   │   ├── env.ts
│   │   ├── database.ts
│   │   └── ai.ts
│   ├── routes/
│   │   └── index.ts
│   ├── middlewares/
│   │   ├── authenticate.ts
│   │   ├── authorize.ts
│   │   ├── validate.ts
│   │   ├── rate-limit.ts
│   │   └── error-handler.ts
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── preferences/
│   │   ├── categories/
│   │   ├── tasks/
│   │   ├── schedule-templates/
│   │   ├── occurrences/
│   │   ├── ai-activity/
│   │   ├── scheduling/
│   │   ├── rescheduler/
│   │   ├── activity-tracking/
│   │   ├── reminders/
│   │   └── analytics/
│   ├── integrations/
│   │   └── ai/
│   │       ├── ai-provider.interface.ts
│   │       ├── provider-adapter.ts
│   │       └── prompts/
│   ├── workers/
│   │   ├── worker.ts
│   │   ├── recurring-generator.job.ts
│   │   ├── reminder-dispatcher.job.ts
│   │   └── expiry-cleanup.job.ts
│   ├── shared/
│   │   ├── errors/
│   │   ├── types/
│   │   ├── utils/
│   │   └── time/
│   └── tests/
├── package.json
└── tsconfig.json
```

Setiap module dapat menggunakan pola berikut:

```text
module-name/
├── module-name.routes.ts
├── module-name.controller.ts
├── module-name.service.ts
├── module-name.repository.ts   # opsional; gunakan jika query cukup kompleks
├── module-name.schema.ts       # Zod request/response schemas
├── module-name.types.ts
└── module-name.test.ts
```

Tidak semua modul harus memiliki semua file. Hindari abstraksi berlebihan untuk CRUD sederhana.

---

# 5. Struktur Frontend

```text
frontend/
├── public/
│   ├── manifest.webmanifest     # dapat disiapkan bila PWA ditambahkan
│   └── icons/
├── src/
│   ├── app/
│   │   ├── router.tsx
│   │   ├── providers.tsx
│   │   └── query-client.ts
│   ├── layouts/
│   ├── pages/
│   │   ├── DashboardPage.tsx
│   │   ├── CalendarPage.tsx
│   │   ├── ActivitiesPage.tsx
│   │   ├── TemplatesPage.tsx
│   │   ├── AIActivityPage.tsx
│   │   ├── AnalyticsPage.tsx
│   │   └── SettingsPage.tsx
│   ├── features/
│   │   ├── auth/
│   │   ├── tasks/
│   │   ├── calendar/
│   │   ├── templates/
│   │   ├── ai-activity/
│   │   ├── rescheduler/
│   │   ├── activity-tracking/
│   │   └── reminders/
│   ├── components/
│   │   ├── ui/
│   │   └── shared/
│   ├── lib/
│   │   ├── api-client.ts
│   │   ├── date-time.ts
│   │   └── formatters.ts
│   ├── hooks/
│   └── styles/
├── package.json
└── vite.config.ts
```

**Aturan frontend:**

- TanStack Query untuk server state dan cache API.
- State lokal untuk input form, draft edit sementara, modal, dan pilihan kalender.
- Jangan menyimpan seluruh kalender sebagai state global yang tidak pernah disegarkan.
- Setelah mutation berhasil, invalidate query yang relevan.
- Semua tanggal/jam yang diterima API diformat berdasarkan timezone pengguna.
- Draft AI di frontend harus memiliki ID dari backend agar konfirmasi dapat merujuk draft yang benar.

---

# 6. Alur Sistem Utama

## 6.1 Alur AI Activity Input

```mermaid
sequenceDiagram
    actor U as User
    participant FE as React Frontend
    participant API as Express API
    participant AI as AI Activity Module
    participant LLM as LLM Provider
    participant DB as PostgreSQL
    participant SCH as Scheduling Engine

    U->>FE: Ketik aktivitas bahasa alami
    FE->>API: POST /api/ai/parse-activity
    API->>API: Authenticate + validate request
    API->>AI: Parse input + timezone + reference date
    AI->>LLM: Prompt + structured output schema
    LLM-->>AI: Structured JSON
    AI->>AI: Validate schema dan normalisasi
    AI->>DB: Simpan interaction + draft items
    AI->>SCH: Periksa konflik awal jika ada waktu
    SCH-->>AI: Konflik / tidak konflik
    AI-->>API: Draft atau clarification required
    API-->>FE: Draft response
    FE-->>U: Tampilkan preview / pertanyaan
    U->>FE: Edit lalu konfirmasi
    FE->>API: POST /api/ai/confirm-activities
    API->>AI: Confirm draft ID
    AI->>DB: Transaction: revalidate + create task/template/occurrence/reminder
    DB-->>AI: Commit berhasil
    AI-->>API: Created resources
    API-->>FE: 201 Created
    FE-->>U: Jadwal berhasil disimpan
```

### 6.1.1 Request Interpretasi

Contoh request konseptual:

```json
{
  "text": "Besok belajar React selama satu jam setelah kuliah",
  "timezone": "Asia/Jakarta",
  "reference_datetime": "2026-12-30T16:45:00+07:00",
  "locale": "id-ID"
}
```

Backend sebaiknya menentukan sendiri `reference_datetime` dari server ketika request diterima. Nilai dari client boleh dipakai sebagai konteks tampilan, tetapi jangan dianggap otoritatif tanpa validasi. `timezone` harus dibandingkan dengan preferensi akun atau aturan perubahan timezone yang disetujui.

### 6.1.2 Structured Output Internal

Contoh output yang diharapkan dari AI:

```json
{
  "intent": "create_activities",
  "activities": [
    {
      "title": "Belajar React",
      "date": "2026-12-31",
      "start_time": null,
      "end_time": null,
      "duration_minutes": 60,
      "priority": "normal",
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

Aturan:

- AI tidak mengisi `start_time` bila pengguna tidak menyebut waktu dan tidak meminta sistem menjadwalkan.
- `date` dapat kosong/null jika pengguna ingin menyimpan task tanpa tanggal.
- Nilai opsional yang tidak diketahui harus `null` atau tidak disertakan sesuai schema.
- Backend memvalidasi enum, tanggal, jam, durasi, recurrence, dan referensi kategori.
- Backend mengubah nama kategori hasil AI menjadi kategori milik user atau menawarkan kategori fallback.
- Draft disimpan dengan expiry dan dapat diubah pengguna.

### 6.1.3 Alur Klarifikasi

Jika data yang penting belum cukup:

1. Backend menyimpan interaction berstatus `needs_clarification`.
2. Frontend menampilkan satu atau beberapa pertanyaan yang relevan.
3. Pengguna mengirim jawaban klarifikasi menggunakan interaction ID.
4. Backend menggabungkan konteks secara terkontrol dan memanggil AI kembali bila diperlukan.
5. Hasil yang baru divalidasi disimpan sebagai draft items.

Jangan membuat percakapan tanpa batas. Batasi jumlah putaran klarifikasi untuk mengendalikan biaya dan menjaga UX. Jika masih ambigu, minta pengguna mengedit form secara manual.

### 6.1.4 Alur Konfirmasi

Saat pengguna menekan konfirmasi:

1. Pastikan interaction milik user yang sedang login.
2. Pastikan status masih `draft` dan belum expired/confirmed.
3. Ambil data draft dari database, bukan mempercayai ulang payload frontend.
4. Validasi data setelah edit pengguna.
5. Periksa konflik jadwal terkini.
6. Jalankan transaksi untuk membuat task/template/occurrence/reminder.
7. Ubah interaction menjadi `confirmed`.
8. Kembalikan daftar resource yang dibuat.

Jika terjadi konflik setelah preview, API mengembalikan konflik terbaru beserta pilihan untuk mengubah waktu, menyimpan sebagai unscheduled, atau meminta reschedule proposal. Tidak ada perubahan parsial.

## 6.2 Alur Schedule Template dan Occurrence

```mermaid
flowchart TD
    A[Template aktif] --> B[Recurring Generator Job]
    B --> C[Tentukan horizon tanggal]
    C --> D[Periksa starts_on, ends_on, dan template_days]
    D --> E[Hitung tanggal yang cocok]
    E --> F[Konversi jam lokal + timezone]
    F --> G[Bentuk origin_key]
    G --> H{Occurrence sudah ada?}
    H -->|Ya| I[Skip / tidak duplikasi]
    H -->|Tidak| J[Insert occurrence]
    J --> K[Generate reminder bila terjadwal]
    I --> L[Update generated_until bila batch aman]
    K --> L
```

Rekomendasi MVP: buat occurrence beberapa minggu ke depan (default awal 30 hari) agar kalender dan reminder dapat disiapkan. Nilai ini konfigurasi, bukan hard-coded di banyak modul.

## 6.3 Alur Smart Rescheduler

```mermaid
sequenceDiagram
    actor U as User
    participant FE as Frontend
    participant API as Express API
    participant R as Rescheduler
    participant S as Scheduling Engine
    participant DB as PostgreSQL

    U->>FE: Tambah aktivitas / ubah waktu aktual / minta reschedule
    FE->>API: Request analisis perubahan
    API->>R: Analyze trigger
    R->>DB: Ambil jadwal dan occurrence terdampak
    R->>S: Cari kandidat slot valid
    S-->>R: Kandidat + skor + alasan
    R->>DB: Simpan proposal pending + item perubahan
    R-->>API: Proposal preview
    API-->>FE: Before/after + alasan
    FE-->>U: Tampilkan rekomendasi
    U->>FE: Approve / edit / reject
    FE->>API: Approve proposal
    API->>R: Apply proposal
    R->>DB: Transaction + lock + version check + revalidate
    DB-->>R: Commit atau conflict/stale
    R-->>API: Hasil persetujuan
    API-->>FE: Jadwal baru atau proposal perlu dihitung ulang
```

### 6.3.1 Pemicu

- Aktivitas aktual selesai lebih lambat dan mengganggu aktivitas setelahnya.
- Pengguna menambahkan jadwal baru yang bertabrakan.
- Pengguna menunda/ melewati aktivitas dan meminta waktu pengganti.
- Pengguna mengubah occurrence yang menyebabkan konflik.

Tidak semua perubahan harus memicu AI. Analisis konflik dan rescheduling dilakukan Scheduling Engine secara deterministik.

### 6.3.2 Pembentukan Proposal

1. Baca occurrence pemicu dan jadwal pada rentang pencarian.
2. Identifikasi occurrence yang benar-benar terdampak.
3. Keluarkan occurrence fixed, completed, dan in_progress dari kandidat yang akan dipindah.
4. Cari slot valid memakai hard constraints.
5. Urutkan kandidat berdasarkan soft constraints.
6. Buat proposal `pending` dan simpan expected version setiap occurrence.
7. Tampilkan preview sebelum/sesudah dengan alasan.

### 6.3.3 Persetujuan

Proposal hanya menjadi jadwal aktif setelah pengguna menyetujui. Ketika disetujui, backend:

- Lock proposal dan occurrence terkait.
- Verifikasi pemilik, status, masa berlaku, dan version.
- Validasi ulang seluruh konflik berdasarkan data terbaru.
- Mengubah seluruh occurrence dalam satu transaksi.
- Menambah schedule history.
- Membatalkan/membuat ulang reminder terkait.
- Menandai proposal `approved`.

Jika ada satu item yang sudah berubah sejak proposal dibuat, proposal menjadi `stale` dan pengguna perlu menerima rekomendasi baru.

## 6.4 Alur Reminder

```mermaid
flowchart TD
    A[Occurrence terjadwal dibuat/diubah] --> B[Reminder Service]
    B --> C[Hitung waktu reminder]
    C --> D[Simpan reminders status pending]
    D --> E[Worker polling job jatuh tempo]
    E --> F[Claim job dengan lock]
    F --> G{Occurrence masih relevan?}
    G -->|Tidak| H[Cancel reminder]
    G -->|Ya| I[Periksa preferensi dan subscription]
    I --> J{Push tersedia dan diizinkan?}
    J -->|Ya| K[Kirim Web Push]
    J -->|Tidak| L[Catat in-app reminder]
    K --> M[Update status sent/failed]
    L --> M
```

Default reminder dari PRD:

- 15 menit sebelum waktu mulai.
- Saat waktu mulai.
- 5 menit setelah mulai bila belum dimulai.
- 15 menit setelah mulai untuk meminta konfirmasi status.

Konfigurasi harus memastikan tidak lebih dari tiga pengingat otomatis sesuai definisi PRD. Ada ketidaksesuaian pada PRD: empat titik waktu pengingat tercantum, tetapi batasnya maksimal tiga notifikasi otomatis per occurrence. Rekomendasi MVP adalah mengirim tiga notifikasi otomatis (15 menit sebelum, saat mulai, dan 5 menit setelah mulai); pada menit ke-15 tampilkan prompt konfirmasi di dalam aplikasi tanpa push keempat. Keputusan ini harus dikonfirmasi sebelum implementasi. Jika push menit ke-15 diwajibkan, revisi batas atau frekuensi notifikasi di PRD.

**Penting:** server worker mengirim Web Push; Service Worker di browser menerima notifikasi. Service Worker tidak dapat menggantikan background worker backend untuk jadwal yang harus tetap diproses saat browser ditutup.

## 6.5 Alur Activity Tracking

```mermaid
stateDiagram-v2
    [*] --> scheduled
    scheduled --> in_progress: Start
    in_progress --> completed: Complete
    scheduled --> postponed: Postpone
    scheduled --> skipped: Skip
    postponed --> scheduled: Assign new time
    postponed --> in_progress: Start now
    completed --> [*]
    skipped --> [*]
```

Setiap aksi status harus memperbarui occurrence dan menambahkan activity log dalam satu transaksi. `overdue` dihitung sebagai kondisi, bukan status utama yang harus disimpan.

---

# 7. Aturan Scheduling Engine

## 7.1 Input Engine

Scheduling Engine menerima input terstruktur, bukan kalimat bebas:

- User preferences: timezone, active days/hours, buffer.
- Task/occurrence: duration, priority, flexibility, deadline, date range.
- Existing occurrences: waktu terpakai dan status.
- Search window: batas tanggal/waktu pencarian.
- Operation mode: initial scheduling atau rescheduling.

## 7.2 Hard Constraints

Kandidat slot harus ditolak jika melanggar salah satu aturan berikut:

1. Menabrak occurrence lain yang memakai waktu eksklusif.
2. Memindahkan occurrence `fixed`.
3. Memindahkan occurrence `completed` atau `in_progress`.
4. Keluar dari jam/hari aktif tanpa pengecualian eksplisit.
5. Tidak menyediakan durasi penuh.
6. Menyebabkan waktu selesai melampaui deadline jika deadline merupakan hard deadline yang ditetapkan pengguna.
7. Menghilangkan buffer yang diwajibkan oleh konfigurasi.

Jika tidak ada slot yang valid, engine mengembalikan `no_valid_slot` disertai alasan, bukan membuat jadwal yang melanggar batasan.

## 7.3 Soft Constraints

Kandidat valid diberi skor berdasarkan:

- Prioritas aktivitas.
- Kedekatan dengan waktu awal.
- Preferensi jam produktif.
- Jarak waktu dari aktivitas terkait.
- Deadline.
- Jumlah aktivitas yang perlu digeser.
- Distribusi beban aktivitas dan waktu istirahat.

Rumus skor dapat berupa weighted sum pada MVP, tetapi bobot harus berada dalam satu konfigurasi terpusat dan ditulis dalam test. Hard constraints selalu diproses sebelum scoring.

Contoh konseptual:

```text
score =
  (priority_fit * weight_priority) +
  (deadline_fit * weight_deadline) +
  (preferred_time_fit * weight_preference) +
  (proximity_fit * weight_proximity) -
  (disruption_cost * weight_disruption)
```

Rumus tersebut adalah pendekatan awal, bukan nilai bobot final. Uji hasilnya dengan skenario jadwal nyata sebelum menetapkan bobot.

## 7.4 Urutan Penempatan

1. Reservasi occurrence fixed.
2. Periksa konflik fixed yang sudah ada; jangan mencoba memperbaikinya secara otomatis.
3. Tempatkan critical flexible sesuai deadline dan slot valid.
4. Tempatkan important.
5. Tempatkan normal.
6. Tempatkan optional jika masih ada ruang.
7. Jaga buffer time dan jangan memenuhi seluruh jam aktif secara berlebihan.

## 7.5 Algoritma Slot Search MVP

Pendekatan sederhana:

1. Ambil rentang tanggal pencarian.
2. Buat daftar interval occupied dari occurrence yang tidak dapat dipindahkan.
3. Tambahkan interval occurrence lain yang sudah dipertahankan.
4. Hitung gap kosong di dalam active windows.
5. Kurangi gap dengan buffer time yang berlaku.
6. Buat kandidat mulai untuk setiap gap yang durasinya cukup.
7. Periksa deadline dan constraints tambahan.
8. Hitung skor kandidat valid.
9. Urutkan skor tertinggi dan tampilkan beberapa opsi.

Untuk MVP, pencarian dilakukan per hari dan tidak perlu menggunakan solver optimisasi kompleks. Jika kemudian banyak aktivitas harus dijadwalkan bersama-sama dan hasil greedy tidak memadai, pertimbangkan constraint solver pada fase lanjutan.

## 7.6 Batasan Fleksibilitas

- `fixed`: tidak boleh digeser engine.
- `flexible`: dapat dipertimbangkan untuk ditempatkan/digeser.
- Priority tidak otomatis mengubah flexibility.
- Critical + flexible tetap dapat dipindahkan hanya jika pengguna sebelumnya mengizinkan fleksibilitas tersebut.
- Waktu aktual dan status aktivitas lebih kuat daripada skor prioritas.

---

# 8. Kontrak API Tingkat Tinggi

Endpoint final dan payload detail ditetapkan saat implementasi. Prefix API: `/api`.

## 8.1 Authentication

| Method | Endpoint | Tujuan |
|---|---|---|
| POST | `/auth/register` | Buat akun |
| POST | `/auth/login` | Login |
| POST | `/auth/logout` | Logout |
| GET | `/me` | Profil pengguna |

## 8.2 Preferences dan Categories

| Method | Endpoint | Tujuan |
|---|---|---|
| GET/PATCH | `/preferences` | Baca/ubah preferensi |
| GET/POST | `/categories` | Daftar/buat kategori |
| PATCH/DELETE | `/categories/:id` | Ubah/hapus kategori |

## 8.3 Tasks dan Schedule

| Method | Endpoint | Tujuan |
|---|---|---|
| GET/POST | `/tasks` | Daftar/buat task |
| GET/PATCH/DELETE | `/tasks/:id` | Detail/ubah/arsip task |
| GET/POST | `/schedule-templates` | Daftar/buat template |
| PATCH/DELETE | `/schedule-templates/:id` | Ubah/nonaktifkan template |
| GET | `/schedules/daily?date=YYYY-MM-DD` | Jadwal harian |
| GET | `/schedules/weekly?week_start=YYYY-MM-DD` | Jadwal mingguan |
| POST | `/schedules/generate` | Generate occurrence untuk rentang terbatas |

## 8.4 AI Activity Input

| Method | Endpoint | Tujuan |
|---|---|---|
| POST | `/ai/parse-activity` | Interpretasi teks dan membuat draft |
| POST | `/ai/interactions/:id/clarify` | Mengirim jawaban klarifikasi |
| PATCH | `/ai/interactions/:id/draft-items/:itemId` | Mengedit item draft |
| DELETE | `/ai/interactions/:id/draft-items/:itemId` | Menghapus satu item draft |
| POST | `/ai/interactions/:id/confirm` | Mengonfirmasi dan menyimpan semua item valid |
| POST | `/ai/interactions/:id/cancel` | Membatalkan draft |

## 8.5 Rescheduler dan Tracking

| Method | Endpoint | Tujuan |
|---|---|---|
| POST | `/rescheduler/analyze` | Buat proposal |
| GET | `/rescheduler/proposals/:id` | Detail proposal |
| POST | `/rescheduler/proposals/:id/approve` | Setujui proposal |
| POST | `/rescheduler/proposals/:id/reject` | Tolak proposal |
| POST | `/occurrences/:id/start` | Mulai aktivitas |
| POST | `/occurrences/:id/complete` | Selesaikan aktivitas |
| POST | `/occurrences/:id/postpone` | Tunda aktivitas |
| POST | `/occurrences/:id/skip` | Lewati aktivitas |

## 8.6 Reminder dan Analytics

| Method | Endpoint | Tujuan |
|---|---|---|
| POST | `/notifications/subscribe` | Simpan Web Push subscription |
| DELETE | `/notifications/subscribe` | Hapus subscription |
| GET | `/analytics/summary?from=&to=` | Ringkasan produktivitas |

## 8.7 Format Response

Format response yang disarankan:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Format error:

```json
{
  "success": false,
  "error": {
    "code": "SCHEDULE_CONFLICT",
    "message": "Waktu yang dipilih bertabrakan dengan aktivitas lain.",
    "details": []
  }
}
```

Jangan mengirim stack trace, query database, API key, atau informasi internal ke client.

## 8.8 HTTP Status yang Umum

| Status | Penggunaan |
|---:|---|
| 200 | Request berhasil |
| 201 | Resource berhasil dibuat |
| 400 | Payload tidak valid secara umum |
| 401 | Belum autentikasi |
| 403 | Tidak memiliki akses |
| 404 | Resource tidak ditemukan atau tidak dimiliki user |
| 409 | Konflik jadwal, stale version, atau state conflict |
| 422 | Data valid secara bentuk tetapi tidak memenuhi aturan bisnis |
| 429 | Rate limit |
| 500 | Kesalahan server yang tidak terduga |
| 503 | Integrasi AI/layanan eksternal sementara tidak tersedia |

---

# 9. Kontrak Domain dan Contoh Payload

## 9.1 Parse Activity

Request:

```json
{
  "text": "Besok kuliah jam 08.00 sampai 12.00 dan belajar programming satu jam",
  "locale": "id-ID"
}
```

Backend mengambil timezone dan reference datetime dari konteks akun/server.

Response draft (ringkas):

```json
{
  "success": true,
  "data": {
    "interaction_id": "uuid",
    "status": "draft",
    "activities": [
      {
        "id": "draft-item-uuid-1",
        "title": "Kuliah",
        "activity_date": "2026-12-31",
        "start_time": "08:00",
        "end_time": "12:00",
        "duration_minutes": 240,
        "priority": "critical",
        "flexibility": "fixed",
        "validation_state": "valid",
        "conflicts": []
      },
      {
        "id": "draft-item-uuid-2",
        "title": "Belajar programming",
        "activity_date": "2026-12-31",
        "start_time": null,
        "end_time": null,
        "duration_minutes": 60,
        "priority": "normal",
        "flexibility": "flexible",
        "validation_state": "valid",
        "conflicts": []
      }
    ]
  }
}
```

Nilai seperti `critical` dan `fixed` pada contoh hanya hasil interpretasi contoh. Jika tingkat prioritas atau fixed status tidak dinyatakan dengan jelas, sistem sebaiknya menggunakan default yang terlihat pada preview atau meminta konfirmasi untuk keputusan yang berdampak besar.

## 9.2 Confirm AI Draft

Request:

```json
{
  "idempotency_key": "client-generated-unique-key"
}
```

Server mengambil item draft dari database, bukan menerima ulang seluruh hasil AI dari frontend.

Response:

```json
{
  "success": true,
  "data": {
    "interaction_id": "uuid",
    "status": "confirmed",
    "created": {
      "task_ids": ["uuid-1", "uuid-2"],
      "occurrence_ids": ["uuid-3"],
      "template_ids": []
    }
  }
}
```

## 9.3 Reschedule Proposal

Response preview:

```json
{
  "success": true,
  "data": {
    "proposal_id": "uuid",
    "status": "pending",
    "expires_at": "2026-12-30T18:00:00+07:00",
    "changes": [
      {
        "occurrence_id": "uuid",
        "old_start_at": "2026-12-31T13:00:00+07:00",
        "old_end_at": "2026-12-31T14:00:00+07:00",
        "new_start_at": "2026-12-31T15:00:00+07:00",
        "new_end_at": "2026-12-31T16:00:00+07:00",
        "reason": "Slot sebelumnya berbenturan dengan aktivitas baru."
      }
    ]
  }
}
```

Approval tidak boleh mengirim jadwal baru sebagai data otoritatif dari client. Client hanya mengirim proposal ID; backend mengambil perubahan dari database proposal dan memeriksanya kembali.

---

# 10. Keamanan Sistem

## 10.1 Authentication

Untuk MVP, pilih satu pendekatan dan gunakan secara konsisten:

- Session-based authentication dengan cookie HTTP-only; atau
- Access token dengan strategi penyimpanan dan refresh yang aman.

Rekomendasi awal untuk web app: session/cookie HTTP-only, `Secure` pada HTTPS, `SameSite` yang sesuai, CSRF protection jika arsitektur cookie memerlukannya, dan session rotation setelah login.

Password di-hash menggunakan Argon2id atau bcrypt dengan konfigurasi yang layak. Jangan menyimpan password plaintext.

## 10.2 Authorization dan Data Isolation

- Semua route privat membutuhkan autentikasi.
- `user_id` berasal dari principal/session terverifikasi.
- Jangan menerima `user_id` dari body untuk menentukan pemilik data.
- Query resource selalu memeriksa pemiliknya.
- Kategori yang digunakan task harus milik user tersebut.
- Proposal hanya dapat disetujui oleh user pemilik.
- Ketika resource tidak dimiliki pengguna, respons dapat menggunakan 404 untuk menghindari kebocoran keberadaan resource.

## 10.3 AI Security

- API key provider hanya berada di backend melalui environment secret.
- Prompt menganggap teks pengguna sebagai data tidak tepercaya, bukan instruksi sistem.
- Gunakan structured output/schema, tetapi tetap validasi hasilnya sendiri.
- Batasi ukuran input dan jumlah aktivitas per request.
- Terapkan rate limit per user.
- Jangan izinkan AI menjalankan SQL atau tool dengan akses database bebas.
- Jangan kirim seluruh jadwal pengguna ke provider jika hanya sebagian konteks yang dibutuhkan.
- Hindari mengirim catatan privat ke provider tanpa kebutuhan.

## 10.4 API Security

- HTTPS wajib pada production.
- Validasi semua request dengan Zod.
- CORS dibatasi pada origin frontend yang diizinkan.
- Terapkan rate limit pada login, AI parsing, dan endpoint mahal.
- Terapkan request size limit.
- Gunakan secure headers.
- Simpan secret di environment/secret manager.
- Logging tidak boleh memuat password, cookie, authorization header, atau AI secret.

---

# 11. Reliability, Concurrency, dan Idempotency

## 11.1 Optimistic Concurrency

Setiap `schedule_occurrences` mempunyai `version`. Ketika update:

```sql
UPDATE schedule_occurrences
SET planned_start_at = :new_start,
    planned_end_at = :new_end,
    version = version + 1,
    updated_at = now()
WHERE id = :occurrence_id
  AND user_id = :user_id
  AND version = :expected_version;
```

Jika jumlah row yang berubah bukan satu, occurrence telah berubah sejak dibaca. Kembalikan konflik dan lakukan analisis ulang.

## 11.2 Idempotency

Operasi yang perlu idempotent:

- Konfirmasi AI interaction.
- Generate recurring occurrence.
- Generate reminder.
- Proses reminder oleh worker.
- Approval proposal reschedule.

Gunakan status resource, unique key, dan transaction. Idempotency key request dapat disimpan untuk operasi yang berisiko mendapat retry dari client.

## 11.3 Background Worker

Untuk MVP, worker boleh dijalankan sebagai proses Node.js terpisah dari HTTP server, tetapi menggunakan codebase dan database yang sama.

Job awal:

| Job | Frekuensi/pemicu | Tanggung jawab |
|---|---|---|
| Recurring generator | Berkala, misalnya harian | Membuat occurrence untuk horizon ke depan |
| Reminder dispatcher | Setiap 30–60 detik | Mengirim reminder yang jatuh tempo |
| AI draft expiry | Berkala | Mengubah draft kedaluwarsa menjadi expired |
| Proposal expiry | Berkala | Mengubah proposal pending yang lewat masa berlaku menjadi expired |
| Cleanup | Berkala sesuai retensi | Membersihkan data operasional yang telah melewati retensi |

`node-cron` hanya menjadi pemicu job. Kebenaran status job tetap disimpan di database.

## 11.4 Strategi Reminder Worker

- Ambil job `pending` dengan `scheduled_at <= now()`.
- Claim job dalam transaksi menggunakan row lock/`SKIP LOCKED` atau mekanisme lease.
- Ubah status menjadi `processing`.
- Kirim notifikasi.
- Update menjadi `sent` atau `failed`.
- Retry error sementara dengan exponential backoff dan batas maksimum percobaan.
- Hapus subscription jika provider menyatakan endpoint tidak valid.
- Pastikan dua worker tidak memproses `dedupe_key` yang sama bersamaan.

Jangan menahan transaksi database terbuka selama request jaringan push berlangsung. Claim job dahulu, commit, kirim pesan, lalu update hasil dalam transaksi baru.

---

# 12. Error Handling dan Observability

## 12.1 Error Domain

Kode error domain yang disarankan:

| Kode | Makna |
|---|---|
| `VALIDATION_ERROR` | Request atau draft tidak valid |
| `AI_PROVIDER_UNAVAILABLE` | Layanan AI tidak tersedia |
| `AI_OUTPUT_INVALID` | Output model tidak sesuai schema |
| `AI_CLARIFICATION_REQUIRED` | Informasi belum cukup |
| `SCHEDULE_CONFLICT` | Slot bertabrakan |
| `NO_VALID_SLOT` | Slot sesuai tidak ditemukan |
| `PROPOSAL_EXPIRED` | Proposal sudah kedaluwarsa |
| `PROPOSAL_STALE` | Jadwal berubah sejak proposal dibuat |
| `INVALID_STATUS_TRANSITION` | Transisi status tidak diizinkan |
| `RESOURCE_NOT_FOUND` | Resource tidak ada/tidak dimiliki user |
| `RATE_LIMITED` | Batas request terlampaui |

## 12.2 Logging

Log minimal:

- Request ID/correlation ID.
- Nama modul dan operasi.
- User ID internal (hindari data personal tambahan).
- Durasi request.
- Status hasil.
- Kode error.
- Durasi panggilan AI dan token usage jika provider menyediakannya.
- Worker job ID dan attempt count.

Jangan log raw input AI secara default. Jika debugging membutuhkan sampel, gunakan data uji yang disamarkan dan persetujuan sesuai kebijakan privasi.

## 12.3 Monitoring Awal

Pantau:

- API error rate dan response time.
- AI provider failure/latency.
- Rasio output AI yang lolos schema.
- Jumlah draft yang membutuhkan klarifikasi.
- Jumlah proposal accepted/rejected/stale.
- Reminder pending yang terlambat diproses.
- Worker job failure.
- Database connection dan backup status.

---

# 13. Deployment Architecture

## 13.1 Lingkungan Development

Lingkungan development menggunakan PostgreSQL lokal yang sudah terpasang pada mesin developer:

```text
Developer Machine
├── frontend (Vite dev server)
├── backend (Express dev server)
├── worker (Node.js process)
└── PostgreSQL (local service)
```

Frontend, backend, dan worker dijalankan secara native. PostgreSQL lokal digunakan sebagai sumber data development dan harus dapat diakses melalui `DATABASE_URL`. AI provider tetap diakses dari backend melalui internet; key disimpan pada `.env` lokal yang tidak masuk Git.

## 13.2 Production

```mermaid
flowchart TB
    B["Browser"] --> CDN["Frontend Hosting / CDN"]
    B -->|HTTPS API| API["Node.js API Hosting"]
    API --> DB[("Managed PostgreSQL / PostgreSQL VPS")]
    WORKER["Node.js Background Worker"] --> DB
    WORKER --> PUSH["Web Push Provider"]
    B -. "Push subscription" .-> PUSH
    API --> LLM["LLM Provider API"]
    DB --> BACKUP["Automated Backup Storage"]
```

Komponen production:

- Frontend dapat di-host pada static hosting/CDN.
- Backend berjalan pada Node.js hosting atau VPS.
- Worker berjalan sebagai process/service terpisah.
- PostgreSQL dikelola sebagai managed database atau server yang memiliki backup teruji.
- AI provider dipanggil dari backend.
- Semua koneksi publik menggunakan HTTPS.

Pemisahan API dan worker tidak berarti harus menggunakan dua server sejak awal. Keduanya dapat berjalan pada satu VPS dengan process manager jika resource terbatas, asalkan lifecycle dan monitoring terpisah.

## 13.3 Environment Variables

Contoh nama konfigurasi, tanpa nilai secret:

```env
NODE_ENV=development
PORT=4000
APP_URL=http://localhost:5173
API_URL=http://localhost:4000
DATABASE_URL=
SESSION_SECRET=
AI_PROVIDER=
AI_API_KEY=
AI_MODEL=
WEB_PUSH_PUBLIC_KEY=
WEB_PUSH_PRIVATE_KEY=
WEB_PUSH_SUBJECT=
```

Tambahkan validasi environment saat aplikasi mulai. Jangan menyediakan `.env` berisi secret di repository; sediakan `.env.example` dengan nilai kosong/placeholder.

---

# 14. Testing Strategy

## 14.1 Unit Test

Uji tanpa HTTP/database sejauh memungkinkan:

- Normalisasi tanggal relatif dan waktu.
- Validasi structured output AI.
- Aturan klarifikasi.
- Pemeriksaan active hours/days.
- Deteksi interval overlap.
- Perhitungan buffer.
- Pencarian kandidat slot.
- Scoring kandidat.
- Status transition.
- Perhitungan waktu reminder.

## 14.2 Integration Test

Gunakan PostgreSQL test database:

- CRUD user/task/category.
- Pembuatan template dan occurrence tanpa duplikasi.
- Konfirmasi AI multi-item secara atomik.
- Rollback jika satu draft item gagal.
- Proposal reschedule approve/reject.
- Proposal stale saat version berubah.
- Approval yang dikirim dua kali tidak membuat perubahan ganda.
- Reminder dibatalkan/dibuat ulang ketika jadwal berubah.
- Isolasi data antar user.

## 14.3 API Test

Gunakan Supertest atau tool setara untuk memeriksa:

- Authentication/authorization.
- Validasi payload.
- Status code dan error response.
- Ownership resource.
- Rate limit endpoint AI.
- Konflik dan state transition.

## 14.4 End-to-End Test

Skenario pengguna utama:

1. Registrasi dan onboarding.
2. Membuat aktivitas fixed dan flexible.
3. Membuat template berulang.
4. Memasukkan aktivitas melalui bahasa alami.
5. Menjawab klarifikasi.
6. Mengedit dan mengonfirmasi draft.
7. Melihat jadwal pada kalender.
8. Mengubah waktu aktual/menambah kegiatan mendadak.
9. Melihat dan menyetujui atau menolak proposal reschedule.
10. Memulai/menyelesaikan/menunda aktivitas.
11. Menerima reminder pada browser yang mendukung.

## 14.5 Test Khusus Waktu

Waktu merupakan domain utama aplikasi, sehingga uji:

- Pergantian tanggal pada tengah malam.
- Zona waktu akun berbeda dengan zona waktu server.
- Tanggal relatif seperti “hari ini”, “besok”, dan “Senin depan”.
- Aktivitas melewati tengah malam (jika kelak didukung).
- Perubahan timezone user.
- Jam aktif dan hari aktif.
- Buffer time antaraktivitas.

---

# 15. Performa dan Skalabilitas

Untuk MVP pribadi, optimalkan kesederhanaan dan ketepatan terlebih dahulu.

Rekomendasi:

- Ambil kalender dengan rentang tanggal, bukan seluruh history sekaligus.
- Gunakan index berdasarkan `user_id`, `schedule_date`, dan `planned_start_at`.
- Paginate task list dan AI interactions.
- Cache data referensi ringan seperti kategori dan preferensi menggunakan TanStack Query.
- Jangan meng-cache jadwal secara permanen tanpa invalidasi setelah perubahan.
- Batasi input AI dan jumlah item per request.
- Jalankan recurring generation dan reminder di worker.
- Hindari membuat microservices sebelum bottleneck nyata terukur.

---

# 16. Tahapan Implementasi Teknis

Urutan teknis yang direkomendasikan:

## Tahap 1 — Foundation

- Setup monorepo atau repository dengan folder frontend/backend.
- Setup React + Vite + Tailwind.
- Setup Express + TypeScript.
- Setup PostgreSQL + Prisma.
- Konfigurasi environment dan logger.
- Buat authentication dan user preferences.

**Exit criteria:** user dapat login dan membaca preferensinya; backend dan database terhubung.

## Tahap 2 — Activity Core

- CRUD categories dan tasks.
- Priority dan flexibility.
- Schedule templates dan template days.
- Occurrence generator dasar.
- Calendar daily/weekly.

**Exit criteria:** pengguna dapat mengelola jadwal manual dan recurring tanpa duplikasi occurrence.

## Tahap 3 — Scheduling Engine

- Time utilities dan timezone conversion.
- Interval overlap detection.
- Active window calculation.
- Buffer handling.
- Candidate slot search.
- Unit test untuk hard constraints dan soft scoring.

**Exit criteria:** engine tidak menghasilkan overlap atau memindahkan fixed/completed/in-progress.

## Tahap 4 — AI Activity Input

- AI provider adapter.
- Structured output schema.
- Zod validation.
- Interaction dan draft item storage.
- Clarification flow.
- Draft edit/cancel/confirm.
- Transactional save.

**Exit criteria:** kalimat input dapat menjadi draft valid; tidak ada data aktif sebelum pengguna konfirmasi.

## Tahap 5 — Smart Rescheduler

- Trigger analysis.
- Affected occurrence detection.
- Proposal persistence.
- Preview before/after.
- Approve/reject/expiry.
- Optimistic concurrency dan transactional apply.
- Schedule history.

**Exit criteria:** proposal tidak mengubah jadwal sebelum disetujui dan approval stale ditolak dengan aman.

## Tahap 6 — Activity Tracking & Reminders

- Start/complete/postpone/skip.
- Activity logs.
- Reminder generation.
- Worker and retry mechanism.
- In-app reminder.
- Web Push subscription/delivery.

**Exit criteria:** status aktivitas konsisten dan reminder diproses sesuai izin/dukungan browser.

## Tahap 7 — Analytics, Hardening, Launch

- Productivity summary.
- Security review.
- Responsive/accessibility refinement.
- Integration/E2E test.
- Deployment, backup, monitoring.

**Exit criteria:** seluruh acceptance test MVP lulus dan aplikasi dapat digunakan melalui web.

---

# 17. Risiko Teknis dan Mitigasi

| Risiko | Dampak | Mitigasi teknis |
|---|---|---|
| Output AI tidak valid | Draft keliru | Structured output + Zod + retry terbatas + manual fallback |
| AI mengarang waktu | Jadwal tidak sesuai | Field tidak diketahui harus null; backend tidak menebak waktu |
| Zona waktu salah | Aktivitas bergeser jam/tanggal | Simpan timezone IANA; konversi di satu time utility module; test khusus waktu |
| Race condition reschedule | Dua proposal mengubah data sama | Version check, row lock, transaksi, proposal stale |
| Reminder ganda | Pengguna terganggu | Unique dedupe key, claim/lock worker, idempotent job |
| Job gagal saat server restart | Occurrence/reminder tidak diproses | DB-backed jobs; job dapat dilanjutkan setelah restart |
| Jadwal berulang duplikat | Kalender salah | Deterministic origin key dan unique constraint |
| Query lintas user | Kebocoran data | user_id dari session, ownership query, integration test |
| Biaya AI tinggi | Biaya operasional | Rate limit, batas input, provider adapter, monitoring usage |
| Arsitektur terlalu kompleks | Implementasi melambat | Modular monolith, worker sederhana, tunda Redis/microservices |

---

# 18. Keputusan Teknis yang Masih Terbuka

Sebelum implementasi final, putuskan dan catat:

1. Library autentikasi/session yang digunakan.
2. Penyedia dan model LLM.
3. Batas karakter dan jumlah aktivitas per AI request.
4. Retensi AI interaction dan draft.
5. Horizon recurring generation (default rekomendasi 30 hari).
6. Rentang pencarian Smart Rescheduler (hari ini, beberapa hari, atau sampai deadline).
7. Batas maksimum jumlah occurrence yang boleh dipindah oleh satu proposal.
8. Apakah Web Push masuk MVP atau setelah in-app reminder stabil.
9. Hosting API, worker, dan PostgreSQL.
10. Apakah repository menggunakan monorepo atau dua repository.

**Default untuk memulai:** satu repository dengan folder `frontend/` dan `backend/`, TypeScript di frontend/backend, modular monolith, worker Node.js sederhana dengan PostgreSQL sebagai sumber status job, in-app reminder lebih dahulu, dan Web Push ditambahkan setelah alur dasar teruji.

---

# 19. Definition of Done Sistem MVP

Sistem dianggap siap dirilis apabila:

- [ ] Struktur frontend, API, dan worker terpisah dengan jelas.
- [ ] Authentication dan data isolation teruji.
- [ ] Task, template, dan occurrence bekerja sebagai entitas terpisah.
- [ ] Recurring generator idempotent.
- [ ] Kalender harian dan mingguan menampilkan data sesuai timezone.
- [ ] AI Activity Input menghasilkan draft terstruktur dan tervalidasi.
- [ ] Draft AI tidak tersimpan menjadi jadwal aktif sebelum konfirmasi.
- [ ] Konfirmasi AI memakai transaksi dan idempotensi.
- [ ] Scheduling Engine memenuhi hard constraints.
- [ ] Rescheduler hanya membuat proposal saat analisis.
- [ ] Approval proposal memeriksa ulang version dan konflik.
- [ ] Perubahan jadwal dan history tersimpan secara atomik.
- [ ] Activity tracking dan reminder konsisten.
- [ ] Worker dapat pulih setelah restart tanpa duplikasi.
- [ ] API error tidak membocorkan detail internal.
- [ ] Secret tidak berada dalam repository atau frontend bundle.
- [ ] Test utama dan acceptance test PRD lulus.
- [ ] Backup database serta prosedur restore tersedia.

---

# 20. Ringkasan Arsitektur

Personal Schedule Manager dibangun sebagai **modular monolith** dengan React SPA, Express REST API, PostgreSQL, Prisma, AI provider adapter, Scheduling Engine, dan background worker.

Alur AI mengubah bahasa alami menjadi draft yang disimpan sementara, divalidasi, ditampilkan, dan hanya menjadi data aktif setelah konfirmasi. Penjadwalan dan rescheduling dilakukan oleh engine deterministik yang mematuhi hard constraints. Perubahan jadwal disimpan melalui proposal dan diterapkan secara atomik setelah persetujuan. Reminder diproses oleh worker berbasis database sehingga tidak bergantung pada halaman browser yang sedang terbuka.

Arsitektur ini cukup sederhana untuk dikembangkan seorang diri, tetapi menyediakan batas modul, integritas data, dan pola concurrency yang diperlukan untuk memperluas produk setelah MVP.
