# Database Design

## Personal Schedule Manager

| Informasi | Keterangan |
|---|---|
| Dokumen | `DATABASE_DESIGN.md` |
| Versi | 1.0 |
| Berdasarkan | `PRD_Personal_Schedule_Manager_v1.0.md` |
| Database | PostgreSQL |
| ORM | Prisma |
| Status | Rancangan teknis awal untuk MVP |

> Dokumen ini menerjemahkan model data konseptual pada PRD menjadi rancangan relasional yang lebih rinci. Nama kolom dan constraint dapat disesuaikan saat implementasi, tetapi aturan integritas dan perilaku data di bawah harus dipertahankan.

---

# 1. Tujuan dan Prinsip Database

Database Personal Schedule Manager menyimpan akun pengguna, preferensi waktu, master aktivitas, template berulang, jadwal per tanggal, status pelaksanaan, proposal rescheduling, pengingat, dan jejak input AI.

Prinsip desain:

1. **PostgreSQL sebagai sumber data utama.** Frontend, AI provider, dan background worker tidak menjadi sumber kebenaran jadwal.
2. **Task berbeda dari occurrence.** Task adalah definisi aktivitas; occurrence adalah kejadian aktivitas pada tanggal tertentu.
3. **Template berbeda dari occurrence.** Template menyimpan aturan pengulangan; occurrence menyimpan hasil jadwal aktual yang dapat dilacak satu per satu.
4. **Jadwal historis tidak berubah diam-diam.** Perubahan task atau template tidak boleh mengubah occurrence yang sudah selesai.
5. **AI draft bukan data aktif.** Hasil interpretasi AI disimpan sebagai draft dan baru dibuat menjadi task/template/occurrence setelah konfirmasi pengguna.
6. **Proposal rescheduling tidak langsung mengubah jadwal.** Perubahan baru diterapkan setelah persetujuan dan validasi ulang.
7. **Operasi multi-data bersifat atomik.** Konfirmasi beberapa aktivitas dan persetujuan proposal dilakukan dalam transaksi database.
8. **Data privat selalu memiliki batas pemilik.** Seluruh query data pengguna harus dibatasi dengan `user_id` yang berasal dari sesi autentikasi, bukan dari input yang dipercaya begitu saja.
9. **Waktu absolut dan waktu lokal dibedakan.** Timestamp kejadian disimpan sebagai `TIMESTAMPTZ`; tanggal dan jam lokal template disimpan agar pengulangan tetap mengikuti waktu lokal pengguna.
10. **Operasi worker harus idempotent.** Pembuatan occurrence dan pengiriman reminder tidak boleh menghasilkan duplikasi ketika job dijalankan ulang.

## 1.1 Ruang Lingkup MVP

Entitas inti yang termasuk MVP:

- Users dan user preferences.
- Categories dan tasks.
- Schedule templates dan template days.
- Schedule occurrences.
- Activity logs.
- AI interactions dan AI draft items.
- Reschedule proposals dan proposal items.
- Schedule history.
- Reminders dan notification subscriptions.

Fitur seperti sinkronisasi kalender eksternal, kolaborasi, machine learning, serta audit analitik lanjutan tidak termasuk dalam rancangan inti ini.

---

# 2. Konvensi Data

## 2.1 Penamaan

- Nama tabel menggunakan `snake_case` dan bentuk jamak.
- Nama kolom menggunakan `snake_case`.
- Primary key menggunakan UUID.
- Foreign key menggunakan pola `<entity>_id`.
- Waktu pembuatan/perubahan menggunakan `created_at` dan `updated_at`.
- Enum menggunakan huruf kecil pada nilai konseptual, misalnya `important`, `flexible`, dan `scheduled`.

## 2.2 Tipe Data

| Kebutuhan | Tipe PostgreSQL | Catatan |
|---|---|---|
| ID | `UUID` | Primary key |
| Tanggal kalender lokal | `DATE` | Untuk tanggal occurrence dan recurrence |
| Jam lokal template | `TIME` | Untuk jam berulang tanpa tanggal absolut |
| Timestamp absolut | `TIMESTAMPTZ` | Disimpan dan dibandingkan sebagai waktu absolut |
| Durasi | `INTEGER` | Menit; harus positif |
| Status/jenis terbatas | `ENUM` atau `VARCHAR` dengan check constraint | Prisma mendukung enum PostgreSQL |
| Data fleksibel terstruktur | `JSONB` | Untuk payload AI, metadata, dan snapshot |
| Zona waktu | `VARCHAR(64)` | Nama IANA, contoh `Asia/Jakarta` |
| Warna kategori | `VARCHAR(7)` | Format hex, contoh `#2563EB` |

## 2.3 Strategi Zona Waktu

1. `users_preferences.timezone` menyimpan zona waktu IANA pengguna, default `Asia/Jakarta`.
2. Template menyimpan `timezone` yang digunakan untuk menafsirkan `local_start_time` dan tanggal recurrence.
3. Occurrence menyimpan `schedule_date` (tanggal lokal) dan `timezone` sebagai konteks pembentuk jadwal.
4. `planned_start_at`, `planned_end_at`, `actual_start_at`, dan `actual_end_at` disimpan sebagai `TIMESTAMPTZ`.
5. API menerima tanggal/jam lokal disertai zona waktu atau konteks zona waktu akun. Backend mengubahnya menjadi timestamp absolut.
6. Jangan mengandalkan zona waktu server atau browser sebagai zona waktu pengguna.

Untuk versi awal, aplikasi menggunakan zona waktu Asia/Jakarta sebagai default. Implementasi tetap harus memakai nama zona waktu IANA agar dapat diperluas ke zona waktu lain.

## 2.4 Hari dalam Seminggu

Gunakan ISO weekday:

| Nilai | Hari |
|---:|---|
| 1 | Senin |
| 2 | Selasa |
| 3 | Rabu |
| 4 | Kamis |
| 5 | Jumat |
| 6 | Sabtu |
| 7 | Minggu |

Nilai ini digunakan pada `template_days` dan preferensi hari aktif.

---

# 3. Gambaran Entitas

| Tabel | Tanggung jawab |
|---|---|
| `users` | Akun dan identitas login |
| `user_preferences` | Zona waktu, jam aktif, buffer, dan pengaturan reminder |
| `categories` | Kategori aktivitas milik pengguna |
| `tasks` | Master aktivitas yang dapat dipakai untuk beberapa occurrence |
| `schedule_templates` | Aturan aktivitas berulang |
| `template_days` | Hari dalam seminggu ketika template berlaku |
| `schedule_occurrences` | Jadwal aktual pada tanggal tertentu |
| `activity_logs` | Catatan peristiwa pelaksanaan aktivitas |
| `ai_interactions` | Satu sesi input/interpretasi AI dan status draft-nya |
| `ai_draft_items` | Aktivitas terstruktur hasil interpretasi sebelum dikonfirmasi |
| `reschedule_proposals` | Satu usulan penyesuaian jadwal |
| `reschedule_proposal_items` | Perubahan satu occurrence di dalam proposal |
| `schedule_history` | Riwayat perubahan jadwal yang telah diterapkan |
| `reminders` | Antrian dan status pengingat |
| `notification_subscriptions` | Endpoint Web Push milik perangkat pengguna |

