# Timeline Progres — Portal Verifikasi Identitas Penyewa (RAV Car Rental)

## 3 Januari 2027 — Penghapusan Halaman Welcome, Akses Langsung `/`, & Penyelarasan UI Mobile-First

### Ringkasan Perubahan
1. **Akses Langsung ke Formulir Verifikasi (`/`):**
   - Route `/` sekarang langsung merender halaman formulir verifikasi (`Verifikasi`).
   - Route `GET /verifikasi` diarahkan (`redirect`) ke `/` agar tautan lama tetap berfungsi.
   - Endpoint submit `POST /verifikasi` tetap dipertahankan tanpa perubahan logika backend.
   - Halaman, handler, aset artwork, dan test bawaan `Welcome` telah dihapus.
2. **Penyelarasan Sistem Desain dengan Web Utama RAV Car Rental:**
   - Mengacu pada `docs/ui-reference.jpg`, `docs/design-guide.md`, dan `docs/theme-reference.css`.
   - Menerapkan palet warm alabaster (`#FBFBF8`), kartu putih (`#FFFFFF`) dengan border warm-stone (`#E8E6DF`), sudut `rounded-2xl`, serta elevasi halus (`shadow-[0_1px_2px_rgba(24,24,20,0.04)]`).
   - Menggunakan aksen forest green (`#2F5E48`, hover `#254C3A`) untuk tombol CTA pill utama & progress bar Inertia, serta sage tint (`#EBF1EC` / `#224736`) untuk badge status, nomor langkah, dan kontrol aktif.
   - Menggunakan pairing font **Newsreader** (Serif) untuk judul halaman & judul setiap seksi, serta **Plus Jakarta Sans** (Sans-serif) untuk body/input dengan `tabular-nums` pada nomor HP, tanggal sewa, estimasi durasi, ukuran file, dan badge hitungan.
   - Menghapus seluruh blok inline `<style>` bernuansa navy/emas di `Verifikasi.tsx` dan menggantinya dengan utility classes Tailwind v4 berbasis token tema bersama.
   - Menyelaraskan halaman `Error.tsx` dengan tema warm alabaster & tombol kembali ke `/`.
3. **Peningkatan Ergonomi Mobile-First (Formulir & Unggah Dokumen):**
   - Target sentuh input dan tombol diperbesar (`min-h-[46px]`, font `16px` di layar HP agar mencegah auto-zoom iOS).
   - Header dilengkapi indikator ringkas status pengisian (`6 Bagian` & `Dokumen X/3` dengan `tabular-nums`).
   - Seksi 1 menambahkan checkbox bantu **Sama dengan Alamat Asal** untuk menyalin alamat KTP ke domisili, serta toggle pill **Pekerja / Mahasiswa**.
   - Seksi 4 (Rencana Sewa) menambahkan badge **Estimasi X hari** otomatis (`tabular-nums`) dan quick-chips area pemakaian (`Jabodetabek`, `Dalam Kota Jakarta`, `Bandung / Puncak`, `Luar Kota`).
   - Seksi 5 (Unggah Dokumen KTP, SIM A, ID Kerja/KTM) memakai dua input file tersembunyi per dokumen sehingga pelanggan di HP langsung memiliki tombol **Ambil Foto** (kamera belakang via `capture="environment"`) dan **Pilih Galeri**, lengkap dengan status pastel (`Belum diunggah` / `Mengompres...` / `Siap • <ukuran>`), pratinjau gambar responsif, tombol **Ganti Foto**, dan **Hapus**.
   - Halaman konfirmasi sukses menampilkan ringkasan nama penyewa, rencana unit, dan rentang tanggal yang dikirim.

### Daftar File yang Diubah, Ditambahkan, dan Dihapus

**Diubah:**
- `src/routes/web.rs` — Mengarahkan `GET /` ke `verifikasi::show`, `GET /verifikasi` redirect ke `/`, dan mempertahankan `POST /verifikasi`.
- `src/http/handlers/mod.rs` — Menghapus deklarasi `pub mod welcome;`.
- `resources/views/app.html` — Mengubah `lang="id"`, menambahkan meta `theme-color` `#FBFBF8`, judul halaman, dan memuat font `Newsreader` + `Plus Jakarta Sans` dari Bunny Fonts.
- `resources/css/app.css` — Menyelaraskan token `@theme` dan `@layer base` dengan `docs/theme-reference.css`.
- `resources/js/app.tsx` — Mengubah warna Inertia progress bar ke forest green (`#2F5E48`).
- `resources/js/pages/Verifikasi.tsx` — Redesign penuh UI sesuai design system RAV Car Rental & optimasi mobile-first + kamera/galeri. Seluruh nama field, nilai `<option>`, kompresi gambar, validasi, `FormData`, token XSRF, dan endpoint `POST /verifikasi` dipertahankan utuh.
- `resources/js/pages/Error.tsx` — Redesign halaman error mengikuti tema warm alabaster dengan tautan Inertia kembali ke `/`.
- `vite.config.ts` — Menambahkan `'docs/**'` ke `lint.ignorePatterns` dan `fmt.ignorePatterns` agar folder referensi `docs/` tidak memicu kegagalan `npm run check` di GitHub CI.

**Ditambahkan:**
- `tests/verifikasi.rs` — Feature test untuk memastikan `GET /` merender halaman verifikasi dan `GET /verifikasi` redirect ke `/`.
- `TIMELINE.md` — Catatan perubahan ini.

**Dihapus:**
- `src/http/handlers/welcome.rs`
- `resources/js/pages/Welcome.tsx`
- `resources/js/welcome/artwork.tsx` (beserta folder kosong `resources/js/welcome/`)
- `tests/welcome.rs`

### Catatan Keamanan & Batasan
- **Tidak ada perubahan** pada `database/` (migrasi, skema, seeder), SQL, nama tabel/kolom/bucket Supabase, `src/http/handlers/verifikasi.rs`, `src/config/database.rs`, `src/testing.rs`, `.env`, maupun folder `docs/`.
- `cargo test` **tidak dijalankan** karena `src/testing.rs` memanggil `.refresh_database()` yang terhubung ke `.env` (`DATABASE_URL` Supabase bersama).

### Hasil Verifikasi
- `cargo fmt --check` — Lulus (`exit 0`).
- `cargo check --all-targets` — Lulus (`exit 0`).
- `cargo clippy --all-targets` — Lulus (`exit 0`, tanpa error/warning).
- `npm run types:check` — Lulus (`exit 0`).
- `npx vp check resources/` — Lulus (`exit 0`, 4 file terformat rapi, 0 lint/type warning/error).
- `npm run check` — Lulus (`exit 0`, `vp check` penuh di root repo sesuai GitHub CI).
- `npm run build` — Lulus (`exit 0`, bundle produksi bersih tanpa `Welcome.tsx`).
