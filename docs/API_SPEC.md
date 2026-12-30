# API Specification

## Personal Schedule Manager

| Informasi | Keterangan |
|---|---|
| Versi | 0.1 — Phase 0 |
| Status | Kontrak awal untuk MVP |
| Base URL | `/api` |
| Format | JSON |
| Autentikasi | Session cookie HTTP-only |

Dokumen ini adalah kontrak awal Phase 0. Implementasi tidak boleh mengubah response/error tanpa memperbarui dokumen ini.

## 1. Konvensi Umum

### 1.1 Success response

```json
{
  "data": {},
  "meta": null
}
```

`meta` digunakan untuk pagination/filter bila diperlukan.

### 1.2 Error response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request tidak valid.",
    "details": []
  }
}
```

Jangan mengirim stack trace, query, secret, atau detail internal.

### 1.3 HTTP status

| Status | Penggunaan |
|---|---|
| 200 | Berhasil |
| 201 | Resource dibuat |
| 400 | Payload tidak valid |
| 401 | Belum terautentikasi |
| 403 | Tidak berwenang |
| 404 | Resource tidak ditemukan/tidak dimiliki |
| 409 | Konflik jadwal, versi, atau state |
| 422 | Bentuk valid tetapi melanggar aturan bisnis |
| 429 | Rate limit |
| 500 | Kesalahan server |
| 503 | Layanan eksternal tidak tersedia |

### 1.4 Identitas dan ownership

- Route privat wajib terautentikasi.
- `user_id` selalu berasal dari session principal.
- User tidak boleh mengakses resource milik user lain.
- Timestamp response menggunakan ISO-8601 UTC; tanggal/jam lokal ditampilkan terpisah.

## 2. Authentication

| Method | Endpoint | Auth | Tujuan |
|---|---|---|---|
| POST | `/auth/register` | Tidak | Registrasi |
| POST | `/auth/login` | Tidak | Login |
| POST | `/auth/logout` | Ya | Logout |
| GET | `/me` | Ya | Profil dan preference ringkas |

### POST `/auth/register`

Request:

```json
{
  "name": "Aulia Rahman",
  "email": "aulia@example.com",
  "password": "minimal-12-karakter"
}
```

Response `201`:

```json
{
  "data": {
    "id": "uuid",
    "name": "Aulia Rahman",
    "email": "aulia@example.com"
  },
  "meta": null
}
```

Error utama: `EMAIL_ALREADY_EXISTS`, `VALIDATION_ERROR`, `TOO_MANY_REQUESTS`.

## 3. Preferences dan Categories

| Method | Endpoint | Tujuan |
|---|---|---|
| GET | `/preferences` | Membaca preferensi |
| PUT | `/preferences` | Mengubah preferensi |
| GET | `/categories` | Daftar kategori |
| POST | `/categories` | Membuat kategori |
| PATCH | `/categories/:id` | Mengubah kategori |
| DELETE | `/categories/:id` | Menghapus kategori bila tidak dipakai |

`timezone` wajib IANA; default `Asia/Jakarta`. `active_start`, `active_end`, `active_days`, dan `buffer_minutes` divalidasi server.

## 4. Tasks dan Schedule Templates

| Method | Endpoint | Tujuan |
|---|---|---|
| GET | `/tasks` | Daftar/filter task |
| POST | `/tasks` | Membuat task |
| GET | `/tasks/:id` | Detail task |
| PATCH | `/tasks/:id` | Mengubah task |
| POST | `/tasks/:id/archive` | Mengarsipkan task |
| POST | `/tasks/:id/restore` | Mengembalikan task |
| GET | `/schedule-templates` | Daftar template |
| POST | `/schedule-templates` | Membuat template |
| GET | `/schedule-templates/:id` | Detail template |
| PATCH | `/schedule-templates/:id` | Mengubah template |
| POST | `/schedule-templates/:id/pause` | Menunda template |
| POST | `/schedule-templates/:id/archive` | Mengarsipkan template |

### POST `/tasks`

Request:

```json
{
  "title": "Belajar React.js",
  "category_id": "uuid",
  "priority": "important",
  "flexibility": "flexible",
  "estimated_duration_minutes": 60,
  "deadline": "2026-12-31",
  "notes": null,
  "schedule": {
    "mode": "scheduled",
    "date": "2026-12-31",
    "start_time": "13:00",
    "end_time": "14:00"
  }
}
```

`schedule.mode` bernilai `scheduled` atau `unscheduled`.

## 5. Calendar dan Scheduling

| Method | Endpoint | Tujuan |
|---|---|---|
| GET | `/schedules/daily?date=YYYY-MM-DD` | Jadwal harian |
| GET | `/schedules/weekly?week_start=YYYY-MM-DD` | Jadwal mingguan |
| POST | `/scheduling/availability` | Mencari slot |
| POST | `/scheduling/conflicts` | Mengecek konflik |

Response schedule memakai occurrence yang sudah disimpan. Task unscheduled tidak boleh dipaksa masuk time grid.

## 6. AI Activity Input

| Method | Endpoint | Tujuan |
|---|---|---|
| POST | `/ai/parse-activity` | Membuat interaction/draft |
| GET | `/ai/interactions/:id` | Membaca interaction milik user |
| PATCH | `/ai/interactions/:id/items/:itemId` | Mengubah draft item |
| DELETE | `/ai/interactions/:id/items/:itemId` | Menghapus draft item |
| POST | `/ai/interactions/:id/confirm` | Menyimpan batch secara atomik |
| POST | `/ai/interactions/:id/cancel` | Membatalkan draft |

AI tidak boleh mengarang tanggal/jam/durasi yang tidak disebutkan. Draft hanya aktif setelah konfirmasi.

Error utama: `AI_PROVIDER_UNAVAILABLE`, `AI_OUTPUT_INVALID`, `AI_CLARIFICATION_REQUIRED`, `SCHEDULE_CONFLICT`, `DRAFT_EXPIRED`, `DRAFT_NOT_CONFIRMED`.

## 7. Rescheduler

| Method | Endpoint | Tujuan |
|---|---|---|
| POST | `/reschedule-proposals/analyze` | Membuat proposal |
| GET | `/reschedule-proposals/:id` | Detail proposal |
| PATCH | `/reschedule-proposals/:id` | Mengedit kandidat |
| POST | `/reschedule-proposals/:id/approve` | Menyetujui |
| POST | `/reschedule-proposals/:id/reject` | Menolak |

Approval hanya menerima proposal ID dan tidak menerima jadwal baru sebagai otoritatif. Backend mengambil proposal database, memeriksa expiry/version/conflict, lalu commit atomik.

## 8. Activity Tracking dan Reminder

| Method | Endpoint | Tujuan |
|---|---|---|
| POST | `/occurrences/:id/start` | Mulai |
| POST | `/occurrences/:id/complete` | Selesaikan |
| POST | `/occurrences/:id/postpone` | Tunda |
| POST | `/occurrences/:id/skip` | Lewati |
| GET | `/reminders` | Daftar reminder |
| GET | `/reminder-settings` | Membaca setting |
| PUT | `/reminder-settings` | Mengubah setting |
| POST | `/notifications/subscriptions` | Menyimpan Web Push subscription |
| DELETE | `/notifications/subscriptions/:id` | Menghapus subscription |

## 9. Endpoint yang Wajib Memiliki Idempotency

- Konfirmasi AI.
- Approval reschedule.
- Recurrence generator.
- Reminder processor.

Gunakan unique/dedupe key dan optimistic concurrency pada operasi yang dapat dijalankan ulang.

## 10. Error Codes MVP

| Code | Status | Arti |
|---|---|---|
| VALIDATION_ERROR | 400 | Request tidak valid |
| UNAUTHENTICATED | 401 | Session tidak valid |
| FORBIDDEN | 403 | Akses ditolak |
| NOT_FOUND | 404 | Resource tidak ada/tidak dimiliki |
| SCHEDULE_CONFLICT | 409/422 | Jadwal bertabrakan |
| OCCURRENCE_VERSION_CONFLICT | 409 | Occurrence berubah |
| INVALID_STATE_TRANSITION | 409 | Transisi status tidak sah |
| DRAFT_EXPIRED | 410 | Draft AI kedaluwarsa |
| AI_PROVIDER_UNAVAILABLE | 503 | Provider AI tidak tersedia |
| AI_OUTPUT_INVALID | 422 | Output AI tidak lolos schema |
| TOO_MANY_REQUESTS | 429 | Rate limit |
| INTERNAL_ERROR | 500 | Kesalahan tak terduga |