## 3.1 ERD Konseptual

```mermaid
erDiagram
    USERS ||--|| USER_PREFERENCES : has
    USERS ||--o{ CATEGORIES : owns
    USERS ||--o{ TASKS : owns
    CATEGORIES o|--o{ TASKS : categorizes
    TASKS ||--o{ SCHEDULE_TEMPLATES : has
    SCHEDULE_TEMPLATES ||--|{ TEMPLATE_DAYS : repeats_on
    TASKS ||--o{ SCHEDULE_OCCURRENCES : creates
    SCHEDULE_TEMPLATES o|--o{ SCHEDULE_OCCURRENCES : generates
    SCHEDULE_OCCURRENCES ||--o{ ACTIVITY_LOGS : records
    USERS ||--o{ AI_INTERACTIONS : submits
    AI_INTERACTIONS ||--|{ AI_DRAFT_ITEMS : contains
    AI_DRAFT_ITEMS o|--o| TASKS : creates
    USERS ||--o{ RESCHEDULE_PROPOSALS : receives
    RESCHEDULE_PROPOSALS ||--|{ RESCHEDULE_PROPOSAL_ITEMS : contains
    SCHEDULE_OCCURRENCES ||--o{ RESCHEDULE_PROPOSAL_ITEMS : changes
    SCHEDULE_OCCURRENCES ||--o{ SCHEDULE_HISTORY : has
    RESCHEDULE_PROPOSALS o|--o{ SCHEDULE_HISTORY : applies
    SCHEDULE_OCCURRENCES ||--o{ REMINDERS : triggers
    USERS ||--o{ NOTIFICATION_SUBSCRIPTIONS : registers

    USERS {
        uuid id PK
        string name
        string email UK
        string password_hash
        timestamptz created_at
        timestamptz updated_at
    }
    USER_PREFERENCES {
        uuid id PK
        uuid user_id FK,UK
        string timezone
        time active_start
        time active_end
        int buffer_minutes
    }
    CATEGORIES {
        uuid id PK
        uuid user_id FK
        string name
        string color
    }
    TASKS {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        string title
        string priority
        string flexibility
        int estimated_duration_minutes
        timestamptz deadline_at
        string status
    }
    SCHEDULE_TEMPLATES {
        uuid id PK
        uuid task_id FK
        date starts_on
        date ends_on
        time local_start_time
        int duration_minutes
        string timezone
        string status
    }
    TEMPLATE_DAYS {
        uuid id PK
        uuid template_id FK
        int iso_weekday
    }
    SCHEDULE_OCCURRENCES {
        uuid id PK
        uuid task_id FK
        uuid template_id FK
        date schedule_date
        timestamptz planned_start_at
        timestamptz planned_end_at
        int duration_minutes
        string status
        int version
    }
    ACTIVITY_LOGS {
        uuid id PK
        uuid occurrence_id FK
        string event_type
        timestamptz occurred_at
        string notes
    }
    AI_INTERACTIONS {
        uuid id PK
        uuid user_id FK
        string raw_input
        string status
        jsonb parsed_output
        timestamptz expires_at
    }
    AI_DRAFT_ITEMS {
        uuid id PK
        uuid interaction_id FK
        string title
        date activity_date
        time start_time
        int duration_minutes
        string priority
        string flexibility
        uuid created_task_id FK
    }
    RESCHEDULE_PROPOSALS {
        uuid id PK
        uuid user_id FK
        string status
        string trigger_reason
        timestamptz expires_at
    }
    RESCHEDULE_PROPOSAL_ITEMS {
        uuid id PK
        uuid proposal_id FK
        uuid occurrence_id FK
        int expected_version
        timestamptz old_start_at
        timestamptz new_start_at
        timestamptz old_end_at
        timestamptz new_end_at
    }
    SCHEDULE_HISTORY {
        uuid id PK
        uuid occurrence_id FK
        uuid proposal_id FK
        string changed_by
        string reason
        jsonb before_data
        jsonb after_data
    }
    REMINDERS {
        uuid id PK
        uuid occurrence_id FK
        timestamptz scheduled_at
        string reminder_type
        string status
        string dedupe_key UK
    }
    NOTIFICATION_SUBSCRIPTIONS {
        uuid id PK
        uuid user_id FK
        string endpoint UK
        jsonb keys
        timestamptz created_at
    }
```

> ERD menggambarkan relasi konseptual. Constraint rinci, nullable field, dan aturan penghapusan ditentukan pada bagian tabel dan aturan integritas.

---

# 4. Detail Desain Tabel

## 4.1 `users`

Menyimpan akun aplikasi.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `name` | VARCHAR(120) | Tidak | Nama tampilan |
| `email` | VARCHAR(255) | Tidak | Unique; dinormalisasi menjadi lowercase |
| `password_hash` | VARCHAR(255) | Tidak | Hash password, bukan password asli |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat data berubah |

**Index/constraint:** unique index pada `email`.

**Aturan:** pembuatan akun juga membuat satu baris `user_preferences` dan kategori default melalui service transaksi atau proses onboarding yang idempotent.

## 4.2 `user_preferences`

Menyimpan preferensi penjadwalan satu pengguna. Satu user memiliki satu baris preferensi.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `user_id` | UUID | Tidak | FK ke `users`, unique |
| `timezone` | VARCHAR(64) | Tidak | Default `Asia/Jakarta`; validasi IANA di backend |
| `active_start` | TIME | Tidak | Default misalnya `07:00` |
| `active_end` | TIME | Tidak | Default misalnya `22:00`; harus setelah `active_start` untuk MVP |
| `active_days` | SMALLINT[] | Tidak | ISO weekday; default `[1,2,3,4,5,6,7]` atau onboarding |
| `buffer_minutes` | INTEGER | Tidak | Default 15; tidak boleh negatif |
| `preferred_start` | TIME | Ya | Preferensi jam produktif, opsional |
| `preferred_end` | TIME | Ya | Batas akhir preferensi, opsional |
| `reminder_settings` | JSONB | Tidak | Default konfigurasi reminder bertahap |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat data berubah |

**Catatan desain:** `active_days` disimpan sebagai array integer karena hanya preferensi sederhana dengan satu set hari per user. Jika nantinya setiap hari memiliki jam aktif berbeda, ubah menjadi tabel `user_active_windows` (satu atau lebih rentang per hari).

Contoh `reminder_settings` (interpretasi implementasi yang disarankan):

```json
{
  "preparation_minutes": 15,
  "start_reminder": true,
  "follow_up_minutes": [5],
  "confirmation_prompt_minutes": 15,
  "max_automatic_reminders": 3
}
```

## 4.3 `categories`

Menyimpan kategori aktivitas yang dimiliki pengguna.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `user_id` | UUID | Tidak | FK ke `users` |
| `name` | VARCHAR(60) | Tidak | Nama kategori |
| `color` | VARCHAR(7) | Ya | Kode warna hex |
| `is_default` | BOOLEAN | Tidak | Penanda kategori bawaan |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat data berubah |

**Index/constraint:** unique `(user_id, name)`.

**Aturan:** kategori yang masih digunakan task tidak boleh dihapus secara cascade. Pengguna dapat memindahkan task ke kategori lain atau mengosongkan kategori sebelum menghapusnya.

