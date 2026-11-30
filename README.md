# KosMan — Sistem Manajemen Kos & Kontrakan

**MVP v1.0** · selesai sesuai [PRD.md](./PRD.md) · siap di-deploy gratis ke **Vercel Hobby + Neon** tanpa kartu kredit.

KosMan menyatukan **UI, API, dan database** dalam satu repo Next.js. Pengelola kos mengelola properti, kamar, penyewa, kontrak, tagihan, pembayaran, keluhan, dan laporan; penyewa mendapat portal sendiri untuk melihat tagihan, mengirim bukti bayar, dan melaporkan keluhan. Tidak perlu Go, Docker, atau backend terpisah.

## Daftar isi

- [Ringkasan](#ringkasan)
- [Tech stack](#tech-stack)
- [Arsitektur dan struktur proyek](#arsitektur-dan-struktur-proyek)
- [Alur kerja aplikasi](#alur-kerja-aplikasi)
- [Prasyarat](#prasyarat)
- [Instalasi lokal](#instalasi-lokal)
- [Screenshot antarmuka](#screenshot-antarmuka)
- [Cara menggunakan aplikasi](#cara-menggunakan-aplikasi)
- [API](#api)
- [Deploy gratis ke Vercel dan Neon](#deploy-gratis-ke-vercel-dan-neon)
- [Keamanan](#keamanan)
- [Pengujian dan pemecahan masalah](#pengujian-dan-pemecahan-masalah)
- [Catatan dan referensi](#catatan-dan-referensi)

## Ringkasan

| Modul | Fitur utama |
| :--- | :--- |
| Auth & RBAC | Register owner, login, refresh token rotation, lupa password, ganti password, lock 5x gagal, manajemen pengguna |
| Properti | CRUD, soft delete + restore, foto, fasilitas, status, arsip |
| Kamar | CRUD, nomor unik per properti, harga bulanan/tahunan/deposit, status, fasilitas |
| Penyewa | CRUD, NIK terenkripsi AES-256-GCM, foto KTP wajib sebelum kontrak, kontak darurat, akun portal, riwayat sewa |
| Kontrak | Nomor otomatis, perpanjangan, pembatalan, snapshot harga, PDF |
| Tagihan | Invoice otomatis & manual, item tambahan, diskon, denda, void, PDF, cron overdue |
| Pembayaran | Bukti transfer, verifikasi/tolak, partial payment, cash manual |
| Tiket | Keluhan penyewa, kategori, prioritas, status, resolusi, notifikasi |
| Dashboard & laporan | 4 KPI, tren pendapatan 6 bulan, okupansi, 5 laporan, export XLSX/PDF |
| Notifikasi | In-app + badge jumlah belum dibaca, email via Resend |
| Pengaturan | Rekening bank, aturan denda, reminder H-3/H-7, template kontrak, footer invoice, branding |

## Tech stack

Versi berikut diambil dari `package.json` dan kode yang dipakai aplikasi.

| Lapisan | Teknologi | Versi | Kegunaan di KosMan |
| :--- | :--- | :--- | :--- |
| Framework | [Next.js](https://nextjs.org/) App Router | 14.2 | Shell UI + Route Handler API dalam satu origin; `runtime = 'nodejs'` |
| UI | [React](https://react.dev/) | 18.3 | Komponen halaman (`src/features/**`) |
| Bahasa | [TypeScript](https://www.typescriptlang.org/) | 5.6 | Typecheck UI, service, dan API (`npm run typecheck`) |
| Styling | [Tailwind CSS](https://tailwindcss.com/) + PostCSS + Autoprefixer | 3.4 | Utility CSS, tema brand, komponen `card-base`/`input-base` |
| Routing UI | [React Router DOM](https://reactrouter.com/) | 6.28 | Rute SPA, `BrowserRouter`, guard per role |
| State server | [TanStack Query](https://tanstack.com/query) | 5.59 | Fetching, cache, invalidasi, retry, refetch interval notifikasi |
| State client | [Zustand](https://zustand.docs.pmnd.rs/) + middleware `persist` | 5.0 | Sesi login (`kosman-auth`) di localStorage |
| HTTP client | [Axios](https://axios-http.com/) | 1.7 | Request ke `/api/v1`, interceptor Bearer token + refresh otomatis |
| Chart | [Recharts](https://recharts.org/) | 2.13 | Tersedia untuk visualisasi data; dashboard saat ini memakai bar chart CSS |
| Ikon | [Lucide React](https://lucide.dev/) | 0.454 | Ikon sidebar, tombol, dan status |
| Utilitas UI | `clsx`, `tailwind-merge`, [Lenis](https://lenis.dimakvasin.com/) | 2.1 / 2.5 / 1.3 | `cn()` untuk kelas kondisional, smooth scroll |
| API runtime | Next.js Route Handlers | 14.2 | Dispatcher 73 rute di `app/api/v1/[...path]/route.ts` + 2 cron job |
| Database | [PostgreSQL](https://www.postgresql.org/) + [`pg`](https://node-postgres.com/) | 15+ / 8.13 | Schema idempoten, query parametrized, migrasi via advisory lock |
| Autentikasi | [`jose`](https://github.com/panva/jose) + [`bcryptjs`](https://github.com/dcodeIO/bcrypt.js) | 5.9 / 2.4 | JWT access + refresh, hash password bcrypt cost 12 |
| Kripto | Node.js `crypto` | bawaan | Enkripsi NIK AES-256-GCM at-rest |
| Dokumen | [PDFKit](https://pdfkit.org/) + [ExcelJS](https://github.com/exceljs/exceljs) | 0.15 / 4.4 | PDF kontrak/invoice, export XLSX laporan |
| Email | [Resend](https://resend.com/) HTTPS API | free tier | Reset password, reminder, notifikasi tagihan/tiket (opsional) |
| Upload | [Cloudinary](https://cloudinary.com/) unsigned preset | free tier | Foto KTP/bukti; fallback data URL di database |
| Hosting | Vercel Hobby + Neon Free | — | UI/API serverless + Postgres pooled |
| Penjadwalan | Vercel Schedules (`vercel.json`) | — | Cron harian & bulanan |
| Testing | `node:test` + `tsc --noEmit` | bawaan / 5.6 | Tes fee, kalkulasi total, secret produksi |

> Semua dependency di atas sudah ada di repo. Tidak ada Go, Docker, Redis, atau ORM yang diperlukan.

## Arsitektur dan struktur proyek

```text
.
├── app/
│   ├── [[...slug]]/              SPA shell untuk semua rute UI
│   ├── api/v1/[...path]/         dispatcher 73 endpoint API
│   ├── api/cron/[job]/           scheduled job (Vercel Schedules)
│   ├── app-entry.tsx             dynamic import SPA (ssr: false)
│   ├── spa.tsx                   QueryClient + BrowserRouter + App
│   └── globals.css               Tailwind + tema dasar
├── db/schema.sql                 skema Postgres idempoten (sumber tunggal)
├── lib/server/                   config, db, JWT, crypto, HTTP, PDF, notifikasi, schema embed
├── lib/services/                 logika bisnis (port dari implementasi Go lama)
├── src/                          UI React yang dipakai ulang dari versi Vite
│   ├── App.tsx                   daftar rute + role guard
│   ├── components/               layout AppShell, komponen UI, ImagePicker
│   ├── features/                 halaman per modul + portal penyewa
│   ├── lib/api.ts                axios client, upload, download, error handling
│   └── store/auth.ts             sesi tersimpan dengan Zustand
├── public/                       favicon dan contoh berkas upload
├── docs/screenshots/             screenshot antarmuka (dipakai di README ini)
├── tests/                        node:test
├── .env.example                  contoh environment
├── vercel.json                   jadwal cron harian & bulanan
├── DEPLOY.md                     panduan deploy langkah demi langkah
└── PRD.md                        dokumen produk
```

Karakteristik penting:

- **Satu origin**: UI memanggil API di `/api/v1/...`; tidak ada CORS lintas-domain saat development. `NEXT_PUBLIC_API_URL` hanya dipakai bila API dipisah.
- **Envelope konsisten**:

  ```json
  { "success": true, "message": "OK", "data": { ... }, "meta": { "page": 1, "limit": 20, "total": 0, "total_pages": 0 } }
  { "success": false, "message": "Pesan error", "error": "Pesan error", "code": "BAD_REQUEST" }
  ```

- **Auto-migrasi**: `ensureDatabase()` dijalankan saat request pertama. `db/schema.sql` juga di-embed di `lib/server/schema.ts` agar tetap bekerja pada filesystem serverless yang read-only. Seed idempoten dilewati jika tabel `users` sudah berisi data, dan tidak jalan di produksi tanpa `SEED_PASSWORD`.
- **RBAC dua lapis**: role dicek di dispatcher API dan di service; UI juga menyembunyikan menu yang tidak diizinkan.

## Alur kerja aplikasi

```text
Owner / Super Admin
  Pengaturan (rekening, denda, reminder)
        ↓
  Properti → Kamar → Penyewa (Foto KTP) → Kontrak
                                             ↓
                                        Tagihan → Pembayaran → Laporan
                                             ↓
                                   Notifikasi / Email

Penyewa (role tenant)
  /portal → Tagihan Saya → Bayar + kirim bukti → status diverifikasi owner
          → Keluhan Saya → dibalas/diresolusi owner
```

Akses per role (dari `src/App.tsx`; API memiliki aturan tersendiri yang tercantum di bagian [API](#api)):

| Role | Halaman yang tersedia |
| :--- | :--- |
| Owner / Super Admin | `/dashboard`, `/properties`, `/rooms`, `/tenants`, `/contracts`, `/invoices`, `/payments`, `/tickets`, `/reports`, `/users`, `/settings`, `/notifications` |
| Manager | `/dashboard` (halaman awal), `/rooms`, `/tenants`, `/contracts`, `/invoices`, `/payments`, `/tickets`, `/notifications` |
| Penyewa | `/portal`, `/portal/invoices`, `/portal/tickets`, `/portal/profile`, `/notifications` |

Rute publik: `/login`, `/register`, `/forgot-password`, `/reset-password`. Akun dengan `password_rotation_required` selalu diarahkan ke `/ganti-password`.

## Prasyarat

- **Node.js 20+** dan npm (Node 18 belum diuji; Vercel disarankan 20.x).
- **PostgreSQL 15+ lokal** untuk development **atau** akun [Neon](https://neon.tech/) gratis untuk produksi.
- Browser modern. UI responsif untuk desktop dan mobile.
- Tidak perlu kartu kredit, Go, atau Docker.

## Instalasi lokal

```bash
cp .env.example .env.local      # sesuaikan DATABASE_URL bila perlu
npm install
npm run dev                     # http://localhost:3000
```

`DATABASE_URL` lokal default:

```text
postgres://postgres:password@127.0.0.1:5432/kosman?sslmode=disable
```

Buat database kosong bila belum ada:

```bash
createdb -U postgres kosman
```

Skema + data contoh dibuat otomatis pada request pertama (migrasi dengan advisory lock, seed idempoten). Seed dilewati bila tabel `users` sudah berisi data. Di produksi seed **tidak jalan** kecuali `SEED_PASSWORD` diisi secara sadar.

Akun seed lokal (password semua `Admin123`, **khusus development**):

| Role | Email | Halaman awal |
| :--- | :--- | :--- |
| Owner | `owner@kosman.id` | `/dashboard` |
| Manager | `manager@kosman.id` | `/rooms` |
| Penyewa | `penyewa1@kosman.id`, `penyewa2@kosman.id`, `penyewa3@kosman.id` | `/portal` |

> **Ganti password seed** sebelum memakai data nyata. Di produksi, daftar owner pertama lewat `/register`.

Perintah yang tersedia:

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Jalankan Next.js development di port 3000 |
| `npm run build` | Build produksi (`.next`) |
| `npm start` | Jalankan hasil build di port 3000 |
| `npm run typecheck` | `tsc --noEmit` untuk UI, service, dan API |
| `npm test` | `node:test` pada `tests/*.test.mjs` |

> Script `package.json` memanggil binary lewat `node ./node_modules/...` secara eksplisit. Ini menghindari masalah shim `.cmd` npm di Windows saat path folder mengandung `&` (seperti `Sistem Manajemen Kos & Kontrakan`).

## Screenshot antarmuka

Screenshot diambil dari aplikasi lokal yang berjalan dengan data seed. Klik gambar untuk melihat ukuran penuh.

| Halaman | Tampilan |
| :--- | :--- |
| Masuk (`/login`) | <img src="./docs/screenshots/01-login.png" alt="Halaman masuk KosMan" width="420" /> |
| Dashboard owner (`/dashboard`) | <img src="./docs/screenshots/02-dashboard.png" alt="Dashboard KosMan" width="420" /> |
| Properti (`/properties`) | <img src="./docs/screenshots/03-properti.png" alt="Manajemen properti" width="420" /> |
| Kamar (`/rooms`) | <img src="./docs/screenshots/04-kamar.png" alt="Manajemen kamar" width="420" /> |
| Penyewa (`/tenants`) | <img src="./docs/screenshots/05-penyewa.png" alt="Data penyewa" width="420" /> |
| Kontrak (`/contracts`) | <img src="./docs/screenshots/06-kontrak.png" alt="Kontrak sewa" width="420" /> |
| Tagihan (`/invoices`) | <img src="./docs/screenshots/07-tagihan.png" alt="Daftar tagihan" width="420" /> |
| Pembayaran (`/payments`) | <img src="./docs/screenshots/08-pembayaran.png" alt="Verifikasi pembayaran" width="420" /> |
| Laporan (`/reports`) | <img src="./docs/screenshots/09-laporan.png" alt="Laporan dan export" width="420" /> |
| Portal penyewa (`/portal`) | <img src="./docs/screenshots/10-portal-penyewa.png" alt="Portal penyewa" width="420" /> |
| Dashboard di mobile (390 px) | <img src="./docs/screenshots/11-mobile-dashboard.png" alt="Tampilan mobile KosMan" width="260" /> |

## Cara menggunakan aplikasi

### 1. Masuk, daftar, dan password

1. Buka `http://localhost:3000/login` (**Selamat datang kembali**).
2. Isi **Email** dan **Password**, lalu klik **Masuk**.
3. Development: pakai `owner@kosman.id` / `Admin123` (lihat tabel seed di atas).
4. Produksi: klik **Daftar sekarang** → `/register` (**Buat akun baru**), isi **Nama lengkap**, **Email**, **No. HP** (opsional), **Password** (minimal 8 karakter, huruf + angka), lalu klik **Daftar**. Registrasi publik selalu membuat akun `owner`.
5. Lupa password: klik **Lupa password?** → `/forgot-password`, isi Email → **Kirim tautan reset** → buka `/reset-password?token=...`, isi **Password baru** dan **Konfirmasi password** → **Simpan password**. Tanpa `RESEND_API_KEY`, email tidak dikirim; di development muncul peringatan pada halaman Lupa password.
6. Akun dengan password sementara (mis. akun portal penyewa) dipaksa ke `/ganti-password`: isi **Password sementara**, **Password baru**, **Konfirmasi password baru** → **Simpan password baru**.

Setelah masuk, owner/super admin **dan manager** diarahkan ke `/dashboard` (menu manager hanya berisi modul operasional), penyewa ke `/portal`. Login gagal 5 kali membuat akun terkunci 15 menit.

### 2. Siapkan pengaturan (owner)

Buka `/settings` → **Pengaturan**. Banner **Email transaksional** menunjukkan `aktif (Resend)` atau `belum dikonfigurasi`.

- **Rekening Bank** → **Tambah Rekening**: isi **Bank**, **Nomor rekening**, **Nama pemilik**, opsional **Jadikan rekening utama** → **Simpan**. Rekening ini ditampilkan ke penyewa sebelum mereka transfer.
- **Denda Keterlambatan**: **Nominal per hari**, **Masa tenggang (hari)** → **Simpan** (disimpan sebagai `{ nominal, tipe: 'harian', grace_period }`).
- **Pengingat Otomatis**: **Tagihan (hari sebelum)**, **Kontrak (hari sebelum)** → **Simpan** (default H-3 / H-7).
- **Format & Branding**: **Zona waktu**, **Format tanggal**, **Nama aplikasi**, **URL logo** → **Simpan**.
- **Notifikasi**: **Tagihan baru dibuat**, **Pengingat jatuh tempo**, **Pembayaran terverifikasi**, **Tiket selesai** → **Simpan**.
- **Footer Invoice** dan **Template Kontrak** → **Simpan**. Variabel template: `{{nama}}`, `{{kamar}}`, `{{properti}}`, `{{mulai}}`, `{{selesai}}`.

> Nilai pengaturan tersimpan di database. Beberapa di antaranya (footer invoice, template kontrak, branding, timezone, dan checkbox notifikasi) belum dipakai oleh generator PDF/format tanggal saat ini — lihat [keterbatasan](#keterbatasan-yang-diketahui).

### 3. Tambah properti dan kamar

1. `/properties` (**Manajemen Properti**) → **Tambah Properti**. Isi **Nama properti** (minimal 3 karakter), **Tipe** (`Kos Putri`, `Kos Putra`, `Kos Campur`, `Kontrakan`, `Rumah`), **Alamat**, **Kota**, **Provinsi**, **Kode pos** (opsional), **Status** (`Aktif`, `Nonaktif`, `Maintenance`), **Fasilitas** (dipisah koma, mis. `AC, WiFi, Parkir`), **Deskripsi**, dan **Foto** (maksimal 10) → **Simpan**.
   - Filter: kolom **Cari nama atau alamat properti…**, **Semua status**, tombol **Cari**.
   - Tombol **Arsip** menampilkan properti yang dihapus; **Pulihkan** mengembalikannya. Arsip gagal bila masih ada kamar dengan kontrak aktif.
2. `/rooms` (**Manajemen Kamar**) → **Tambah Kamar**. Pilih **Properti**, isi **Nomor kamar** (unik per properti, mis. `A01`), **Tipe kamar**, **Luas (m²)**, **Harga bulanan** (wajib > 0), **Harga tahunan**, **Deposit**, **Status** (`Kosong`, `Terisi`, `Reserved`, `Maintenance`), **Fasilitas**, **Keterangan**, dan **Foto** → **Simpan**.
   - Status kamar juga bisa diubah langsung dari select di baris tabel.
   - Harga di kamar menjadi default saat kontrak dibuat; kontrak menyimpan snapshot harga sendiri. Kamar tidak bisa dihapus bila masih punya kontrak aktif.

### 4. Daftarkan penyewa

`/tenants` (**Data Penyewa**) → **Tambah Penyewa**. Isi **Nama lengkap**, **NIK** (16 digit), **Email**, **No. HP**, **Pekerjaan**, **Alamat asal**, **Kontak darurat (nama)**, **Kontak darurat (HP)**, unggah **Foto KTP** (`ImagePicker`, maksimal 1) → **Simpan**.

- NIK dienkripsi AES-256-GCM di database dan tidak dikirim kembali ke klien.
- **Foto KTP wajib diunggah sebelum kontrak dibuat** (divalidasi service).
- Centang **Buat akun portal penyewa** dan isi **Password portal**, atau kosongkan untuk password sementara acak. Password hanya ditampilkan sekali di toast (`Password sementara: ... (wajib diganti saat login pertama)`); akun langsung meminta ganti password saat login.
- Aksi baris: **Riwayat kontrak**, **Buat akun portal** (modal **Buat Akun Portal**), **Ubah**. Badge **Terhubung** / **Belum ada** menunjukkan status akun portal; status **Aktif** / **Nonaktif** diubah dari select di tabel.

### 5. Buat kontrak

`/contracts` (**Kontrak Sewa**) → **Buat Kontrak**. Pilih **Penyewa** dan **Kamar**, isi **Tanggal mulai** (default hari ini), **Tanggal selesai** (default +12 bulan), **Harga sewa**, **Deposit** (default 0), centang **Deposit sudah dibayar** bila perlu, isi **Catatan kontrak** → **Simpan**. Minimal sewa 1 bulan; nomor dibuat otomatis `KTR-YYYYMM-####`.

- Ikon **Perpanjang** membuka **Perpanjang Kontrak**: tanggal mulai otomatis hari setelah kontrak lama berakhir (disabled), cukup pilih **Tanggal selesai** baru. Kontrak lama berstatus `diperpanjang`.
- Ikon **Unduh PDF** menghasilkan `kontrak-${nomor_kontrak}.pdf`.
- Ikon **Batalkan** / **Batalkan perpanjangan** mengubah status kontrak dan mengembalikan kamar menjadi kosong; batal perpanjangan mengaktifkan kembali kontrak induk.
- Filter status: `Aktif`, `Selesai`, `Batal`, `Diperpanjang`.

### 6. Buat dan kelola tagihan

`/invoices` (**Tagihan**) → **Buat Tagihan**. Pilih **Kontrak** (harus aktif), isi **Periode mulai**, **Periode selesai**, **Jumlah pokok**, **Jatuh tempo**, **Diskon**, **Denda**, **Item tambahan** (satu per baris, format `Nama: jumlah`), dan **Catatan tagihan** → **Simpan**. Nomor otomatis `INV-YYYYMM-####`; default status `terkirim` dan total dihitung sebagai `pokok - diskon + denda + item_tambahan` (minimum 0).

- **Generate Bulanan** membuat tagihan untuk semua kontrak aktif pada bulan berjalan (periode awal–akhir bulan, jatuh tempo tanggal 10) dan idempoten per kontrak+periode; fungsi yang sama dipanggil cron tanggal 1.
- Aksi baris: **Detail**, **Unduh PDF** (`invoice-${nomor_invoice}.pdf`), **Ubah**, **Batalkan** (void). Status tersedia: `Draft`, `Terkirim`, `Lunas`, `Sebagian`, `Terlambat`, `Batal`.
- Tagihan `terkirim` memicu notifikasi in-app dan email bila Resend aktif. Tagihan terlambat diberi denda oleh cron harian.

### 7. Verifikasi pembayaran

Penyewa mengirim bukti dari portal, status awal `Pending`. Owner/manager buka `/payments` (**Pembayaran**):

- Klik **Verifikasi** setelah mengecek bukti transfer → status `Terverifikasi`, tagihan dihitung ulang (`paid >= total` → `dibayar`; `paid > 0` → `sebagian`/`terlambat`).
- Klik **Tolak** dan isi **Alasan penolakan** bila bukti tidak valid (mis. `Bukti transfer tidak terbaca`).
- **Catat Tunai** untuk kas manual (langsung `Terverifikasi`): pilih **Tagihan** (jumlah terisi otomatis), isi **Jumlah**, **Tanggal bayar**, **Catatan** → **Simpan**. Metode diterima: `transfer_bank`, `cash`, `ewallet`; bukti diwajibkan backend hanya untuk `transfer_bank`.

### 8. Kelola keluhan

- Owner/manager: `/tickets` (**Keluhan & Maintenance**) menampilkan kartu **Tiket Open**, **Dalam Proses**, **Selesai**, **Prioritas Urgent**. Tidak ada tombol buat tiket di sisi admin — klik ikon **Detail**, lalu ubah **Status** (`Open`, `Dalam Proses`, `Resolved`, `Closed`), **Prioritas** (`Rendah`, `Sedang`, `Tinggi`, `Urgent`), **Ditugaskan kepada**, isi **Resolusi** → **Simpan Perubahan**.
- Penyewa: `/portal/tickets` → **Lapor Keluhan**, isi **Judul keluhan**, **Deskripsi**, pilih **Kategori** (`Listrik`, `Air`, `Furniture`, `Kebersihan`, `Lainnya`) dan **Prioritas**, unggah **Foto (maks. 3)** → **Kirim Laporan**. Penyewa wajib punya kontrak aktif; nomor tiket otomatis `TKT-YYYYMM-####`.

### 9. Lihat laporan dan notifikasi

- `/reports` (**Laporan**): pilih **Jenis laporan** (`Pendapatan`, `Okupansi`, `Tunggakan`, `Penyewa`, `Maintenance`), **Dari tanggal**, **Sampai tanggal**, **Properti** → **Tampilkan**. Ekspor dengan **Excel** (`laporan-${kind}-${YYYYMMDD}.xlsx`, sheet `Laporan`) atau **PDF** (`laporan-${kind}-${YYYYMMDD}.pdf`).
- `/dashboard`: KPI **Pendapatan bulan ini** (pembayaran terverifikasi bulan ini), **Tagihan belum lunas**, **Tingkat okupansi**, **Tiket terbuka**, grafik **Tren Pendapatan** 6 bulan, **Okupansi Properti**, kartu **Total properti** / **Kontrak aktif** / **Tiket perlu ditangani**, dan **Tagihan Terbaru**.
- `/notifications` (**Notifikasi**): **Belum Dibaca**, **Tandai Semua Dibaca**, atau **Tandai dibaca** per item. Badge di sidebar/header di-refetch tiap 60 detik.

### 10. Portal penyewa dan pengguna

- `/portal` (**Beranda Saya**): KPI **Tagihan belum dibayar**, **Kontrak aktif**, **Tiket terbuka**, seksi **Kontrak Sewa Saya**, **Tagihan Terdekat**, **Data Diri**, serta pintasan **Bayar Tagihan** / **Unggah bukti pembayaran**, **Lapor Keluhan**, **Profil Saya**. Empty state lunas: `Semua lunas 🎉`.
- `/portal/invoices` (**Tagihan Saya**): **Rincian**, **Unduh PDF** (lihat keterbatasan), atau **Bayar**. Modal **Kirim Bukti Pembayaran** berisi **Jumlah dibayar**, **Metode pembayaran** (`Transfer Bank`, `E-Wallet`, `Tunai`), **Tanggal bayar**, **Bukti bayar** → **Kirim Bukti**. Batas server 3 MB (hint form: ≤2 MB); JPG/PNG/PDF.
- `/portal/tickets` (**Keluhan Saya**) dan `/portal/profile` (**Profil Saya**): ubah **Nama lengkap**, **No. HP** → **Simpan**, atau **Ubah Password** (password lama, baru, konfirmasi). Email tidak bisa diubah dari portal.
- `/users` (**Manajemen Pengguna**, owner): **Tambah Pengguna** dengan **Nama**, **Email**, **Password**, **No. HP**, **Role** (hanya `Manager` atau `Penyewa`), **Status**. Hapus pengguna menonaktifkan akun; akun sendiri tidak bisa diubah peran atau dinonaktifkan dari sini.
- Keluar aplikasi: ikon logout di bawah sidebar (**Keluar**).

## API

Semua endpoint berada di prefix `/api/v1` (same-origin). Daftar lengkap ada di [`app/api/v1/[...path]/route.ts`](./app/api/v1/[...path]/route.ts) — 73 rute terdaftar.

Ringkasan hak akses API:

| Akses | Endpoint contoh |
| :--- | :--- |
| Public | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /app/status` |
| Authenticated | `GET /auth/me`, `GET /notifications`, `GET /tenants/me`, `GET /invoices`, `GET /contracts`, `POST /tickets`, `POST /upload` |
| Ops (`owner`, `manager`, `super_admin`) | `GET /rooms`, `GET /tenants`, `POST /invoices`, `POST /invoices/generate`, `POST /payments/:id/verify`, `GET /dashboard`, `GET /reports/:kind` |
| Owner only (`owner`, `super_admin`) | `POST /properties`, `PUT /properties/:id`, `GET /users`, `GET /settings`, `PUT /settings/:key` |

Perhatikan perbedaan kecil dengan UI: API mengizinkan `manager` membaca `/dashboard` dan `/reports` (akses `ops`), tetapi menu UI untuk halaman tersebut hanya tampil untuk owner/super admin. Data penyewa dibatasi di service, bukan hanya di UI.

Contoh login dan pemanggilan API:

```bash
curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"owner@kosman.id","password":"Admin123"}'

# Simpan access_token dari respons, lalu:
curl -s http://localhost:3000/api/v1/dashboard \
  -H "Authorization: Bearer <access_token>"
```

Contoh PowerShell:

```powershell
$base = 'http://localhost:3000/api/v1'
$login = Invoke-RestMethod -Uri "$base/auth/login" -Method Post -ContentType 'application/json' -Body '{"email":"owner@kosman.id","password":"Admin123"}'
$token = $login.data.access_token
Invoke-RestMethod -Uri "$base/dashboard" -Headers @{ Authorization = "Bearer $token" }
```

Daftar (`GET /invoices`, `/tenants`, dll.) menerima `page`, `limit` (maks. 100, default 20), `search`, `status`, dan filter sesuai modul; metadata dikembalikan di `meta`. File (PDF/XLSX) dikirim dengan header `Content-Disposition: attachment`.

## Deploy gratis ke Vercel dan Neon

> Panduan lengkap 10 langkah, termasuk troubleshooting, ada di [DEPLOY.md](./DEPLOY.md). Ringkasan berikut cukup untuk deploy standar.

### 1. Neon

1. Daftar <https://neon.tech> dengan GitHub, pilih plan **Free** (tanpa kartu kredit).
2. Buat project, lalu salin connection string **pooled** di **Connection Details**:
   `postgresql://<user>:<pass>@<host-pooler>/<db>?sslmode=require`.
3. Pastikan `sslmode=require`; jangan pakai `sslmode=disable`. Tidak perlu menjalankan SQL manual — skema dan seed dibuat otomatis.

### 2. Vercel

1. Push repo ke GitHub, lalu <https://vercel.com/new> → **Import Project**.
2. **Root Directory = `.` (kosongkan)**. Framework: Next.js, build `npm run build`, output `.next`, install `npm install`, Node 20.x. Kesalahan paling umum adalah Root Directory masih terisi `web`.
3. Isi Environment Variables (Production + Preview):

| Variable | Nilai | Wajib |
| :--- | :--- | :--- |
| `DATABASE_URL` | Connection string pooled Neon | ✅ |
| `JWT_SECRET` | String acak ≥ 32 karakter | ✅ |
| `JWT_REFRESH_SECRET` | String acak berbeda ≥ 32 karakter | ✅ |
| `ENCRYPTION_KEY` | String acak ketiga ≥ 32 karakter | ✅ |
| `CRON_SECRET` | String acak untuk mengamankan cron | ✅ |
| `APP_URL` | `https://<nama-project>.vercel.app` atau domain kustom | disarankan |
| `SMTP_FROM` | `KosMan <noreply@domain-anda.com>` | opsional |
| `RESEND_API_KEY` | API key Resend | opsional |
| `CLOUDINARY_CLOUD_NAME` | Nama cloud Cloudinary | opsional |
| `CLOUDINARY_UPLOAD_PRESET` | Unsigned upload preset | opsional |
| `MAX_UPLOAD_MB` | `3` (default) | opsional |
| `JWT_ACCESS_TTL_MINUTES` | `1440` (default, 24 jam) | opsional |
| `JWT_REFRESH_TTL_DAYS` | `7` (default) | opsional |
| `SEED_PASSWORD` | Kosongkan di produksi | opsional |

Buat empat secret berbeda di PowerShell:

```powershell
1..4 | ForEach-Object { -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Max 256) }) }
```

> `ENCRYPTION_KEY` harus sama dengan lokal jika nanti memindahkan data lama; jika berbeda, NIK lama tidak bisa dibaca. `APP_URL` bisa dikosongkan saat deploy pertama (kode memakai `VERCEL_URL`), lalu diisi dan **Redeploy** agar tautan reset password benar.

4. Deploy, buka `https://<nama-project>.vercel.app/register`, buat owner pertama, lalu login. Seed demo tidak jalan di produksi tanpa `SEED_PASSWORD`.

### 3. Cron / auto-billing

`vercel.json` mendaftarkan dua Vercel Schedules:

| Jadwal (UTC) | Endpoint | Tugas |
| :--- | :--- | :--- |
| `0 0 * * *` | `/api/cron/daily` | Tagihan terlambat + denda, kontrak expired, reminder sesuai pengaturan (default H-3 / H-7) |
| `0 0 1 * *` | `/api/cron/monthly` | Generate tagihan bulanan untuk kontrak aktif |

Vercel mengirim `Authorization: Bearer <CRON_SECRET>`; endpoint menolak request tanpa otorisasi. Uji manual:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<nama-project>.vercel.app/api/cron/daily
curl -H "Authorization: Bearer $CRON_SECRET" https://<nama-project>.vercel.app/api/cron/monthly
```

Tombol **Generate Bulanan** di halaman Tagihan menjalankan fungsi bulanan yang sama secara manual.

### 4. Email & upload opsional

- **Resend**: verifikasi domain, isi `RESEND_API_KEY` + `SMTP_FROM` → Redeploy. Tanpa API key, email tidak dikirim tetapi API tetap membalas sukses agar keberadaan akun tidak bocor.
- **Cloudinary**: buat unsigned upload preset, isi dua env var → Redeploy. Tanpa ini, gambar disimpan sebagai data URL di database (perhatikan kuota).
- Upload menerima JPG/PNG/WebP/GIF/PDF, maksimal `MAX_UPLOAD_MB` (default 3 MB).

### 5. Keterbatasan tier gratis

- Vercel Hobby dan Neon Free tidak meminta kartu kredit untuk pemakaian personal.
- Function Vercel bisa cold start beberapa detik setelah idle; Neon compute juga suspend (bangun < 1 detik).
- Neon Free: 1 GB storage dan 100 CU-hours/bulan. Resend dan Cloudinary punya batas harian/kuota sendiri.
- Jika Neon di Singapore, set Vercel → Project Settings → Functions → Region `sin1` untuk latensi lebih rendah.

## Keamanan

- Password di-hash bcrypt cost 12; JWT access (default 24 jam) + refresh (7 hari) dengan rotasi. Token lama tetap divalidasi ulang terhadap role/status di database.
- Akun terkunci 15 menit setelah 5 kali login gagal.
- RBAC `super_admin` / `owner` / `manager` / `tenant` dicek di dispatcher **dan** service.
- NIK dienkripsi AES-256-GCM at-rest; hash NIK tidak dikirim ke klien.
- Query parametrized via `pg`, header CORS untuk `OPTIONS`, batas ukuran & tipe upload, endpoint cron dilindungi secret.
- Pesan error 500 di produksi disederhanakan agar tidak membocorkan detail internal.

## Pengujian dan pemecahan masalah

```bash
npm run typecheck     # pastikan tidak ada error TypeScript
npm test              # node:test: fees, total, secret produksi
npm run build         # pastikan build produksi lolos
```

Masalah umum:

| Gejala | Penyebab | Solusi |
| :--- | :--- | :--- |
| Build gagal `Cannot find module .../next/dist/bin/next` | Root Directory Vercel masih `web` | Kosongkan / set `.`, lalu redeploy |
| 500/timeout pada request pertama | Migrasi + seed masih berjalan atau `DATABASE_URL` salah | Refresh sekali; cek Runtime Logs; pakai URL pooled + `sslmode=require` |
| `password authentication failed` | Connection string salah/karakter khusus belum ter-encode | Salin ulang dari Neon → Connection Details |
| `self signed certificate` | `sslmode=disable` | Ganti ke `sslmode=require` |
| Login 401, seed tidak ada | Database sudah punya user lama, seed dilewati | Cek `SELECT email, role FROM users;` lalu reset password |
| Cron 401 | `CRON_SECRET` beda / env belum di-inject | Samakan secret, lalu **Redeploy** |
| Cron tampak tidak jalan di Hobby | Schedules punya jitter beberapa menit | Normal; cek tab Schedules → execution history |
| Aplikasi lambat setelah idle | Cold start Vercel + Neon suspend | Normal; request kedua biasanya cepat |

## Catatan dan referensi

- Port `3000` dipakai Next.js; port `8081` dulu dipakai backend Go/httpd (folder legacy sudah dihapus).
- UI berbahasa Indonesia dan responsif; halaman lama dipakai ulang tanpa rewrite besar.
- Data URL hasil upload tersimpan di kolom teks. Untuk produksi dengan banyak gambar, aktifkan Cloudinary.
- Migrasi idempoten: `db/schema.sql` aman dijalankan berulang kali.
- Dokumen terkait: [PRD.md](./PRD.md) (produk), [DEPLOY.md](./DEPLOY.md) (deploy lengkap), [docs/screenshots/](./docs/screenshots/) (gambar antarmuka).

### Keterbatasan yang diketahui

Dicatat agar tidak mengejutkan saat dipakai; bukan menghalangi alur utama aplikasi.

- Tombol **Unduh PDF** di portal penyewa belum bisa dipakai: endpoint PDF tagihan berakses `ops`, sementara peran `tenant` ditolak. Unduh PDF dari halaman **Tagihan** sisi pengelola.
- Placeholder pencarian di Kamar, Kontrak, dan Tagihan mengirim `search`, tetapi service masih memfilter berdasarkan properti/status; pencarian Properti mencari nama/kota (bukan alamat), Penyewa mencari nama/email (bukan NIK).
- Ekspor **Excel/PDF** memakai nilai form saat tombol ditekan, bukan filter yang sudah diterapkan dengan **Tampilkan**; parameter `format=excel` tetap dipetakan menjadi `xlsx` oleh dispatcher.
- Nilai **Footer Invoice**, **Template Kontrak**, **branding**, **zona waktu**, **format tanggal**, dan checkbox **Notifikasi** tersimpan, tetapi belum dibaca generator PDF, formatter tanggal, shell, dan layanan notifikasi (PDF masih memakai teks bawaan).
- Kolom **Ditugaskan kepada** pada tiket berupa teks bebas, sedangkan `tickets.assigned_to` di database bertipe UUID. Isi dengan UUID pengguna yang valid.
- Pada kode saat ini, `/tickets` dapat mengembalikan 500 dengan pesan `bind message supplies 2 parameters, but prepared statement requires 1` (query statistik di `lib/services/ticket.ts:133`) sehingga daftar tiket gagal dimuat sampai query tersebut diperbaiki.
- Form pembayaran portal tetap meminta bukti untuk semua metode, padahal backend hanya mewajibkannya untuk `transfer_bank`; hint UI `≤2 MB` berbeda dengan batas server `MAX_UPLOAD_MB=3`.
- Select **Status** pada form Ubah Tagihan tidak mengubah status di backend; field **Harga sewa** / **Deposit** pada form Perpanjang Kontrak juga diabaikan (nilai diambil dari kamar dan kontrak lama). Pembayaran melebihi total tagihan masih diterima.

