# Manajemen User Admin

## Status implementasi

Fitur admin saat ini dibatasi pada manajemen user. Fitur berikut ditunda untuk pengembangan kemudian:

- Dashboard admin
- Manajemen kategori
- Pengaturan sistem
- Audit log
- Manajemen aktivitas atau jadwal milik user
- Laporan penggunaan
- Backup/restore dan ekspor data
- Permission berbasis aksi
- Role selain `admin` dan `user`

## Role

- `admin`: dapat mengelola akun user melalui halaman admin.
- `user`: pengguna biasa tanpa akses halaman atau endpoint manajemen user.

## Fitur MVP

- Melihat daftar user beserta nama, email, role, status, dan tanggal dibuat.
- Mencari user berdasarkan nama atau email.
- Membuat user baru dengan nama, email, password, role, dan status.
- Mengubah nama, email, role, dan status user.
- Mereset password user.
- Menghapus user.
- Menonaktifkan akun user agar tidak dapat login.
- Mencegah admin mengubah status atau menghapus akun admin terakhir.
- Mencegah admin menghapus atau menonaktifkan akun yang sedang digunakan.

## Aturan akses

- Semua endpoint manajemen user wajib menggunakan autentikasi session.
- Hanya user dengan role `admin` yang boleh mengakses endpoint manajemen user.
- Semua pengecekan otorisasi dilakukan di backend; frontend hanya menyembunyikan/menampilkan navigasi.
- User yang dinonaktifkan tidak dapat login dan sesi aktifnya tidak boleh dianggap valid pada permintaan berikutnya.
- Password disimpan sebagai hash dan tidak pernah dikembalikan oleh API.

## API yang direncanakan

- `GET /api/admin/users`
- `POST /api/admin/users`
- `PATCH /api/admin/users/:id`
- `POST /api/admin/users/:id/reset-password`
- `DELETE /api/admin/users/:id`

## Penerapan bertahap

Implementasi harus dimulai dengan migration database untuk role dan status user, middleware otorisasi admin, endpoint manajemen user, lalu halaman admin pada frontend.