Kategori default disarankan: Akademik, Pekerjaan, Learning, Kesehatan, Personal, Istirahat, Hiburan, dan Lainnya.

## 4.4 `tasks`

Menyimpan definisi/master aktivitas.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `user_id` | UUID | Tidak | FK ke `users` |
| `category_id` | UUID | Ya | FK ke `categories`; kategori harus milik user yang sama |
| `title` | VARCHAR(180) | Tidak | Tidak boleh kosong setelah trim |
| `description` | TEXT | Ya | Catatan/deskripsi |
| `priority` | ENUM `task_priority` | Tidak | Default `normal` |
| `flexibility` | ENUM `schedule_flexibility` | Tidak | Default `flexible` |
| `estimated_duration_minutes` | INTEGER | Ya | Positif; default durasi task jika diketahui |
| `deadline_at` | TIMESTAMPTZ | Ya | Tenggat absolut jika ada |
| `status` | ENUM `task_status` | Tidak | `active` atau `archived` |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat data berubah |
| `archived_at` | TIMESTAMPTZ | Ya | Waktu diarsipkan |

**Index yang disarankan:**

- `(user_id, status)` untuk daftar task aktif.
- `(user_id, category_id)` untuk filter kategori.
- `(user_id, priority)` untuk filter prioritas.
- Index pada `deadline_at` jika pencarian deadline digunakan secara rutin.

**Aturan:**

- `priority` hanya berisi `critical`, `important`, `normal`, atau `optional`.
- `flexibility` hanya berisi `fixed` atau `flexible`.
- Prioritas tidak menentukan fleksibilitas; keduanya disimpan terpisah.
- Mengubah task tidak boleh mengubah occurrence historis secara otomatis.
- Jika kategori diberikan, pastikan kategori tersebut dimiliki user yang sama.

## 4.5 `schedule_templates`

Menyimpan aturan aktivitas berulang. MVP menggunakan pengulangan mingguan melalui hari-hari yang dipilih, bukan implementasi penuh RFC 5545/RRULE.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `task_id` | UUID | Tidak | FK ke `tasks` |
| `starts_on` | DATE | Tidak | Tanggal mulai recurrence |
| `ends_on` | DATE | Ya | Batas akhir; null berarti tidak ditentukan |
| `local_start_time` | TIME | Ya | Jam lokal; null untuk flexible unscheduled template |
| `duration_minutes` | INTEGER | Tidak | Positif |
| `timezone` | VARCHAR(64) | Tidak | Zona waktu interpretasi jam lokal |
| `status` | ENUM `template_status` | Tidak | `active`, `paused`, `archived` |
| `generated_until` | DATE | Ya | Batas tanggal occurrence yang telah digenerate |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat data berubah |

**Aturan:**

- `ends_on` tidak boleh lebih awal dari `starts_on`.
- `duration_minutes > 0`.
- `local_start_time` wajib untuk template yang menggunakan jadwal fixed; untuk flexible dapat null.
- Template harus memiliki minimal satu baris pada `template_days` sebelum diaktifkan.
- Mengubah template hanya memengaruhi occurrence mendatang yang belum dikunci dan belum dimulai, sesuai kebijakan regenerasi.
- Menonaktifkan template tidak menghapus occurrence historis.

## 4.6 `template_days`

Menyimpan hari berulang per template.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `template_id` | UUID | Tidak | FK ke `schedule_templates` |
| `iso_weekday` | SMALLINT | Tidak | 1 sampai 7 |

**Constraint:** unique `(template_id, iso_weekday)` dan check `iso_weekday BETWEEN 1 AND 7`.

## 4.7 `schedule_occurrences`

Menyimpan satu kejadian aktivitas pada tanggal lokal tertentu. Tabel ini menjadi sumber utama kalender, tracking, reminder, dan rescheduling.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `user_id` | UUID | Tidak | FK ke `users`; memudahkan isolasi dan query kalender |
| `task_id` | UUID | Tidak | FK ke `tasks` |
| `template_id` | UUID | Ya | FK ke `schedule_templates` jika berasal dari recurrence |
| `schedule_date` | DATE | Tidak | Tanggal lokal occurrence |
| `timezone` | VARCHAR(64) | Tidak | Snapshot zona waktu occurrence |
| `planned_start_at` | TIMESTAMPTZ | Ya | Waktu mulai terjadwal; null jika belum ditempatkan |
| `planned_end_at` | TIMESTAMPTZ | Ya | Waktu selesai terjadwal; null jika belum ditempatkan |
| `duration_minutes` | INTEGER | Tidak | Snapshot durasi rencana dalam menit |
| `priority` | ENUM `task_priority` | Tidak | Snapshot prioritas pada saat occurrence dibuat |
| `flexibility` | ENUM `schedule_flexibility` | Tidak | Snapshot fleksibilitas pada saat occurrence dibuat |
| `status` | ENUM `occurrence_status` | Tidak | Default `scheduled` |
| `actual_start_at` | TIMESTAMPTZ | Ya | Waktu aktual mulai |
| `actual_end_at` | TIMESTAMPTZ | Ya | Waktu aktual selesai |
| `postponed_reason` | TEXT | Ya | Alasan penundaan, opsional |
| `skipped_reason` | TEXT | Ya | Alasan dilewati, opsional |
| `version` | INTEGER | Tidak | Default 1; optimistic concurrency |
| `origin_key` | VARCHAR(180) | Tidak | Kunci idempotensi pembentukan occurrence; unique |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat data berubah |

**Constraint penting:**

- `duration_minutes > 0`.
- `planned_start_at` dan `planned_end_at` harus keduanya null atau keduanya terisi.
- Jika keduanya terisi, `planned_end_at > planned_start_at`.
- Jika `status = completed`, `actual_end_at` seharusnya tersedia setelah proses completion berhasil.
- `version >= 1`.
- `origin_key` unique untuk mencegah occurrence ganda.

**Mengapa menyimpan snapshot?**

Task dapat berubah setelah occurrence dibuat. Snapshot `priority`, `flexibility`, dan `duration_minutes` membuat rencana historis tetap dapat dijelaskan. Untuk occurrence mendatang yang belum dikunci, perubahan task/template dapat diterapkan melalui service yang eksplisit.

**Aturan `origin_key`:**

- Occurrence dari template: `template:<template_uuid>:<YYYY-MM-DD>`.
- Occurrence one-time: buat UUID sumber unik, misalnya `one-time:<uuid>`.
- Occurrence hasil konfirmasi AI menggunakan pola one-time atau template sesuai tipe aktivitas.

## 4.8 `activity_logs`

Menyimpan riwayat peristiwa pelaksanaan. Sifatnya append-only untuk menjaga jejak aktivitas.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `occurrence_id` | UUID | Tidak | FK ke `schedule_occurrences` |
| `event_type` | ENUM `activity_event_type` | Tidak | `started`, `completed`, `postponed`, `skipped`, `note_added` |
| `occurred_at` | TIMESTAMPTZ | Tidak | Waktu peristiwa terjadi |
| `notes` | TEXT | Ya | Catatan atau alasan |
| `metadata` | JSONB | Ya | Metadata tambahan yang tidak menjadi sumber kebenaran utama |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |

Index `(occurrence_id, occurred_at)`.

