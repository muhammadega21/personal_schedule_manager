# UI/UX Stitch Governance

## 1. Tujuan

Dokumen ini menetapkan aturan agar seluruh implementasi UI/UX frontend tetap sinkron dengan project Stitch:

- Project: `Personal Schedule Manager`
- Stitch project ID: `17180987175265326599`
- Design system: `Quiet Momentum`

## 2. Sumber Kebenaran

Urutan acuan:

1. PRD, Database Design, dan System Design untuk aturan bisnis.
2. `DESIGN.md` untuk visual token dan component behavior.
3. `UI_UX_DESIGN.md` untuk struktur, flow, dan state.
4. Stitch project untuk visual reference.
5. Figma/FigCraft hanya sebagai artefak tambahan, bukan pengganti Stitch.

Jika visual Stitch bertentangan dengan aturan bisnis PRD/System Design, aturan bisnis menang dan perubahan harus dicatat.

## 3. Design Tokens Wajib

Frontend harus menggunakan token berikut:

| Token | Nilai |
|---|---|
| Mist Canvas | `#F4F6F5` |
| Paper Surface | `#FFFFFF` |
| Soft Slate Surface | `#EDF1EF` |
| Charcoal Ink | `#202825` |
| Muted Sage Text | `#68746F` |
| Quiet Border | `#DDE4E0` |
| Juniper Teal | `#3E776B` |
| Juniper Deep | `#315F56` |
| Juniper Wash | `#E8F1EE` |

Typography:

- Geist untuk UI text.
- JetBrains Mono untuk time, date, duration, dan angka.
- Waktu format 24 jam.
- Tanggal Indonesia: `DD/MM/YYYY` atau `Rabu, 30 Desember 2026`.

## 4. Layout

- Desktop: sidebar 240 px, app shell, 12-column grid.
- Dashboard: 8/4 split untuk timeline/context rail.
- Mobile: satu kolom, reference 390×844 px, verifikasi 360 px.
- Mobile bottom navigation: Today, Calendar, Activities, More.
- Tidak boleh ada horizontal page overflow.
- Touch target minimum 44×44 px.

## 5. Components

Setiap UI wajib memakai komponen yang konsisten:

- Button: default, hover, active, disabled, loading.
- Input: default, focus, filled, error, disabled.
- Card: white surface, 1px quiet border, 14–16 px radius.
- Schedule event: status dan Fixed/Flexible ditampilkan via teks dan ikon, bukan warna saja.
- Empty/loading/error: state terpisah.
- AI: idle, processing, clarification, draft, conflict, saving, success, error.
- Rescheduler: pending, editing, approved, rejected, stale.

## 6. Workflow Perubahan UI

Untuk setiap perubahan UI:

1. Periksa screen terkait di Stitch project.
2. Periksa state dan flow pada `UI_UX_DESIGN.md`.
3. Periksa data/aturan pada PRD/System/Database Design.
4. Terapkan token dari `DESIGN.md`.
5. Implementasi frontend dengan component reusable.
6. Jalankan responsive check 1440, 1024, 834, 390, dan 360 px.
7. Jalankan lint, typecheck, test, dan build.
8. Dokumentasikan penyimpangan yang disetujui.

## 7. Larangan

- Tidak membuat visual identity baru per halaman.
- Tidak memakai gradient/neon/glow/glassmorphism.
- Tidak memakai emoji sebagai ikon.
- Tidak memakai teks tombol di luar tombol.
- Tidak memakai blank placeholder blocks.
- Tidak mengubah jadwal aktif secara diam-diam.
- Tidak menyamarkan unscheduled activity sebagai event kalender.

## 8. Definition of Done UI

UI dianggap selesai bila:

- Sesuai Stitch screen dan design system.
- Semua state relevant tersedia.
- Mobile tidak overflow pada 390/360 px.
- Touch target ≥44 px.
- Keyboard focus terlihat.
- Loading/empty/error state tersedia.
- Build/lint/typecheck/test lulus.
