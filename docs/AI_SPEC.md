# AI Specification

## Personal Schedule Manager

| Informasi | Keterangan |
|---|---|
| Dokumen | `AI_SPEC.md` |
| Versi | 1.0 |
| Tanggal | 31 Desember 2026 |
| Status | Spesifikasi Phase 5, sebelum implementasi kode |
| Keputusan | DEC-04A OpenRouter, DEC-04B maksimal 3 klarifikasi, DEC-04C draft 24 jam, DEC-12 batch atomik |

Dokumen ini mengunci perilaku AI Activity Input. Jika bertentangan dengan PRD, Database Design, System Design, API Spec, atau Scheduling Rules pada aturan bisnis, dokumen sumber itu yang menang dan perbedaan harus dicatat. Development Plan hanya menentukan urutan kerja.

## 1. Tujuan dan Bukan Tujuan

AI mengubah kalimat bahasa Indonesia menjadi draft aktivitas terstruktur yang bisa diperiksa, diedit, dan baru disimpan setelah konfirmasi pengguna.

AI boleh:

- Mengenali satu atau beberapa aktivitas dalam satu kalimat.
- Mengekstrak field yang benar-benar disebut pengguna.
- Menghitung tanggal relatif dari tanggal acuan server dan timezone akun.
- Menandai field yang hilang atau ambigu.
- Menghasilkan JSON sesuai schema.

AI tidak boleh:

- Menjadi Scheduling Engine.
- Mengarang tanggal, jam mulai, jam selesai, atau durasi yang tidak disebut dan tidak diminta untuk dijadwalkan.
- Menulis langsung ke task, template, occurrence, atau reminder.
- Memindahkan jadwal yang sudah ada.
- Menyetujui reschedule atas nama pengguna.
- Menganggap aktivitas selesai.
- Menyimpan sebagian batch bila satu item gagal.

## 2. Provider

| Item | Nilai |
|---|---|
| Provider | OpenRouter |
| Adapter | Interface di backend (`OpenRouterAIProvider`). Domain `ai-activity` tidak memanggil HTTP/SDK provider secara langsung |
| Model | Env `OPENROUTER_MODEL`. Tidak di-hardcode di service |
| Kredensial | Env `OPENROUTER_API_KEY` hanya di proses backend. Tidak masuk frontend, log, atau repositori |
| Output | JSON terstruktur yang divalidasi Zod sebelum disentuh database |
| Timeout | 20 detik per panggilan provider |
| Retry | Satu kali untuk timeout, HTTP 429, dan HTTP 5xx. Tidak retry untuk output yang gagal schema lebih dari satu percobaan perbaikan |
| Rate limit | Batasi endpoint parse dan clarify per user. Angka awal: 20 permintaan per jam per akun |

Kegagalan provider mengembalikan `AI_PROVIDER_UNAVAILABLE`. Teks pengguna tetap di layar. Tidak ada task atau occurrence yang dibuat.

Model dapat diganti dengan mengubah env dan adapter. Schema domain dan endpoint tidak ikut berubah.

## 3. Konteks yang Dikirim ke Model

Backend menyusun konteks. Client tidak otoritatif.

- `reference_datetime`: waktu server saat request diterima.
- `timezone`: timezone IANA pada preferensi akun. Default produk `Asia/Jakarta`.
- `locale`: `id-ID`.
- `active_days`, `active_start`, `active_end`: hanya sebagai konteks, bukan izin bagi model untuk memilih slot.
- Daftar nama kategori milik user, supaya model memakai nama yang ada bila pengguna menyebut kategori.
- Tanggal terpilih di kalender hanya menjadi konteks bila Quick Add dibuka dari tanggal itu, dan tetap tidak mengisi tanggal bila kalimat tidak menyebut tanggal.

Jangan kirim password, session, secret, occurrence user lain, atau riwayat yang tidak diperlukan untuk interpretasi kalimat ini.