Perubahan status pada `schedule_occurrences` dan pencatatan event pada `activity_logs` dilakukan dalam satu transaksi agar keduanya konsisten.

## 4.9 `ai_interactions`

Menyimpan satu sesi input AI dan status pemrosesannya.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `user_id` | UUID | Tidak | FK ke `users` |
| `raw_input` | TEXT | Tidak | Kalimat asli pengguna; tunduk pada kebijakan retensi |
| `request_date` | DATE | Tidak | Tanggal lokal acuan saat request dibuat |
| `timezone` | VARCHAR(64) | Tidak | Zona waktu saat interpretasi |
| `status` | ENUM `ai_interaction_status` | Tidak | `processing`, `needs_clarification`, `draft`, `confirmed`, `cancelled`, `failed`, `expired` |
| `provider` | VARCHAR(80) | Ya | Nama penyedia LLM |
| `model` | VARCHAR(120) | Ya | Identifikasi model |
| `parsed_output` | JSONB | Ya | Output terstruktur asli yang telah disanitasi |
| `clarification_questions` | JSONB | Ya | Daftar pertanyaan klarifikasi |
| `error_code` | VARCHAR(80) | Ya | Kode kegagalan tanpa data rahasia |
| `expires_at` | TIMESTAMPTZ | Ya | Batas kedaluwarsa draft |
| `confirmed_at` | TIMESTAMPTZ | Ya | Waktu konfirmasi |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat status berubah |

Index `(user_id, created_at DESC)` dan `(status, expires_at)` untuk pembersihan draft kedaluwarsa.

**Privasi:** simpan raw input hanya selama dibutuhkan untuk menampilkan draft/troubleshooting. Tentukan retensi sebelum produksi; jangan menyimpan prompt sistem, secret, atau data yang tidak relevan.

## 4.10 `ai_draft_items`

Setiap aktivitas hasil parsing disimpan sebagai item draft yang dapat diedit secara terpisah.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `interaction_id` | UUID | Tidak | FK ke `ai_interactions` |
| `title` | VARCHAR(180) | Tidak | Judul draft |
| `activity_date` | DATE | Ya | Tanggal lokal untuk one-time activity; null jika unscheduled |
| `start_time` | TIME | Ya | Jam lokal; null jika belum ditentukan |
| `end_time` | TIME | Ya | Jam lokal; dipakai bila input menyebut rentang waktu |
| `duration_minutes` | INTEGER | Ya | Harus positif jika terisi |
| `category_name` | VARCHAR(60) | Ya | Nama kategori hasil interpretasi; dipetakan ke category milik user saat konfirmasi |
| `priority` | ENUM `task_priority` | Tidak | Default hasil parsing `normal` atau nilai eksplisit |
| `flexibility` | ENUM `schedule_flexibility` | Tidak | Default hasil parsing `flexible` atau nilai eksplisit |
| `recurrence_rule` | JSONB | Ya | MVP: objek hari berulang dan tanggal mulai/akhir |
| `deadline_at` | TIMESTAMPTZ | Ya | Deadline jika disebutkan |
| `notes` | TEXT | Ya | Catatan tambahan |
| `validation_state` | ENUM `draft_validation_state` | Tidak | `valid`, `needs_clarification`, `invalid`, `conflict` |
| `validation_messages` | JSONB | Ya | Pesan validasi untuk UI |
| `created_task_id` | UUID | Ya | FK ke task setelah berhasil dikonfirmasi |
| `created_occurrence_id` | UUID | Ya | FK ke occurrence one-time jika relevan |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat draft diedit |

Index `(interaction_id)`.

**Aturan:**

- Draft belum menjadi task atau occurrence aktif.
- Draft yang belum lengkap dapat memiliki `validation_state = needs_clarification`.
- Untuk aktivitas yang hanya memiliki durasi tanpa jam, item dapat dikonfirmasi sebagai task fleksibel tanpa occurrence terjadwal, atau menjadi occurrence unscheduled bila tanggalnya diketahui.
- Untuk recurring, `recurrence_rule` harus berisi hari dan rentang tanggal yang valid sebelum template dibuat.
- `created_task_id`/`created_occurrence_id` hanya diisi saat transaksi konfirmasi berhasil.

Contoh `recurrence_rule` MVP:

```json
{
  "frequency": "weekly",
  "iso_weekdays": [1, 2, 3, 4, 5],
  "starts_on": "2026-12-31",
  "ends_on": null
}
```

## 4.11 `reschedule_proposals`

Menyimpan satu proposal perubahan jadwal.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `user_id` | UUID | Tidak | FK ke `users` |
| `status` | ENUM `proposal_status` | Tidak | `pending`, `approved`, `rejected`, `expired`, `stale` |
| `trigger_reason` | ENUM `reschedule_trigger` | Tidak | Pemicu proposal |
| `trigger_occurrence_id` | UUID | Ya | Occurrence pemicu jika ada |
| `summary` | TEXT | Ya | Ringkasan perubahan untuk UI |
| `expires_at` | TIMESTAMPTZ | Tidak | Batas berlaku proposal |
| `decided_at` | TIMESTAMPTZ | Ya | Waktu keputusan pengguna |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat status berubah |

Proposal `pending` yang sudah melewati `expires_at` harus dianggap tidak berlaku dan tidak dapat disetujui.

## 4.12 `reschedule_proposal_items`

Menyimpan perubahan yang diusulkan untuk tiap occurrence.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `proposal_id` | UUID | Tidak | FK ke `reschedule_proposals` |
| `occurrence_id` | UUID | Tidak | FK ke `schedule_occurrences` |
| `expected_version` | INTEGER | Tidak | Versi occurrence saat proposal dibuat |
| `old_schedule_date` | DATE | Tidak | Tanggal lokal sebelum perubahan |
| `new_schedule_date` | DATE | Tidak | Tanggal lokal yang diusulkan |
| `old_start_at` | TIMESTAMPTZ | Ya | Waktu mulai awal |
| `old_end_at` | TIMESTAMPTZ | Ya | Waktu selesai awal |
| `new_start_at` | TIMESTAMPTZ | Ya | Waktu mulai usulan; null untuk usulan unscheduled jika diizinkan |
| `new_end_at` | TIMESTAMPTZ | Ya | Waktu selesai usulan |
| `reason` | TEXT | Ya | Alasan perubahan occurrence ini |

**Constraint:** unique `(proposal_id, occurrence_id)`.

Saat proposal disetujui, backend wajib memastikan:

- Proposal masih `pending` dan belum expired.
- Semua occurrence masih milik user pemilik proposal.
- `version` occurrence sama dengan `expected_version`.
- Occurrence masih dapat dipindahkan (`flexible`, bukan `completed`, bukan `in_progress`).
- Slot baru memenuhi hard constraints dan tidak konflik dengan jadwal terkini.

Jika satu item gagal, seluruh proposal dibatalkan/ditolak untuk diterapkan. Jangan menerapkan sebagian item tanpa pilihan eksplisit dari pengguna.

## 4.13 `schedule_history`

