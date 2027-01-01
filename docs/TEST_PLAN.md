# Test Plan

## Personal Schedule Manager

Dokumen ini menyusun test plan awal dari PRD dan Phase 0.

## 1. Testing Layers

1. Unit test: validasi, timezone, interval, recurrence, state transition, scoring.
2. Integration test: API + database test, ownership, transactions.
3. Worker test: reminder timing, dedupe, lock, retry, catch-up.
4. End-to-end: alur register sampai complete/reminder.
5. Responsive/accessibility: 1440, 1024, 834, 390, dan 360 px.

## 2. P0 Acceptance Tests

| ID | Skenario | Expected |
|---|---|---|
| AT-01 | Register/login/logout | Akun dibuat; session privat; logout mengakhiri session |
| AT-02 | User A mengakses resource User B | Ditolak |
| AT-03 | Task title kosong | Ditolak |
| AT-04 | Duration non-positive | Ditolak |
| AT-05 | Template Senin–Jumat | Occurrence hanya pada hari terpilih |
| AT-06 | Generator dijalankan dua kali | Tidak ada duplikasi |
| AT-07 | Cancel AI draft | Tidak ada task/occurrence/reminder aktif |
| AT-08 | AI output invalid | Ditolak, tidak tersimpan |
| AT-09 | AI tanpa waktu | Tidak mengarang waktu; unscheduled atau clarification |
| AT-10 | AI batch satu item gagal | Seluruh batch rollback |
| AT-11 | Conflict | Nama, tanggal, dan jam conflict ditampilkan |
| AT-12 | Fixed overlap | Tidak dapat dipindahkan |
| AT-13 | Proposal pending | Jadwal aktif tidak berubah |
| AT-14 | Proposal approve | Semua item commit atomik |
| AT-15 | Proposal stale | Tidak dapat approve |
| AT-16 | Proposal reject | Jadwal lama dipertahankan |
| AT-17 | Activity start/complete | Status dan actual time tersimpan |
| AT-18 | Postpone/skip | Status valid dan activity log tercatat |
| AT-19 | Reminder duplicate | Dedupe mencegah duplikasi |
| AT-20 | Reminder schedule change | Reminder lama dibatalkan |
| AT-21 | Web Push ditolak | In-app reminder tetap berjalan |
| AT-22 | Worker restart/catch-up | Job terlambat diproses terkontrol |
| AT-23 | API error | Error code konsisten, tanpa stack trace |

## 3. Domain Unit Tests

- Interval overlap dan touching boundaries.
- `fixed/flexible/completed/in_progress`.
- Buffer, active hours, deadline.
- Recurrence ISO weekday.
- timezone Asia/Jakarta.
- no valid slot.
- proposal version mismatch.
- state transitions.

## 4. Data Integrity Tests

- Foreign keys dan unique constraints.
- Ownership isolation.
- Migration dari database kosong.
- Seed idempotent.
- Atomic AI confirmation.
- Atomic proposal approval.
- Reminder dedupe key.

## 5. UI/Accessibility Tests

- Keyboard navigation.
- Visible focus.
- 44 px touch target mobile.
- 390 px dan 360 px tanpa horizontal overflow.
- Loading/empty/error states.
- Status tidak hanya melalui warna.

## 6. Phase 8 Execution Record

| Area | Status | Bukti |
|---|---|---|
| Unit/domain test | Lulus | Backend Vitest: scheduling, tasks, AI validation |
| Integration API/database | Lulus | 70 backend tests pada PostgreSQL |
| Auth security | Lulus | Register, login, logout, origin guard, session DB-backed |
| Ownership isolation | Lulus | Integration test resource privat dan auth |
| Worker/retry/dedupe | Lulus | Reminder worker test lock, stale lock, retry, dedupe |
| Error response | Lulus | Error internal disanitasi tanpa stack trace |
| Backup/restore | Lulus | `pg_dump` custom-format dan `pg_restore` ke database test |
| AI provider failure | Lulus | Test timeout provider mengembalikan `AI_PROVIDER_UNAVAILABLE` |
| Push failure/retry | Lulus | Transient failure retry dan expired subscription cleanup |

Responsive 1440/1024/834/390/360 px dan keyboard navigation tetap memerlukan pemeriksaan browser/E2E pada environment UI yang aktif.