## 4. Schema Output Model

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
      "category_name": null,
      "flexibility": "flexible",
      "recurrence": null,
      "deadline": null,
      "notes": null,
      "missing_fields": [],
      "schedule_requested": false
    }
  ],
  "clarification_required": false,
  "clarification_questions": []
}
```

Aturan pengisian:

- Field yang tidak diketahui bernilai `null`, bukan string kosong dan bukan tebakan.
- `start_time` tetap `null` bila pengguna tidak menyebut jam dan tidak meminta sistem mengatur waktunya.
- `schedule_requested` true hanya bila pengguna meminta sistem mencari atau mengatur waktunya.
- `date` null bila pengguna tidak menyebut tanggal dan tidak sedang memakai konteks tanggal yang eksplisit.
- `priority` default `normal` hanya sebagai default yang ditampilkan, bukan sebagai fakta yang disebut pengguna.
- `flexibility` default `flexible`, kecuali kalimat menunjukkan janji atau waktu yang harus tetap (`fixed`).
- `category_name` null bila tidak disebut. Jangan memetakan ke kategori hanya karena kemiripan topik, kecuali namanya disebut.
- `recurrence` diisi hanya bila pola ulang disebut jelas.

`recurrence` MVP:

```json
{
  "frequency": "weekly",
  "iso_weekdays": [1, 2, 3, 4, 5],
  "starts_on": "2026-12-31",
  "ends_on": null
}
```

ISO weekday: 1 Senin sampai 7 Minggu.

Enum:

- `priority`: `optional`, `normal`, `important`, `critical` sesuai schema database yang sudah ada (`TaskPriority`).
- `flexibility`: `fixed`, `flexible`.
- `intent` MVP: `create_activities`. Intent lain ditolak sebagai output tidak valid.

Pertanyaan klarifikasi:

```json
{
  "field": "duration_minutes",
  "question": "Berapa lama kamu ingin belajar programming?",
  "options": ["30 menit", "1 jam", "2 jam"]
}
```

Satu respons klarifikasi menampilkan satu pertanyaan utama. Opsi cepat boleh ada. Pertanyaan tambahan tidak ditampilkan bersamaan.

## 5. Validasi Backend

Zod menolak output sebelum disimpan sebagai draft valid. Output invalid tidak menjadi task.

Validasi minimum dari PRD:

- Judul tidak kosong dan tidak lebih dari 180 karakter.
- Tanggal valid di timezone akun.
- `start_time` lebih awal dari `end_time` bila keduanya ada.
- Durasi, bila ada, bilangan bulat lebih besar dari 0 dan tidak lebih dari 24 jam.
- Bila start dan end ada tanpa durasi, durasi dihitung.
- Enum priority dan flexibility hanya nilai yang diizinkan.
- Recurrence mingguan punya minimal satu ISO weekday, dan `ends_on` tidak lebih awal dari `starts_on`.
- Kategori yang dikembalikan harus milik user. Nama yang tidak cocok menjadi null plus pesan, bukan kategori baru diam-diam.
- Aktivitas yang waktunya sudah lewat tidak dijadwalkan diam-diam. Minta konfirmasi atau simpan sebagai catatan.

Default yang aman dan tidak ditanyakan:

- Priority `normal`.
- Flexibility `flexible` bila tidak ada sinyal fixed.
- Kategori kosong.
- Notes kosong.

Klarifikasi wajib bila:

- Judul tidak bisa diidentifikasi.
- Tanggal relatif tidak bisa dihitung dari konteks.
- Pengguna meminta waktu tertentu tetapi jamnya ambigu.
- Durasi dan rentang waktu sama-sama tidak cukup untuk occurrence yang diminta.
- Ada lebih dari satu tafsir yang mengubah jadwal.

## 6. Status Interaction

`processing`, `needs_clarification`, `draft`, `confirmed`, `cancelled`, `failed`, `expired`.

- Parse yang butuh data menandai `needs_clarification`.
- Parse yang lolos validasi menandai `draft`.
- Provider gagal atau schema gagal setelah satu perbaikan menandai `failed` bila belum ada draft tersimpan. Teks input tetap dikembalikan ke client.
- Cancel menandai `cancelled` dan tidak membuat task, occurrence, template, atau reminder.
- Lewat `expires_at` menandai `expired`. Draft expired tidak bisa dikonfirmasi.
- `confirmed` hanya di-set setelah transaksi penyimpanan commit.

Batas klarifikasi: 3 putaran per interaction (DEC-04B). Putaran berikutnya menolak panggilan model dan mengarahkan pengguna ke edit manual.

Expiry: 24 jam sejak interaction dibuat (DEC-04C).

## 7. Endpoint

Prefix `/api`. Bentuk sukses dan error mengikuti API Spec. Semua query milik user yang login. Resource user lain diperlakukan sebagai tidak ada.

| Method | Endpoint | Perilaku |
|---|---|---|
| POST | `/ai/parse-activity` | Buat interaction dari teks. Simpan raw input, reference date, timezone akun, lalu panggil adapter |
| GET | `/ai/interactions/:id` | Baca interaction dan draft items milik user |
| POST | `/ai/interactions/:id/clarify` | Jawaban klarifikasi. Gabungkan dengan raw input secara terkontrol, panggil adapter lagi, ganti draft items |
| PATCH | `/ai/interactions/:id/items/:itemId` | Edit satu draft. Tidak memanggil model |
| DELETE | `/ai/interactions/:id/items/:itemId` | Hapus satu item dari batch |
| POST | `/ai/interactions/:id/confirm` | Baca ulang draft dari database, validasi ulang, commit atomik |
| POST | `/ai/interactions/:id/cancel` | Batalkan tanpa menyimpan jadwal |

`POST /api/ai/confirm-activities` pada sequence diagram System Design tidak dipakai. Kontrak yang berlaku adalah baris confirm di atas.

Confirm idempotent. Interaction yang sudah `confirmed` mengembalikan resource yang sudah dibuat, bukan membuat task kedua.

Body confirm tidak berisi jadwal baru yang dipercaya. Perubahan waktu dilakukan lewat PATCH draft sebelum confirm.

Error utama: `AI_PROVIDER_UNAVAILABLE`, `AI_OUTPUT_INVALID`, `AI_CLARIFICATION_REQUIRED`, `SCHEDULE_CONFLICT`, `DRAFT_EXPIRED`, `DRAFT_NOT_CONFIRMED`, `VALIDATION_ERROR`, `UNAUTHENTICATED`, `NOT_FOUND`.

## 8. Konflik

Bila draft punya waktu, backend memakai Scheduling Engine untuk deteksi overlap. Interval `[start, end)`. Event yang bersentuhan di batas tidak overlap.

Konflik tidak memindahkan occurrence lama. Preview menyebut nama aktivitas, tanggal, dan jam yang bentrok.

Pilihan pengguna:

1. Ubah waktu pada draft, lalu confirm.
2. Simpan tanpa jadwal: task tersimpan, occurrence terjadwal tidak dibuat.
3. Minta rekomendasi penyesuaian. Itu membuat proposal Smart Rescheduler dan termasuk Phase 6. Pada Phase 5 tombol boleh ada, tetapi tidak menerapkan perubahan jadwal.

Fixed, completed, dan in progress tidak digeser.

## 9. Transaksi Konfirmasi

Satu transaksi untuk seluruh batch:

1. Kunci interaction milik user dan pastikan status `draft` serta belum expired.
2. Baca draft items dari database.
3. Validasi ulang setiap item.
4. Periksa konflik terkini.
5. Buat task, template bila recurring, occurrence bila ada slot waktu, dan reminder bila occurrence punya jam mulai.
6. Isi `created_task_id` dan `created_occurrence_id` pada item.
7. Set interaction `confirmed` dan `confirmed_at`.

Gagal satu item menggagalkan seluruh batch (DEC-12). Draft tetap ada. Kalender tidak berubah.

Recurring memakai horizon yang sudah ada, awalnya 30 hari, lewat generator dan `origin_key` yang sama dengan Phase 3. Confirm yang diulang tidak menggandakan occurrence.

## 10. Data

Sumber kolom adalah Database Design `ai_interactions` dan `ai_draft_items`.

Schema Prisma saat ini masih stub: interaction belum menyimpan `request_date`, `timezone`, `provider`, `model`, `clarification_questions`, `error_code`, dan `confirmed_at`. Draft item masih satu kolom `payload`. Implementasi Phase 5 wajib migrasi ke kolom Database Design sebelum endpoint dipakai. Jangan menjadikan `payload` JSON sebagai kontrak permanen.

Retensi produksi (DEC-05A) masih terbuka. Selama pengembangan, raw input hanya disimpan bersama interaction yang belum dihapus. Jangan menyimpan prompt sistem, API key, atau payload provider mentah yang berisi secret.

## 11. Frontend

Mengikuti UX-09 sampai UX-12.

- Composer dari Dashboard dan halaman AI Assistant. Calendar Quick Add boleh mengirim tanggal terpilih sebagai konteks.
- Teks tombol: “Interpretasikan”, “Input manual”, “Kirim jawaban”, “Konfirmasi dan simpan”.
- Processing menampilkan teks asli dan skeleton. Tombol dinonaktifkan sampai response kembali.
- Clarification: satu pertanyaan, opsi cepat bila ada, plus “Edit kalimat awal” dan “Batal”.
- Draft berlabel “Draft AI — belum disimpan”. Waktu kosong ditulis “Belum dijadwalkan”. Item tanpa slot tidak digambar sebagai event kalender.
- Kategori, priority, flexibility, dan status occurrence ditampilkan terpisah, dengan teks atau ikon, bukan warna saja.
- Conflict review memakai tiga aksi pada bagian 8.
- Gagal provider atau gagal simpan mempertahankan teks dan draft. “Coba lagi” tidak membuat interaction baru bila draft yang sama masih berlaku.
- Sukses menampilkan jumlah yang dibuat dan aksi “Lihat jadwal” serta “Tambah aktivitas lagi”. Kalender diperbarui hanya setelah response sukses.

Disclosure singkat: teks diproses layanan AI untuk mengambil detail aktivitas.

## 12. Pengujian Minimum

Dataset bahasa Indonesia mencakup tanggal relatif, tanggal absolut, jam, durasi, rentang “dari jam 8 sampai 12”, recurrence Senin–Jumat, dua aktivitas dalam satu kalimat, typo, dan input ambigu.

| ID | Kasus | Hasil |
|---|---|---|
| AT-07 | Cancel draft | Tidak ada task, occurrence, template, atau reminder aktif |
| AT-08 | Output tidak lolos Zod | Tidak tersimpan sebagai jadwal |
| AT-09 | Tidak ada jam dan tidak diminta dijadwalkan | `start_time` null, label belum dijadwalkan atau klarifikasi durasi |
| AT-10 | Satu item batch gagal | Rollback penuh, draft tetap |
| AT-11 | Konflik | Nama, tanggal, dan jam benturan tampil; jadwal lama tidak pindah |

Tambahan Phase 5:

- “Besok” dihitung dari reference date server dan timezone akun, bukan dari timezone sembarang di body.
- Draft user lain mengembalikan not found.
- Confirm kedua tidak menggandakan task atau occurrence.
- Timeout provider mengembalikan error dan mempertahankan input.
- Putaran klarifikasi keempat tidak memanggil provider.
- Draft lewat 24 jam tidak bisa dikonfirmasi.
- Field opsional ber-default tidak memunculkan pertanyaan.

Provider dipanggil lewat adapter. Test domain memakai fake adapter, bukan jaringan OpenRouter.