Menyimpan riwayat perubahan yang sudah diterapkan.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `user_id` | UUID | Tidak | FK ke `users` |
| `occurrence_id` | UUID | Tidak | FK ke `schedule_occurrences` |
| `proposal_id` | UUID | Ya | FK ke proposal jika perubahan berasal dari rescheduler |
| `changed_by` | ENUM `schedule_change_actor` | Tidak | `user`, `rescheduler`, `system` |
| `reason` | VARCHAR(180) | Tidak | Alasan ringkas |
| `before_data` | JSONB | Tidak | Snapshot sebelum perubahan |
| `after_data` | JSONB | Tidak | Snapshot setelah perubahan |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |

Index `(occurrence_id, created_at DESC)` dan `(user_id, created_at DESC)`.

Riwayat dibuat dalam transaksi yang sama dengan perubahan occurrence. Jangan gunakan `schedule_history` untuk menyimpan data rahasia atau seluruh isi prompt AI.

## 4.14 `reminders`

Menyimpan job pengingat yang harus diproses background worker.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `user_id` | UUID | Tidak | FK ke `users` |
| `occurrence_id` | UUID | Tidak | FK ke `schedule_occurrences` |
| `reminder_type` | ENUM `reminder_type` | Tidak | `preparation`, `start`, `follow_up`, `confirmation` |
| `scheduled_at` | TIMESTAMPTZ | Tidak | Waktu pengiriman |
| `status` | ENUM `reminder_status` | Tidak | `pending`, `processing`, `sent`, `failed`, `cancelled` |
| `dedupe_key` | VARCHAR(220) | Tidak | Unique idempotency key |
| `attempt_count` | SMALLINT | Tidak | Default 0 |
| `last_error_code` | VARCHAR(80) | Ya | Kode error aman |
| `sent_at` | TIMESTAMPTZ | Ya | Waktu berhasil diproses |
| `locked_at` | TIMESTAMPTZ | Ya | Untuk proses claim job |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `updated_at` | TIMESTAMPTZ | Tidak | Diperbarui saat data berubah |

**Index:** partial index pada `scheduled_at` untuk baris `status = 'pending'`; index `(occurrence_id, status)`.

**Contoh dedupe key:** `<occurrence_id>:preparation:<scheduled_at_iso>`.

**Aturan:**

- Reminder hanya dibuat untuk occurrence dengan jadwal mulai yang tersedia.
- Saat waktu occurrence berubah, pending reminder lama dibatalkan dan reminder baru dibuat.
- Reminder tidak boleh mengubah status occurrence secara otomatis menjadi `completed` atau `skipped`.
- Worker harus mengambil job dengan mekanisme aman untuk concurrent worker, misalnya transaksi dan `FOR UPDATE SKIP LOCKED`.
- Setelah batas retry tercapai, tandai `failed` dan catat error code tanpa menyimpan secret.

## 4.15 `notification_subscriptions`

Menyimpan subscription Web Push per browser/perangkat.

| Kolom | Tipe | Null | Aturan/Keterangan |
|---|---|---:|---|
| `id` | UUID | Tidak | PK |
| `user_id` | UUID | Tidak | FK ke `users` |
| `endpoint` | TEXT | Tidak | Endpoint push; unique |
| `p256dh_key` | TEXT | Tidak | Public key dari subscription |
| `auth_key` | TEXT | Tidak | Auth secret dari subscription |
| `user_agent` | TEXT | Ya | Identifikasi perangkat untuk troubleshooting |
| `created_at` | TIMESTAMPTZ | Tidak | Default `now()` |
| `last_used_at` | TIMESTAMPTZ | Ya | Terakhir digunakan |

Endpoint harus diperlakukan sebagai data sensitif. Hapus subscription jika provider memberi respons bahwa endpoint sudah tidak valid/gone.

---

# 5. Enum dan Nilai yang Diizinkan

Rekomendasi enum PostgreSQL:

```sql
CREATE TYPE task_priority AS ENUM ('critical', 'important', 'normal', 'optional');
CREATE TYPE schedule_flexibility AS ENUM ('fixed', 'flexible');
CREATE TYPE task_status AS ENUM ('active', 'archived');
CREATE TYPE template_status AS ENUM ('active', 'paused', 'archived');
CREATE TYPE occurrence_status AS ENUM ('scheduled', 'in_progress', 'completed', 'postponed', 'skipped');
CREATE TYPE activity_event_type AS ENUM ('started', 'completed', 'postponed', 'skipped', 'note_added');
CREATE TYPE ai_interaction_status AS ENUM ('processing', 'needs_clarification', 'draft', 'confirmed', 'cancelled', 'failed', 'expired');
CREATE TYPE draft_validation_state AS ENUM ('valid', 'needs_clarification', 'invalid', 'conflict');
CREATE TYPE proposal_status AS ENUM ('pending', 'approved', 'rejected', 'expired', 'stale');
CREATE TYPE reschedule_trigger AS ENUM ('extended_activity', 'new_activity_conflict', 'postponed_activity', 'manual_request', 'fixed_time_change');
CREATE TYPE schedule_change_actor AS ENUM ('user', 'rescheduler', 'system');
CREATE TYPE reminder_type AS ENUM ('preparation', 'start', 'follow_up', 'confirmation');
CREATE TYPE reminder_status AS ENUM ('pending', 'processing', 'sent', 'failed', 'cancelled');
```

Catatan: nilai enum yang dipakai aplikasi harus dikelola melalui migration. Jangan mengganti ejaan enum secara langsung tanpa migration dan penyesuaian kode.

---

# 6. Constraint dan Aturan Integritas

## 6.1 Constraint Dasar

Contoh check constraint penting:

```sql
ALTER TABLE user_preferences
  ADD CONSTRAINT chk_user_preferences_active_hours
  CHECK (active_end > active_start);

ALTER TABLE user_preferences
  ADD CONSTRAINT chk_user_preferences_buffer
  CHECK (buffer_minutes >= 0);

ALTER TABLE tasks
  ADD CONSTRAINT chk_tasks_duration
  CHECK (estimated_duration_minutes IS NULL OR estimated_duration_minutes > 0);

ALTER TABLE schedule_templates
  ADD CONSTRAINT chk_templates_date_range
  CHECK (ends_on IS NULL OR ends_on >= starts_on);

ALTER TABLE schedule_templates
  ADD CONSTRAINT chk_templates_duration
  CHECK (duration_minutes > 0);

ALTER TABLE template_days
  ADD CONSTRAINT chk_template_days_iso
  CHECK (iso_weekday BETWEEN 1 AND 7);

ALTER TABLE schedule_occurrences
  ADD CONSTRAINT chk_occurrence_duration
  CHECK (duration_minutes > 0);

ALTER TABLE schedule_occurrences
  ADD CONSTRAINT chk_occurrence_planned_range
  CHECK (
    (planned_start_at IS NULL AND planned_end_at IS NULL)
    OR
    (planned_start_at IS NOT NULL AND planned_end_at IS NOT NULL AND planned_end_at > planned_start_at)
  );

ALTER TABLE schedule_occurrences
  ADD CONSTRAINT chk_occurrence_actual_range
  CHECK (
    actual_start_at IS NULL OR actual_end_at IS NULL OR actual_end_at >= actual_start_at
  );
```

Constraint ini contoh dasar. Validasi silang antar tabel, seperti memastikan `category_id` dimiliki `user_id` yang sama, dilakukan di service layer dan dapat diperkuat dengan composite key bila diperlukan.

