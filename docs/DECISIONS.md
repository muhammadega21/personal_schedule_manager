# Phase 0 Decisions

## Personal Schedule Manager

Dokumen ini mencatat keputusan yang dikunci sebelum implementasi dan keputusan terbuka yang menjadi prasyarat fase berikut.

## 1. Decisions Locked

| ID | Keputusan | Nilai final |
|---|---|---|
| DEC-01 | Bahasa | TypeScript frontend dan backend |
| DEC-02 | Package manager/workspace | npm; frontend dan backend folder terpisah |
| DEC-03 | Autentikasi | Session cookie HTTP-only, Secure pada production/HTTPS, SameSite Strict, origin guard untuk CSRF, session rotation setelah login/register, dan DB-backed session |
| DEC-03A | Mode penggunaan saat ini | Fitur auth (register, login, logout, session guard, Remember Me) aktif dengan isolasi per akun. Mode single-user lokal tidak lagi menjadi jalur request utama. |
| DEC-04 | Password hashing | Argon2id atau bcrypt dengan parameter aman |
| DEC-05 | API | REST `/api`, response `{data, meta}`, error `{success:false,error:{code,message,details}}` |
| DEC-06 | Database | PostgreSQL + Prisma |
| DEC-07 | Frontend | React.js + Vite + Tailwind CSS + TanStack Query |
| DEC-08 | Background processing | DB-backed worker dengan node-cron untuk trigger awal |
| DEC-09 | Reminder MVP | Maksimal 3 push: -15 menit, saat mulai, +5 menit; +15 menit berupa in-app confirmation |
| DEC-10 | Recurrence horizon awal | 30 hari ke depan sebagai konfigurasi |
| DEC-11 | Search window awal | Hari yang sama lalu hingga 7 hari ke depan |
| DEC-12 | AI confirmation | Batch atomik; kegagalan satu item menggagalkan seluruh batch |
| DEC-13 | Launch audience | Penggunaan pribadi; data terisolasi per akun |
| DEC-14 | Scheduling | Rule-based deterministic engine; AI bukan scheduling engine |
| DEC-15 | Rescheduling | Proposal → review → approve/reject; tidak ada silent changes |
| DEC-16 | Initial active days | Senin–Jumat sebagai default database/onboarding yang dapat diubah |
| DEC-04A | Provider LLM | OpenRouter lewat adapter backend (`OpenRouterAIProvider`). Model diambil dari env `OPENROUTER_MODEL`, bukan di-hardcode. API key hanya di `OPENROUTER_API_KEY` pada server (menggantikan Google Gemini). ID ini mengunci DEC-04 pada Development Plan; DEC-04 di tabel ini tetap password hashing |
| DEC-04B | Batas klarifikasi AI | Maksimal 3 putaran. Setelah itu pengguna mengedit form manual. Detail di `AI_SPEC.md` |
| DEC-04C | Kedaluwarsa draft AI | 24 jam sejak interaction dibuat, dapat diubah lewat konfigurasi. Detail di `AI_SPEC.md` |

## 2. Open Decisions

| ID | Keputusan | Prasyarat |
|---|---|---|
| DEC-05A | Retensi raw AI input/draft setelah draft selesai | Sebelum AI rilis ke produksi. Selama Phase 5, raw input hanya hidup bersama draft aktif |
| DEC-11A | Hosting/domain | Sebelum deployment |
| DEC-12A | Scope PostgreSQL lokal | Sebelum Phase 1 |
| DEC-13A | P1 productivity report scope | Setelah MVP stabil |
| DEC-14A | Implementasi ulang auth & isolasi multi-user | Wajib sebelum penggunaan publik/multi-user (lihat `DEC-03A`) |

## 3. Desain dan UX Readiness

Desktop dan mobile Stitch/FIGCRAFT harus mempertahankan:

- Dashboard timeline sebagai fokus.
- Day View dan Week View.
- Week View mobile berupa date strip + daily agenda.
- AI composer, clarification, draft, conflict, success/error.
- Rescheduler proposal dengan before/after, reason, fixed/completed unchanged.
- Reminder before/start/+5 dan in-app confirmation +15.
- Onboarding 3 tahap.
- Empty/loading/error states.

## 4. P0/P1 Audit

P0:

- Auth, preferences, categories, tasks.
- Templates, occurrence generation.
- Daily/weekly schedule.
- AI draft/clarification/confirm.
- Conflict detection.
- Rescheduler proposal/approve/reject.
- Activity tracking.
- Reminder in-app/Web Push.
- Dashboard basic.

P1:

- Productivity report lanjutan.
- PWA installability.
- Google/Outlook sync.
- Native desktop/mobile.
- AI habit prediction.
- Integrasi komunikasi eksternal.

