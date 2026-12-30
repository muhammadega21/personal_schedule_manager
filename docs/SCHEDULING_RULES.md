# Scheduling Rules

## Personal Schedule Manager

Dokumen ini menjadi spesifikasi aturan Scheduling Engine yang dapat diuji.

## 1. Konsep Waktu

- `fixed` adalah hard constraint dan tidak boleh dipindahkan oleh engine.
- `flexible` dapat ditempatkan atau direkomendasikan untuk dipindahkan.
- `completed` dan `in_progress` tidak boleh dipindahkan otomatis.
- `overdue` adalah kondisi turunan, bukan enum occurrence.
- Semua interval menggunakan waktu absolut untuk perbandingan setelah dikonversi dari timezone pengguna.
- Interval ujian menggunakan `[start, end)`; event yang berakhir tepat saat event lain mulai tidak overlap.

## 2. Hard Constraints

Slot kandidat ditolak jika:

1. Durasi tidak cukup.
2. Bertabrakan dengan occurrence aktif `fixed`, `completed`, atau `in_progress`.
3. Bertabrakan dengan occurrence `scheduled` lain yang membutuhkan slot eksklusif.
4. Melebihi active hours kecuali aktivitas secara eksplisit merupakan pengecualian fixed yang telah diputuskan pengguna.
5. Melebihi deadline.
6. Tidak menghormati buffer time.
7. Memiliki tanggal/waktu invalid atau lintas zona yang tidak dapat ditafsirkan.
8. Tidak memiliki timezone IANA yang valid.

## 3. Soft Constraints dan Scoring Awal

Skor awal, dari yang paling diprioritaskan:

1. Lebih sedikit perubahan dari waktu yang diminta.
2. Lebih sedikit konflik dengan slot prioritas tinggi.
3. Lebih dekat dengan active window yang diinginkan.
4. Lebih sedikit buffer yang terpotong.
5. Lebih sedikit disruption terhadap aktivitas flexible lain.

Scoring tidak boleh mengabaikan hard constraints.

## 4. Active Window

- Default timezone: `Asia/Jakarta`.
- Default active start/end: 07.00–22.00.
- Default active days: Senin–Jumat pada contoh database, tetapi onboarding wajib menampilkan dan mengizinkan perubahan.
- Active window mengikuti timezone akun/template.
- Fixed occurrence dapat berada di luar active window berdasarkan pilihan pengguna.

## 5. Buffer

- Default buffer: 15 menit.
- Buffer diterapkan antaraktivitas flexible yang dicari engine.
- Fixed, completed, dan in-progress dianggap occupied.
- Jika buffer tidak dapat dipenuhi, engine mencari slot lain atau mengembalikan `no_valid_slot`.

## 6. Search Window

Phase 0 mengunci rekomendasi awal:

- Search window default: hari yang sama, lalu hingga 7 hari ke depan.
- Deadline membatasi search window.
- Hasil harus mengembalikan alasan dan kandidat yang dapat dipahami.
- Jika tidak ada kandidat valid, kembalikan `no_valid_slot`.

## 7. Rescheduler

- Proposal tidak mengubah occurrence aktif.
- Fixed, Completed, dan In Progress tidak boleh menjadi item pindah.
- Flexible dapat direkomendasikan.
- Proposal menyimpan old/new times, expected version, alasan, dan expiry.
- Approval wajib memvalidasi ulang konflik dan version.
- Jika stale/conflict, proposal ditandai stale; tidak ada perubahan parsial.

## 8. Acceptance Test Cases

| ID | Kasus | Hasil |
|---|---|---|
| SCHED-01 | A berakhir 09.00, B mulai 09.00 | Tidak overlap |
| SCHED-02 | A berakhir 09.30, B mulai 09.00 | Overlap |
| SCHED-03 | Fixed 08.00–12.00 | Tidak dapat dipindahkan |
| SCHED-04 | Flexible 13.00–14.00 dan slot occupied | Cari slot lain |
| SCHED-05 | Durasi 2 jam, active window tersisa 1 jam | `no_valid_slot` |
| SCHED-06 | Buffer 15 menit tidak tersedia | Slot ditolak atau buffer disesuaikan secara eksplisit |
| SCHED-07 | Completed/In Progress | Tidak dipindahkan |
| SCHED-08 | Asia/Jakarta lintas tengah malam | Konversi timezone konsisten |
| SCHED-09 | Deadline lebih awal dari kandidat | Kandidat ditolak |
| SCHED-10 | Approval memakai occurrence version lama | Proposal stale |