## 6.2 Foreign Key dan Strategi Penghapusan

| Relasi | Strategi yang disarankan | Alasan |
|---|---|---|
| `users` → `user_preferences` | `ON DELETE CASCADE` | Preferensi tidak bermakna tanpa akun |
| `users` → `categories` | `RESTRICT` atau penghapusan terkontrol | Hindari kehilangan kategori yang direferensikan |
| `users` → `tasks` | Penghapusan akun melalui proses terkontrol; selain itu `RESTRICT` | Menjaga urutan penghapusan dan audit |
| `tasks` → `schedule_templates` | `RESTRICT` atau arsip task | Template perlu tetap punya master task |
| `tasks` → `schedule_occurrences` | `RESTRICT` | Jangan menghapus riwayat jadwal |
| `schedule_templates` → `template_days` | `CASCADE` | Hari template tidak berdiri sendiri |
| `schedule_templates` → `schedule_occurrences` | `SET NULL` atau simpan referensi sesuai kebijakan | Occurrence historis tetap ada setelah template diarsipkan/dihapus terkontrol |
| `schedule_occurrences` → logs/reminders/history | `RESTRICT` dan arsip/purge terkontrol | Riwayat aktivitas harus terjaga |
| `ai_interactions` → `ai_draft_items` | `CASCADE` hanya untuk draft yang belum dikonfirmasi dan sesuai retensi | Item draft tidak berdiri sendiri |
| `reschedule_proposals` → proposal items | `CASCADE` | Item adalah bagian dari proposal |
| `notification_subscriptions` → users | `CASCADE` | Subscription milik akun |

Untuk penghapusan akun, implementasikan service khusus yang memeriksa retensi dan menghapus data secara terencana dalam transaksi/batch, bukan mengandalkan cascade besar tanpa kendali.

## 6.3 Pencegahan Benturan Jadwal

Pencegahan overlap sebaiknya dilakukan pada dua lapisan:

1. **Service layer:** Scheduling Engine memeriksa slot sebelum membuat/mengubah occurrence.
2. **Database layer:** transaksi dan locking menjaga agar dua request bersamaan tidak sama-sama mengambil slot yang sama.

PostgreSQL dapat menggunakan exclusion constraint dengan range dan GiST untuk mencegah overlap pada occurrence terjadwal. Implementasi harus mempertimbangkan bahwa slot kosong (`NULL`) tidak masuk ke constraint dan occurrence dari user berbeda tidak saling bertabrakan. Pendekatan ini membutuhkan extension `btree_gist`.

Contoh konseptual (sesuaikan nama enum/kolom saat migration):

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Jika ingin menegakkan non-overlap pada tingkat database,
-- buat partial exclusion constraint untuk occurrence yang memiliki rentang waktu.
-- Pastikan kebijakan status dan user_id sudah ditentukan dengan tepat.
-- Alternatif MVP: serialize perubahan jadwal per user dengan row/advisory lock,
-- lalu validasi overlap di service dalam transaksi.
```

Untuk MVP, pendekatan yang paling mudah dipahami adalah validasi overlap di Scheduling Engine ditambah transaksi dan lock per pengguna saat operasi penjadwalan. Exclusion constraint dapat ditambahkan setelah bentuk data serta perilaku overlap final diuji.

---

# 7. Index yang Direkomendasikan

| Tabel | Index | Tujuan |
|---|---|---|
| `users` | unique `(email)` | Login |
| `categories` | unique `(user_id, name)` | Mencegah nama kategori ganda per user |
| `tasks` | `(user_id, status)` | Daftar task aktif |
| `tasks` | `(user_id, priority)` | Filter prioritas |
| `tasks` | `(user_id, category_id)` | Filter kategori |
| `schedule_templates` | `(task_id, status)` | Template aktif per task |
| `template_days` | unique `(template_id, iso_weekday)` | Hari template tidak ganda |
| `schedule_occurrences` | unique `(origin_key)` | Idempotensi occurrence |
| `schedule_occurrences` | `(user_id, schedule_date, planned_start_at)` | Kalender harian/mingguan |
| `schedule_occurrences` | `(user_id, status, schedule_date)` | Tracking dan filter status |
| `activity_logs` | `(occurrence_id, occurred_at DESC)` | Riwayat pelaksanaan |
| `ai_interactions` | `(user_id, created_at DESC)` | Riwayat input AI |
| `ai_interactions` | `(status, expires_at)` | Pembersihan draft kedaluwarsa |
| `ai_draft_items` | `(interaction_id)` | Memuat item draft |
| `reschedule_proposals` | `(user_id, status, created_at DESC)` | Daftar proposal pengguna |
| `reschedule_proposal_items` | unique `(proposal_id, occurrence_id)` | Satu perubahan per occurrence per proposal |
| `schedule_history` | `(occurrence_id, created_at DESC)` | Riwayat jadwal |
| `reminders` | partial `(scheduled_at)` untuk `pending` | Worker mengambil reminder jatuh tempo |
| `reminders` | unique `(dedupe_key)` | Mencegah reminder duplikat |
| `notification_subscriptions` | unique `(endpoint)` | Menghindari subscription ganda |

Hindari membuat index untuk setiap kolom sejak awal. Pantau query aktual dan gunakan `EXPLAIN ANALYZE` setelah ada data penggunaan.

---

# 8. Transaksi Database Penting

## 8.1 Konfirmasi AI Activity Input

Satu kali konfirmasi dapat membuat satu atau beberapa task, template, occurrence, dan reminder.

Urutan transaksi:

1. Lock atau validasi `ai_interactions` milik user.
2. Pastikan status masih `draft`, belum expired, dan belum pernah dikonfirmasi.
3. Ambil seluruh `ai_draft_items` yang valid.
4. Validasi ulang seluruh data, kategori, waktu, recurrence, dan konflik.
5. Buat task untuk tiap item (atau gunakan ulang hanya jika aturan duplikasi eksplisit tersedia).
6. Untuk one-time scheduled item, buat occurrence.
7. Untuk recurring item, buat template, template days, dan occurrence pada rentang horizon yang ditetapkan.
8. Untuk unscheduled item, buat task tanpa occurrence terjadwal.
9. Buat reminder untuk occurrence yang memiliki waktu mulai.
10. Tautkan draft ke task/occurrence hasil pembuatan.
11. Ubah interaction menjadi `confirmed` dan isi `confirmed_at`.
12. Commit.

Jika salah satu item gagal, rollback seluruh transaksi. PRD MVP menetapkan penyimpanan batch secara atomik; partial save tidak dilakukan diam-diam.

**Idempotensi:** gunakan status interaction, unique `origin_key`, dan/atau confirmation request key agar request konfirmasi yang dikirim ulang tidak membuat duplikasi.

## 8.2 Persetujuan Reschedule Proposal

1. Mulai transaksi.
2. Lock proposal (`SELECT ... FOR UPDATE`).
3. Verifikasi pemilik, status `pending`, dan `expires_at`.
4. Lock seluruh occurrence yang akan berubah secara konsisten.
5. Bandingkan `schedule_occurrences.version` dengan `expected_version` pada setiap item.
6. Jika ada versi berbeda, tandai proposal `stale` atau minta analisis ulang; jangan menerapkan perubahan.
7. Validasi ulang hard constraints, fixed/flexible, status, deadline, jam aktif, dan konflik.
8. Update seluruh occurrence dan increment `version`.
9. Simpan `schedule_history` untuk setiap occurrence yang berubah.
10. Batalkan pending reminder lama dan buat reminder baru berdasarkan jadwal baru.
11. Ubah proposal menjadi `approved` dan isi `decided_at`.
12. Commit.

Jika validasi satu occurrence gagal, rollback semua perubahan proposal.

## 8.3 Pembaruan Status Aktivitas

Saat pengguna memulai/menyelesaikan/menunda/melewati occurrence:

- Validasi status saat ini dan transisi yang diizinkan.
- Update occurrence.
- Catat satu baris `activity_logs`.
- Sesuaikan reminder yang tidak lagi relevan.
- Jika perubahan aktual memicu konflik, buat proses analisis reschedule setelah perubahan status tersimpan atau dalam alur yang terkontrol.

## 8.4 Pembuatan Occurrence dari Template

- Worker mengambil template `active`.
- Tentukan rentang tanggal yang belum digenerate.
- Cocokkan ISO weekday dan `starts_on`/`ends_on`.
- Bentuk `origin_key` deterministik.
- Hitung timestamp absolut dari tanggal lokal, jam lokal, dan timezone template.
- Insert dengan `ON CONFLICT (origin_key) DO NOTHING` atau upsert yang aman.
- Perbarui `generated_until` setelah batch berhasil.

Jangan mengubah occurrence `completed`, `in_progress`, atau occurrence masa lalu ketika template diperbarui.

---

# 9. Status dan Transisi Data

## 9.1 Task

```text
active <--> archived
```

Pengarsipan task tidak menghapus occurrence yang telah dibuat.

## 9.2 Schedule Template

```text
active <--> paused --> archived
```

Template paused/archived tidak menghasilkan occurrence baru. Occurrence yang sudah ada tetap mengikuti kebijakan pengelolaan occurrence.

## 9.3 Schedule Occurrence

Transisi umum:

```text
scheduled --> in_progress --> completed
scheduled --> postponed
scheduled --> skipped
postponed --> scheduled
postponed --> in_progress
```

Aturan tambahan:

- `completed` adalah terminal untuk pelaksanaan normal; koreksi dilakukan melalui proses khusus, bukan perubahan diam-diam.
- `in_progress` tidak boleh digeser oleh rescheduler.
- `postponed` harus memiliki tindakan lanjutan: dijadwalkan ulang atau tetap unscheduled.
- `overdue` bukan enum tersimpan; hitung dari waktu dan status.

## 9.4 AI Interaction

```text
processing --> needs_clarification --> draft --> confirmed
processing --> draft --> confirmed
processing --> failed
needs_clarification --> cancelled
 draft --> cancelled
 draft --> expired
