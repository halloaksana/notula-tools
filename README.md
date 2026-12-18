# Notula Tim

Aplikasi web PWA **Notula Tim** untuk merekam suara rapat (tetap bisa dipakai saat HP **offline**) atau mengunggah file audio, lalu mengubahnya otomatis menjadi notulensi terstruktur menggunakan **Gemini API**.

Proyek ini dibuat tanpa proses build rumit (tanpa Next.js, React, atau Vite) sehingga siap dipakai gratis di **Vercel (Hobby Plan)** cukup dengan mengunggah ke GitHub.

---

## Langkah 1: Siapkan 2 Kunci Gratis (Cukup Sekali)

1. **Gemini API Key** (untuk AI penyusun notulensi)
   - Buka [Google AI Studio](https://aistudio.google.com/apikey) dan login dengan akun Google.
   - Klik **Create API key**, lalu salin kuncinya (`GEMINI_API_KEY`).

2. **Supabase** (untuk penyimpanan transit audio sementara; file otomatis langsung dihapus setelah dikirim ke AI sehingga pemakaian storage selalu **0 MB**)
   - Daftar gratis di [supabase.com](https://supabase.com) lalu klik **New project**.
   - Masuk ke menu **Storage** → klik **New bucket**:
     - Nama bucket: `audio-transit` (persis seperti ini)
     - **Public bucket**: biarkan **MATI (OFF / Privat)**
     - Klik **Save**.
   - Masuk ke menu **Project Settings** → **API**:
     - Salin **Project URL** (`SUPABASE_URL`).
     - Salin **service_role** key (`SUPABASE_SERVICE_KEY`).

---

## Langkah 2: Upload Proyek ke GitHub

1. Buka [github.com](https://github.com) lalu login.
2. Klik tanda **+** di kanan atas → **New repository**.
3. Isi nama repository, misalnya `notula-tim`.
4. Pilih **Private** (disarankan) atau **Public**, lalu klik **Create repository**.
5. Di halaman baru tersebut, klik link **uploading an existing file**.
6. Ekstrak file `notula-tim-vercel.zip` di komputer Anda, lalu seret **semua isi foldernya** (`api`, `lib`, `public`, `package.json`, `vercel.json`, `.env.example`, `README.md`) ke area upload GitHub.
7. Klik tombol hijau **Commit changes**.

---

## Langkah 3: Deploy Gratis ke Vercel

1. Buka [vercel.com](https://vercel.com) → login menggunakan akun **GitHub**.
2. Klik **Add New...** → **Project**.
3. Pilih repository `notula-tim`, lalu klik **Import**.
4. **Jangan ubah** pengaturan Framework/Build (Vercel otomatis membaca `vercel.json`).
5. Buka bagian **Environment Variables**, lalu masukkan 5 variabel wajib berikut:
   - `GEMINI_API_KEY` → API key dari Google AI Studio
   - `GEMINI_MODEL` → `gemini-2.5-flash`
   - `SUPABASE_URL` → Project URL dari Supabase
   - `SUPABASE_SERVICE_KEY` → `service_role` key dari Supabase
   - `APP_PIN` → buat PIN rahasia tim Anda (misalnya `482910`)
6. *(Opsional)* `DOCS_WEBHOOK_URL` dan `DOCS_SECRET` boleh dikosongkan. Tanpa webhook pun Anda tetap bisa memakai tombol **Salin Rapi ke Docs** lalu tempel langsung ke Google Docs / Word.
7. Klik **Deploy** dan tunggu sekitar 1 menit hingga muncul link aplikasi (misalnya `https://notula-tim.vercel.app`).

---

## Langkah 4: Pasang di HP (Agar Bisa Merekam Offline)

### Android (Chrome)
1. Buka link Vercel Anda di Google Chrome.
2. Masukkan **PIN Tim** saat masih terhubung internet (cukup sekali).
3. Ketuk tombol **Pasang di Layar Utama** pada banner atas (atau menu titik tiga Chrome → **Tambahkan ke layar utama**).

### iPhone / iPad (Safari)
1. Buka link Vercel Anda di **Safari**.
2. Masukkan **PIN Tim** saat masih terhubung internet.
3. Ketuk ikon **Bagikan (Share)** di bagian bawah layar → pilih **Tambah ke Layar Utama (Add to Home Screen)** → **Tambah**.

---

## Cara Kerja & Privasi Audio

- **Mode Offline**: Jika rapat berlangsung di area tanpa sinyal, Anda tetap bisa membuka ikon **Notula Tim** di HP dan merekam seperti biasa. Potongan audio otomatis dicadangkan tiap 15 detik di memori HP (IndexedDB).
- **Privasi Nol Audio**: Saat diproses menjadi notulensi, file transit di Supabase langsung dihapus di tahap berikutnya, dan file audio di Gemini Files API otomatis dihapus segera setelah notulensi selesai, gagal, atau dibatalkan.
- **Riwayat Lokal**: Hingga 10 hasil notulensi terakhir disimpan di perangkat Anda (hanya teks dan metadata, tanpa file audio).
