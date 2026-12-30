# Personal Schedule Manager

## Prasyarat

- Node.js 20+
- npm
- PostgreSQL lokal

## Menjalankan local

1. Salin `.env.example` ke `.env`.
2. Jalankan `npm install`.
3. Pastikan PostgreSQL lokal berjalan dan buat database `personal_schedule_manager`.
4. Sesuaikan `DATABASE_URL` pada `.env` dan `backend/.env`.
5. Jalankan `npm run dev`.

Frontend tersedia pada `http://localhost:5173`; backend pada `http://localhost:3001`.

## PostgreSQL lokal

Contoh `.env`:

```dotenv
DATABASE_URL=postgresql://psm:psm@localhost:5432/personal_schedule_manager
```

Sesuaikan username, password, host, port, dan nama database dengan instalasi PostgreSQL lokal Anda.

## Scripts

- `npm run dev`
- `npm run build`
- `npm run lint`
- `npm run typecheck`
- `npm run test`