```

`confirmed`, `cancelled`, `failed`, dan `expired` adalah status final untuk draft yang sama. Jika pengguna mengubah input secara substantif setelah draft selesai, buat interaction baru atau revisi draft dengan versioning yang jelas.

## 9.5 Reschedule Proposal

```text
pending --> approved
pending --> rejected
pending --> expired
pending --> stale
```

Proposal final tidak dapat disetujui ulang.

## 9.6 Reminder

```text
pending --> processing --> sent
pending --> cancelled
processing --> failed
processing --> pending   (retry terkontrol)
```

Gunakan lock/claim dan batas retry agar worker ganda tidak mengirim reminder yang sama secara bersamaan.

---

# 10. Data Retention, Privacy, dan Backup

## 10.1 Data Sensitif

- `password_hash` hanya menyimpan hash.
- Push endpoint dan keys hanya digunakan untuk pengiriman notifikasi.
- `ai_interactions.raw_input` dapat mengandung informasi pribadi; batasi akses dan masa simpan.
- Jangan menyimpan API key, token provider, atau secret di database sebagai teks biasa.
- `metadata` dan JSONB tidak boleh menjadi tempat menyimpan informasi rahasia yang tidak dibutuhkan.

## 10.2 Retensi Awal yang Disarankan

Kebijakan final perlu ditetapkan sebelum produksi. Default operasional yang dapat dipertimbangkan:

- Draft AI yang belum dikonfirmasi: kedaluwarsa otomatis setelah 24 jam atau durasi yang ditentukan produk.
- Raw input AI: simpan selama diperlukan untuk draft dan troubleshooting; sediakan penghapusan/anonymization sesuai kebijakan privasi.
- Activity logs dan schedule history: pertahankan selama akun aktif agar pengguna dapat melihat riwayat.
- Subscription invalid: hapus setelah provider menyatakan endpoint tidak valid.
- Reminder sent/failed lama: arsip atau hapus setelah periode operasional yang ditetapkan.

Durasi retensi tersebut adalah rekomendasi teknis, bukan keputusan legal atau kebijakan final produk.

## 10.3 Backup

Untuk produksi:

- Aktifkan backup otomatis database.
- Tentukan target RPO/RTO sesuai kebutuhan pribadi dan biaya hosting.
- Uji proses restore, bukan hanya memastikan backup berhasil dibuat.
- Simpan backup di lokasi terpisah dari database utama.
- Jangan memasukkan `.env` atau dump berisi data pribadi ke Git.

---

# 11. Implementasi dengan Prisma

Prisma digunakan untuk model, migration, query, dan transaksi. Constraint PostgreSQL yang tidak diekspresikan sepenuhnya oleh Prisma (misalnya partial index atau exclusion constraint) dapat dibuat melalui SQL migration manual.

## 11.1 Panduan Koneksi PostgreSQL Lokal

1. Install PostgreSQL lokal dan pastikan service PostgreSQL berjalan.
2. Buat database development, misalnya `personal_schedule_manager`.
3. Buat user database development atau gunakan user lokal yang memiliki hak membuat schema dan migration.
4. Set `DATABASE_URL` pada `.env` backend:

   ```dotenv
   DATABASE_URL=postgresql://psm:psm@localhost:5432/personal_schedule_manager
   ```

5. Sesuaikan username, password, host, port, dan nama database dengan instalasi lokal.
6. Jangan memasukkan password production atau `.env` ke Git.
7. Gunakan database terpisah untuk integration test agar data development tidak berubah.

Contoh koneksi dengan user PostgreSQL lokal:

```dotenv
DATABASE_URL=postgresql://postgres:<password>@localhost:5432/personal_schedule_manager
```

Pastikan koneksi dapat diuji dengan `psql` atau tool database sebelum menjalankan migration.

## 11.2 Rekomendasi Mapping

- `UUID` → `String @id @default(uuid()) @db.Uuid`.
- `TIMESTAMPTZ` → `DateTime @db.Timestamptz(6)`.
- `DATE` → `DateTime @db.Date`.
- `TIME` → `DateTime @db.Time(6)`.
- `JSONB` → `Json @db.JsonB`.
- PostgreSQL enum → Prisma `enum`.
- Array hari aktif → `Int[]` untuk PostgreSQL.

## 11.3 Contoh Model Prisma Inti

Potongan berikut adalah contoh pola, bukan seluruh `schema.prisma` final. Relasi tambahan, enum, index, dan nama map perlu dilengkapi sesuai implementasi.

```prisma
enum TaskPriority {
  critical
  important
  normal
  optional
}

enum ScheduleFlexibility {
  fixed
  flexible
}

enum OccurrenceStatus {
  scheduled
  in_progress
  completed
  postponed
  skipped
}

model User {
  id           String   @id @default(uuid()) @db.Uuid
  name         String   @db.VarChar(120)
  email        String   @unique @db.VarChar(255)
  passwordHash String   @map("password_hash") @db.VarChar(255)
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt    DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)

  preferences UserPreference?
  categories  Category[]
  tasks       Task[]

  @@map("users")
}

model UserPreference {
  id           String   @id @default(uuid()) @db.Uuid
  userId       String   @unique @map("user_id") @db.Uuid
  timezone     String   @default("Asia/Jakarta") @db.VarChar(64)
  activeStart  DateTime @map("active_start") @db.Time(6)
  activeEnd    DateTime @map("active_end") @db.Time(6)
  activeDays   Int[]    @default([1, 2, 3, 4, 5]) @map("active_days")
  bufferMinutes Int    @default(15) @map("buffer_minutes")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("user_preferences")
}

model Task {
  id                       String              @id @default(uuid()) @db.Uuid
  userId                   String              @map("user_id") @db.Uuid
  categoryId               String?             @map("category_id") @db.Uuid
  title                    String              @db.VarChar(180)
  priority                 TaskPriority        @default(normal)
  flexibility              ScheduleFlexibility @default(flexible)
  estimatedDurationMinutes Int?                @map("estimated_duration_minutes")
  createdAt                DateTime            @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt                DateTime            @updatedAt @map("updated_at") @db.Timestamptz(6)

  user User @relation(fields: [userId], references: [id])

  @@index([userId, priority])
  @@map("tasks")
}

model ScheduleOccurrence {
  id              String           @id @default(uuid()) @db.Uuid
  userId          String           @map("user_id") @db.Uuid
  taskId          String           @map("task_id") @db.Uuid
  scheduleDate    DateTime         @map("schedule_date") @db.Date
  plannedStartAt  DateTime?        @map("planned_start_at") @db.Timestamptz(6)
  plannedEndAt    DateTime?        @map("planned_end_at") @db.Timestamptz(6)
  durationMinutes Int              @map("duration_minutes")
  status          OccurrenceStatus @default(scheduled)
  version         Int              @default(1)
  originKey       String           @unique @map("origin_key") @db.VarChar(180)
  createdAt       DateTime         @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt       DateTime         @updatedAt @map("updated_at") @db.Timestamptz(6)

  @@index([userId, scheduleDate, plannedStartAt])
  @@map("schedule_occurrences")
}
```

> Jangan menyalin potongan ini sebagai schema final tanpa melengkapi semua model dan relasi. Jalankan `prisma migrate dev` pada development, review SQL migration yang dihasilkan, dan uji constraint PostgreSQL.

## 11.3 Transaksi Prisma

Gunakan interactive transaction untuk operasi multi-step seperti konfirmasi AI dan approval reschedule:

```ts
await prisma.$transaction(async (tx) => {
  // 1. Ambil dan validasi draft/proposal milik user.
  // 2. Validasi ulang data dan konflik.
  // 3. Buat/update seluruh record terkait.
  // 4. Simpan history dan reminder.
  // 5. Ubah status draft/proposal.
});
```

Untuk concurrency yang ketat, gunakan raw SQL terkontrol untuk row locking (`FOR UPDATE`) atau implementasikan optimistic concurrency dengan `version`. Jangan mengandalkan pengecekan konflik yang dilakukan jauh sebelum transaksi tanpa validasi ulang.

---

# 12. Checklist Sebelum Implementasi

## Database Foundation

- [ ] PostgreSQL tersedia pada environment development.
- [ ] Prisma terhubung dan migration awal dibuat.
- [ ] UUID dan timestamp konvensional digunakan.
- [ ] Enum inti dibuat.
- [ ] Foreign key dan unique constraint diterapkan.
- [ ] Data akun terisolasi berdasarkan `user_id`.

## Activity & Schedule

- [ ] Task dipisahkan dari occurrence.
- [ ] Template dipisahkan dari occurrence.
- [ ] Recurring menggunakan ISO weekday.
- [ ] Occurrence menyimpan snapshot durasi, prioritas, fleksibilitas, dan timezone.
- [ ] Occurrence unscheduled didukung dengan planned timestamp null.
- [ ] `origin_key` mencegah occurrence duplikat.
- [ ] Status dan transisi diuji.

## AI & Rescheduling

- [ ] AI interaction dan draft item terpisah dari data aktif.
- [ ] Draft dapat diedit/dibatalkan.
- [ ] Konfirmasi AI atomik dan idempotent.
- [ ] Proposal memiliki expiry dan expected version.
- [ ] Approval reschedule memvalidasi ulang semua item.
- [ ] Schedule history ditulis dalam transaksi.

## Reminder & Operations

- [ ] Reminder memiliki dedupe key.
- [ ] Worker mengambil job secara aman.
- [ ] Reminder lama dibatalkan ketika jadwal berubah.
- [ ] Subscription Web Push dapat dihapus saat invalid.
- [ ] Backup dan restore diuji.

---

# 13. Keputusan yang Masih Terbuka

Keputusan ini harus dicatat ketika implementasi dimulai:

1. Apakah aplikasi membutuhkan tabel sesi/refresh token terpisah atau memakai session store dari library autentikasi.
2. Berapa lama raw input AI dan draft yang tidak dikonfirmasi disimpan.
3. Berapa hari ke depan recurring occurrence dibuat (contoh: 30 atau 60 hari).
4. Apakah perubahan timezone user hanya berlaku untuk occurrence mendatang atau juga memengaruhi interpretasi occurrence yang sudah dibuat.
5. Apakah satu task boleh memiliki beberapa occurrence pada tanggal yang sama.
6. Apakah kategori default dibuat saat registrasi atau disediakan sebagai data sistem.
7. Apakah pengamanan overlap menggunakan application-level lock saja pada MVP atau ditambah exclusion constraint PostgreSQL.

**Default yang disarankan untuk MVP:** gunakan session/auth library yang dipilih pada System Design, retensi draft AI 24 jam sebelum expired, generate recurring occurrence 30 hari ke depan, perubahan timezone berlaku untuk occurrence baru saja, izinkan beberapa occurrence untuk satu task pada tanggal yang sama, kategori default dibuat saat onboarding, dan gunakan transaksi/optimistic concurrency serta validasi overlap di Scheduling Engine.

---

# 14. Ringkasan

Database Personal Schedule Manager menggunakan PostgreSQL dengan struktur yang memisahkan definisi aktivitas (`tasks`), pola aktivitas (`schedule_templates`), jadwal per tanggal (`schedule_occurrences`), dan pelaksanaan aktual (`activity_logs`). AI menyimpan hasil interpretasi sebagai draft, sedangkan rescheduling disimpan sebagai proposal. Keduanya hanya memengaruhi jadwal aktif setelah konfirmasi pengguna dan penerapan transaksi berhasil.

Pemisahan ini merupakan fondasi utama agar aplikasi dapat menangani jadwal berulang, perubahan waktu, aktivitas yang tertunda, dan riwayat tanpa kehilangan konsistensi data.
