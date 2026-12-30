# Product Requirements Document (PRD): Portal Verifikasi Identitas Penyewa — RAV Car Rental

**Nama Proyek:** Portal Verifikasi Identitas Penyewa (Modul Pra-Booking RAV Car Rental)  
**Versi Dokumen:** 1.1 (Updated — Penambahan Seksi Rencana Sewa)  
**Tanggal:** 30 Desember 2026  
**Integrasi Sistem:** Terhubung langsung ke Web Utama RAV Car Rental (PRD v1.1)  
**Tech Stack:** Laravel Rust (Backend & Views/Jinja) • Supabase (PostgreSQL Database & Private Storage)  
**Target Zona Waktu:** WIB (`Asia/Jakarta`, UTC+7)

---

## 1. Ringkasan Eksekutif & Cakupan Produk

**Portal Verifikasi Identitas Penyewa** adalah aplikasi web publik khusus yang digunakan untuk mengumpulkan data diri, kontak darurat, media sosial, dokumen identitas, serta **rencana sewa awal** dari pelanggan baru **sebelum** transaksi sewa (*booking*) dibuat di sistem utama RAV Car Rental. Portal ini menggantikan pengiriman data manual via WhatsApp yang rawan tercecer, sekaligus menambahkan lapisan verifikasi dan persetujuan (*approval*) oleh **Super Admin** sebelum data resmi masuk ke master tabel penyewa.

### 1.1 Cakupan Pengembangan (In-Scope v1.1)
* **Halaman Form Publik (*Mobile-First*):** Satu halaman pengisian data tanpa login yang responsif untuk HP maupun laptop dan mudah dibagikan melalui tautan WhatsApp (misalnya `verifikasi.ravcarrental.com` atau route `/verifikasi`).
* **Validasi Input & Dokumen Lengkap:** Validasi wajib untuk 10 data identitas penyewa, 4 data kontak darurat, minimal 1 akun media sosial (Instagram atau LinkedIn), sumber informasi, unggah 3 foto dokumen (KTP, SIM A aktif, Identitas Kerja/KTM), **rencana sewa (unit freetext, tanggal mulai–selesai tanpa jam, dan area pemakaian)**, serta checkbox persetujuan penyimpanan data.
* **Antrean Verifikasi (*Staging*) di Web Utama:** Sub-tab baru pada Modul **Penyewa** di web utama RAV Car Rental khusus **Super Admin** untuk meninjau pengajuan masuk beserta rencana sewa awalnya.
* **Alur Persetujuan (*Approve* & *Tolak*):** Fitur persetujuan yang secara otomatis memindahkan data terverifikasi ke tabel utama penyewa (`customers`) dan tabel dokumen (`customer_documents`), serta fitur penolakan dengan catatan alasan.
* **Keamanan & Audit Log:** Penyimpanan dokumen di *private bucket* Supabase, akses pratinjau via *Short-lived Signed URL* yang tercatat di `identity_access_logs`, serta proteksi anti-spam pada endpoint publik.

### 1.2 Di Luar Cakupan (Out-of-Scope v1.1)
* **Pemesanan Otomatis (*Auto-Booking*):** Seksi *Rencana Sewa* hanya berfungsi sebagai **referensi awal** bagi Super Admin/Sales. Pengiriman form **tidak** otomatis membuat jadwal di Timeline maupun mengunci ketersediaan unit.
* **Akun & Login Pelanggan:** Pelanggan tidak membuat akun, tidak memiliki dashboard pelacakan status, dan tidak dapat mengedit data setelah dikirim.
* **Pembayaran & Kalkulasi Tarif:** Portal tidak menghitung harga sewa, DP, atau menyediakan *payment gateway*.
* **Verifikasi Rekanan RTR:** Rekanan *Rent To Rent* (RTR) tidak menggunakan portal ini karena cukup didaftarkan manual oleh Super Admin dengan nama rekanan dan catatan.
* **Penghapusan Data Otomatis (*Auto-Retention*):** Data dan dokumen penyewa yang disetujui disimpan permanen untuk sementara waktu.

---

## 2. Alur Kerja (*Workflow*) & Matriks Hak Akses

### 2.1 Alur Kerja End-to-End
1. **Distribusi Tautan:** Pelanggan baru yang belum pernah menyewa di RAV Car Rental menerima tautan Portal Verifikasi dari staf/Sales melalui WhatsApp sebelum booking diproses.
2. **Pengisian & Pengiriman Data:** Pelanggan mengisi seluruh formulir (Identitas, Kontak Darurat, Medsos, Sumber Info), mengunggah 3 foto dokumen (KTP, SIM A aktif, Identitas Kerja/KTM), mengisi **Rencana Sewa** (unit, tanggal, area pemakaian), mencentang persetujuan, lalu menekan **Kirim Data Verifikasi**.
3. **Masuk Antrean (*Staging*):** Backend Laravel Rust memvalidasi data, menyimpan foto ke *private bucket* Supabase, dan mencatat pengajuan ke tabel antrean `customer_verifications` dengan status **`Menunggu Verifikasi` (`pending`)**. Data belum muncul di daftar penyewa aktif maupun form booking.
4. **Peninjauan oleh Super Admin:** Super Admin membuka web utama RAV Car Rental → Modul **Penyewa** → sub-tab **Antrean Verifikasi**, lalu memeriksa kelengkapan data, kejelasan foto dokumen, dan rencana sewa pelanggan.
5. **Keputusan Verifikasi:**
   * **Disetujui (`Approve`):** Sistem memindahkan data ke tabel utama **`customers`** (kategori `Reguler`) beserta 3 relasi dokumen ke **`customer_documents`** dalam satu transaksi atomik. Penyewa langsung muncul di kolom pencarian (*autocomplete*) saat pembuatan jadwal booking, dan Super Admin dapat menjadikan info *Rencana Sewa* sebagai acuan saat membuat jadwal.
   * **Ditolak (`Reject`):** Status berubah menjadi **`Ditolak` (`rejected`)** disertai catatan alasan penolakan (misal: *"Foto SIM A buram"* atau *"Masa berlaku SIM habis"*). Data tidak masuk ke tabel penyewa aktif; staf dapat meminta pelanggan mengisi ulang.

### 2.2 Matriks Hak Akses (RBAC)

| Aksi / Fitur | Pelanggan Baru (Publik) | Admin (View-Only) | Super Admin |
| :--- | :--- | :--- | :--- |
| **Akses Form Verifikasi Publik (`/verifikasi`)** | Akses penuh (isi & kirim) | Dapat menyalin/membagikan tautan | Dapat menyalin/membagikan tautan |
| **Lihat Sub-tab `Antrean Verifikasi` di Web Utama** | Tidak ada akses | **Disembunyikan & diblokir (`403 Forbidden`)** | Akses penuh |
| **Lihat Data, Rencana Sewa & Foto Dokumen di Antrean** | Tidak ada akses | **Diblokir (`403 Forbidden`)** | Akses penuh (foto tercatat di Audit Log) |
| **Eksekusi `Approve` / `Tolak` / Hapus File Ditolak** | Tidak ada akses | **Diblokir (`403 Forbidden`)** | Akses penuh |

---

## 3. Spesifikasi Fungsional Portal Verifikasi (Sisi Pelanggan)

Antarmuka disusun dalam satu halaman formulir vertikal yang bersih, responsif untuk layar HP (*mobile-first*) maupun desktop, menampilkan header **RAV Car Rental**, dan urutan seksi sebagai berikut:

### 3.1 Seksi 1–4: Data Diri, Kontak Darurat, Media Sosial & Sumber Info

| Seksi | No | Nama Field | Tipe Input | Aturan Validasi |
| :--- | :--- | :--- | :--- | :--- |
| **1. Identitas Penyewa** | 1 | Nama Penyewa | Text | Wajib, sesuai KTP (maks. 120 karakter) |
| | 2 | No. HP | Tel / Angka | Wajib, format nomor Indonesia (`08xx` / `628xx`), dinormalisasi sebelum simpan |
| | 3 | Email | Email | Wajib, format email valid |
| | 4 | Alamat Asal | Textarea | Wajib, sesuai KTP |
| | 5 | Alamat Sekarang | Textarea | Wajib; sediakan checkbox bantu *"Sama dengan Alamat Asal"* untuk menyalin otomatis |
| | 6 | Status Tempat Tinggal | Dropdown | Wajib: `Milik Sendiri`, `Kontrak`, `Kos`, `Ikut Orang Tua / Keluarga` |
| | 7 | Lama Menempati | Text | Wajib (contoh placeholder: *"2 tahun 6 bulan"*) |
| | 8 | Pekerja / Mahasiswa | Radio / Pilihan | Wajib: `Pekerja` atau `Mahasiswa` |
| | 9 | Nama Perusahaan / Perguruan Tinggi | Text | Wajib (label menyesuaikan pilihan no. 8) |
| | 10 | Alamat Perusahaan / Perguruan Tinggi | Textarea | Wajib |
| **2. Kontak Darurat** | 1 | Nama | Text | Wajib |
| | 2 | Alamat | Textarea | Wajib |
| | 3 | Hubungan | Text / Dropdown | Wajib (contoh: *Orang Tua, Pasangan, Saudara Kandung, Rekan*) |
| | 4 | No. HP | Tel / Angka | Wajib, **tidak boleh sama** dengan No. HP Penyewa |
| **3. Akun Media Sosial** | 1 | Instagram | Text | Opsional individu, format `@username` atau tautan profil |
| | 2 | LinkedIn | Text | Opsional individu, format tautan profil atau nama akun |
| | — | *Validasi Gabungan* | Custom Rule | **Minimal 1 akun wajib diisi** (Instagram ATAU LinkedIn tidak boleh kosong keduanya) |
| **4. Sumber Informasi** | 1 | Mendapatkan informasi Sewa Mobil di RAV Car Rental dari | Dropdown + Input Teks | Wajib (opsi: `Instagram`, `Google / Google Maps`, `Website`, `TikTok`, `Rekomendasi Teman/Keluarga`, `Lainnya` dengan kolom teks bebas) |

### 3.2 Seksi 5: Unggah Dokumen Identitas (Di Atas Rencana Sewa & Persetujuan)
Setiap slot mendukung pengambilan langsung dari kamera HP (`accept="image/jpeg,image/png,image/webp" capture="environment"`) maupun pemilihan dari galeri, dilengkapi pratinjau (*thumbnail*) dan tombol ganti foto:
1. **Foto KTP** — Wajib.
2. **Foto SIM A Aktif** — Wajib.
3. **Foto Identitas Kerja / KTM** — Wajib (label otomatis menampilkan *"Identitas Kerja (ID Card / Kartu Karyawan)"* jika memilih Pekerja, atau *"Kartu Tanda Mahasiswa (KTM)"* jika memilih Mahasiswa).

**Aturan Berkas:** Format diterima `JPG`, `JPEG`, `PNG`, atau `WEBP`; ukuran maksimal sebelum kompresi **5 MB per foto**. Browser secara otomatis mengompresi gambar ke lebar maksimal `1600px` (kualitas `80%`) sebelum dikirim ke server.

### 3.3 Seksi 6: Rencana Sewa (Tepat di Bawah Unggah Foto & di Atas Persetujuan)
Digunakan agar tim RAV Car Rental langsung mengetahui kebutuhan unit, tanggal, dan area pemakaian pelanggan saat melakukan verifikasi:

| No | Nama Field | Tipe Input | Aturan Validasi & Perilaku |
| :--- | :--- | :--- | :--- |
| 1 | **Unit yang Ingin Disewa** | Text (*Freetext*) | Wajib, tanpa dropdown (maks. 120 karakter; placeholder: *"Contoh: Toyota Avanza, Honda Brio, Innova Zenix"*) |
| 2 | **Tanggal Mulai Sewa** | Date (`YYYY-MM-DD`) | Wajib, **hanya tanggal tanpa jam** |
| 3 | **Tanggal Selesai Sewa** | Date (`YYYY-MM-DD`) | Wajib, **hanya tanggal tanpa jam**; tidak boleh lebih awal dari Tanggal Mulai (`planned_end_date >= planned_start_date`). UI menampilkan badge estimasi durasi hari otomatis (misal: *"Estimasi 3 hari"*). |
| 4 | **Area Pemakaian** | Text (*Freetext*) | Wajib (maks. 150 karakter; placeholder: *"Contoh: Jabodetabek, Jakarta – Bandung"*). Dapat dilengkapi *quick-chips* bantu opsional (misal: `Jabodetabek`, `Dalam Kota Jakarta`, `Bandung / Puncak`, `Luar Kota`) yang langsung mengisi kotak teks saat diklik. |

> **Catatan Fungsional:** Data pada Seksi 6 bersifat **permintaan / rencana awal** (*non-binding*) dan tidak otomatis mengunci jadwal kendaraan di kalender Timeline.

### 3.4 Seksi 7: Pernyataan Persetujuan (*Consent*) & Pengiriman
Tepat di bawah Seksi Rencana Sewa, tampilkan kotak persetujuan wajib:
* **Checkbox Wajib:**  
  `[ ] Penyewa telah menyetujui penyimpanan data pribadi dan dokumen identitas untuk keperluan sewa kendaraan`
* **Perilaku Tombol Kirim:** Tombol `Kirim Data Verifikasi` hanya aktif setelah checkbox dicentang. Saat dikirim, sistem mencatat *timestamp* persetujuan (`consent_agreed_at` dalam WIB) dan alamat IP pengirim.
* **Halaman Konfirmasi Sukses:** Setelah berhasil tersimpan, formulir diganti dengan pesan konfirmasi yang merangkum nama pengaju dan rencana sewanya: *"Terima kasih, data verifikasi Anda telah kami terima. Tim RAV Car Rental akan memeriksa data Anda terlebih dahulu sebelum proses pemesanan dilanjutkan."*

### 3.5 Penanganan Duplikasi No. HP
* Jika No. HP **sudah terdaftar** di tabel `customers` (sudah pernah disetujui sebelumnya), tampilkan pesan ramah tanpa membocorkan detail data lama: *"Nomor HP ini sudah terdaftar di sistem RAV Car Rental. Silakan langsung hubungi admin kami untuk melanjutkan pemesanan."*
* Jika No. HP sedang berada di antrean berstatus `pending`, cegah pengiriman ganda: *"Data verifikasi dengan Nomor HP ini sedang dalam proses pengecekan oleh tim kami."*
* Jika pengajuan sebelumnya berstatus `rejected`, pelanggan **diperbolehkan** mengirim ulang formulir baru.

---

## 4. Spesifikasi Integrasi di Web Utama (Panel Super Admin)

Integrasi dilakukan di dalam **Modul Penyewa** pada web utama RAV Car Rental tanpa mengubah hak akses Admin (Admin tetap tidak melihat Modul Penyewa).

### 4.1 Sub-Tab `Antrean Verifikasi`
* Di halaman **Penyewa**, tambahkan navigasi sub-tab: `Daftar Penyewa Aktif` dan `Antrean Verifikasi (N)` — angka `N` adalah badge merah jumlah pengajuan berstatus `pending`.
* Menyediakan tombol pintasan `Salin Link Verifikasi` agar Super Admin mudah membagikan URL portal ke WhatsApp.
* Filter status: `Menunggu (Pending)` (default), `Disetujui`, `Ditolak`, dan `Semua`, disertai kolom pencarian berdasarkan Nama, No. HP, atau Unit Rencana Sewa.
* **Kolom Tabel Antrean:** `Waktu Masuk (WIB)`, `Nama Penyewa`, `No. HP`, `Rencana Sewa` (Unit, Rentang Tanggal, Area), `Status`, dan tombol `Periksa`.

### 4.2 Modal Review & Keputusan Verifikasi
Saat tombol `Periksa` diklik, tampilkan modal detail lengkap:
1. **Ringkasan Rencana Sewa (Disorot di Bagian Atas):** Menampilkan Unit yang diminati, Tanggal Mulai s.d. Tanggal Selesai (+ estimasi hari), dan Area Pemakaian sebagai referensi cepat Super Admin sebelum cek ketersediaan unit.
2. **Detail Identitas Lengkap:** Seluruh 10 kolom Identitas Penyewa, 4 kolom Kontak Darurat, tautan klik langsung ke profil Instagram/LinkedIn, Sumber Informasi, serta waktu persetujuan (*consent*).
3. **Pratinjau 3 Dokumen (KTP, SIM A, Identitas Kerja/KTM):**
   * Dimuat melalui *Short-lived Signed URL* (berlaku 60 detik) dari private bucket Supabase.
   * Setiap pembukaan/pembesaran foto otomatis mencatat entri ke tabel **`identity_access_logs`** (menampilkan siapa Super Admin yang membuka, waktu, nama pengaju, dan jenis dokumen).
4. **Tombol Aksi (hanya tampil saat status `pending`):**
   * **`Approve & Simpan ke Penyewa` (Hijau):**
     * Menjalankan pengecekan ulang duplikasi No. HP di tabel `customers`.
     * Dalam satu transaksi database: menyalin seluruh data identitas ke tabel `customers` (`category = 'regular'`), membuat 3 baris di `customer_documents` (`ktp`, `sim_a`, `work_id`), memperbarui status antrean menjadi `approved`, mencatat `reviewed_by`, `reviewed_at`, dan `approved_customer_id`.
   * **`Tolak Verifikasi` (Merah):**
     * Membuka kolom opsional **Alasan Penolakan** (misal: *"Foto KTP terpotong"*).
     * Mengubah status menjadi `rejected` serta mencatat `reviewed_by` dan `reviewed_at`.
     * Menyediakan opsi tombol lanjutan `Hapus File Dokumen` pada data yang ditolak agar berkas foto yang tidak terpakai tidak memenuhi kapasitas storage Supabase.

---

## 5. Arsitektur Teknis, Skema Database & Keamanan

### 5.1 Arsitektur Terpadu (*Single Backend & Database*)
Portal Verifikasi dan Web Utama menggunakan **satu basis kode Laravel Rust** dan **satu proyek Supabase** yang sama agar integrasi antrean ke tabel `customers` berlangsung instan tanpa sinkronisasi API eksternal:
* **Route Publik:** `GET /verifikasi` (render halaman Jinja) dan `POST /verifikasi` (endpoint *write-only* untuk menerima multipart form + 3 gambar).
* **Route Internal (Super Admin Only):** `GET /verifications`, `GET /verifications/{id}`, `POST /verifications/{id}/approve`, `POST /verifications/{id}/reject`, `DELETE /verifications/{id}/files` — seluruhnya dilindungi Middleware Autentikasi dan Policy `SuperAdmin`.

### 5.2 Skema Database (Supabase PostgreSQL)

#### A. Penambahan Kolom pada Tabel `customers` (Eksisting)
Agar seluruh data hasil *Approve* tersimpan lengkap di tabel utama penyewa, tambahkan kolom berikut pada tabel `customers`:

| Kolom | Tipe Data | Keterangan |
| :--- | :--- | :--- |
| `origin_address` | `TEXT NULLABLE` | Alamat asal sesuai KTP (null untuk rekanan RTR) |
| `current_address` | `TEXT NULLABLE` | Alamat domisili sekarang |
| `residence_status` | `VARCHAR(50) NULLABLE` | `Milik Sendiri`, `Kontrak`, `Kos`, `Ikut Orang Tua / Keluarga` |
| `residence_duration` | `VARCHAR(100) NULLABLE` | Lama menempati alamat sekarang |
| `occupation_type` | `ENUM('worker','student') NULLABLE` | Pekerja atau Mahasiswa |
| `organization_name` | `VARCHAR(150) NULLABLE` | Nama perusahaan / perguruan tinggi |
| `organization_address` | `TEXT NULLABLE` | Alamat perusahaan / perguruan tinggi |
| `emergency_contact_name` | `VARCHAR(120) NULLABLE` | Nama kontak darurat |
| `emergency_contact_address` | `TEXT NULLABLE` | Alamat kontak darurat |
| `emergency_contact_relation` | `VARCHAR(60) NULLABLE` | Hubungan kontak darurat |
| `emergency_contact_phone` | `VARCHAR(30) NULLABLE` | No. HP kontak darurat |
| `instagram_handle` | `VARCHAR(100) NULLABLE` | Akun Instagram |
| `linkedin_url` | `VARCHAR(255) NULLABLE` | Akun/URL LinkedIn |
| `referral_source` | `VARCHAR(100) NULLABLE` | Sumber informasi RAV Car Rental |
| `consent_agreed_at` | `TIMESTAMPTZ NULLABLE` | Waktu penyewa menyetujui penyimpanan data |

#### B. Tabel Baru `customer_verifications` (Staging / Antrean)

| Kolom | Tipe Data | Keterangan |
| :--- | :--- | :--- |
| `id` | `UUID PRIMARY KEY` | ID unik pengajuan |
| `name` | `VARCHAR(120) NOT NULL` | Nama penyewa |
| `phone` | `VARCHAR(30) NOT NULL` | No. HP (sudah dinormalisasi, diindeks) |
| `email` | `VARCHAR(150) NOT NULL` | Email penyewa |
| `origin_address` | `TEXT NOT NULL` | Alamat asal |
| `current_address` | `TEXT NOT NULL` | Alamat sekarang |
| `residence_status` | `VARCHAR(50) NOT NULL` | Status tempat tinggal |
| `residence_duration` | `VARCHAR(100) NOT NULL` | Lama menempati |
| `occupation_type` | `ENUM('worker','student') NOT NULL` | Pekerja atau Mahasiswa |
| `organization_name` | `VARCHAR(150) NOT NULL` | Nama perusahaan / kampus |
| `organization_address` | `TEXT NOT NULL` | Alamat perusahaan / kampus |
| `emergency_contact_name` | `VARCHAR(120) NOT NULL` | Nama kontak darurat |
| `emergency_contact_address` | `TEXT NOT NULL` | Alamat kontak darurat |
| `emergency_contact_relation` | `VARCHAR(60) NOT NULL` | Hubungan kontak darurat |
| `emergency_contact_phone` | `VARCHAR(30) NOT NULL` | No. HP kontak darurat |
| `instagram_handle` | `VARCHAR(100) NULLABLE` | Minimal salah satu terisi (cek di DB `CHECK` constraint) |
| `linkedin_url` | `VARCHAR(255) NULLABLE` | Minimal salah satu terisi |
| `referral_source` | `VARCHAR(100) NOT NULL` | Sumber informasi |
| `ktp_storage_path` | `TEXT NOT NULL` | Path file KTP di bucket `customer-identities` |
| `sim_a_storage_path` | `TEXT NOT NULL` | Path file SIM A di bucket `customer-identities` |
| `work_id_storage_path` | `TEXT NOT NULL` | Path file ID Kerja/KTM di bucket `customer-identities` |
| `planned_unit` | `VARCHAR(120) NOT NULL` | **BARU:** Unit rencana sewa (*freetext*) |
| `planned_start_date` | `DATE NOT NULL` | **BARU:** Tanggal mulai rencana sewa (tanpa jam) |
| `planned_end_date` | `DATE NOT NULL` | **BARU:** Tanggal selesai rencana sewa (`CHECK (planned_end_date >= planned_start_date)`) |
| `planned_usage_area` | `VARCHAR(150) NOT NULL` | **BARU:** Area pemakaian (*freetext*) |
| `consent_agreed` | `BOOLEAN NOT NULL DEFAULT FALSE` | Wajib `TRUE` |
| `consent_agreed_at` | `TIMESTAMPTZ NOT NULL` | Timestamp persetujuan |
| `submitter_ip` | `INET NULLABLE` | IP pengirim untuk jejak audit & anti-spam |
| `status` | `ENUM('pending','approved','rejected') DEFAULT 'pending'` | Status verifikasi |
| `rejection_reason` | `TEXT NULLABLE` | Alasan penolakan dari Super Admin |
| `reviewed_by` | `UUID FK (users.id) NULLABLE` | Super Admin yang memproses |
| `reviewed_at` | `TIMESTAMPTZ NULLABLE` | Waktu diproses |
| `approved_customer_id` | `UUID FK (customers.id) NULLABLE` | Relasi ke record `customers` jika disetujui |
| `submitted_at` | `TIMESTAMPTZ DEFAULT NOW()` | Waktu pengajuan masuk |

### 5.3 Struktur Penyimpanan File (Supabase Storage)
* Semua berkas menggunakan private bucket eksisting **`customer-identities`** (tidak ada URL publik).
* Penamaan path menggunakan UUID acak (tanpa menyertakan nama/NIK di nama file): `pending/{verification_id}/{doc_type}_{uuid}.webp`.
* Saat di-Approve, path tersebut langsung direferensikan ke tabel `customer_documents` (atau dipindahkan ke prefix `verified/{customer_id}/`) agar tidak terjadi duplikasi file.

### 5.4 Keamanan Endpoint Publik
* **Tanpa Akses Supabase Langsung dari Browser:** Browser pelanggan hanya berkomunikasi dengan backend Laravel Rust. Data API publik Supabase tetap dimatikan / dilindungi RLS tanpa policy untuk role `anon`.
* **Rate Limiting & Anti-Bot:** Batasi `POST /verifikasi` maksimal **5 kali per jam per IP**, tambahkan *honeypot field* tersembunyi, dan dukungan opsional Cloudflare Turnstile untuk mencegah spam otomatis.
* **Validasi Berkas Ketat di Server:** Backend memeriksa *MIME type* dan *magic bytes* file gambar (menolak file eksekusi/PDF/SVG yang disamarkan) serta batas ukuran maksimal 5 MB per file.
* **Proteksi CSRF & HTTPS:** Seluruh transmisi data pribadi dan foto identitas wajib berjalan di atas HTTPS (TLS) dengan token CSRF aktif.

---

## 6. Kebutuhan Non-Fungsional (NFR)

* **Mobile-First & Ringan:** Formulir optimal untuk layar HP (360px–430px) hingga desktop, menggunakan *keyboard type* yang sesuai (`tel`, `email`, `date`), ukuran input minimal `16px` untuk mencegah *auto-zoom* iOS, dan indikator progres saat mengunggah 3 foto.
* **Kompresi Otomatis Sisi Klien:** Foto dari kamera HP beresolusi tinggi (4–12 MB) dikompresi otomatis di browser menjadi $\le 800\text{ KB}$ (maks. `1600px`) sebelum dikirim ke server.
* **Konsistensi Zona Waktu:** Seluruh pencatatan `submitted_at`, `consent_agreed_at`, dan `reviewed_at` disimpan sebagai `TIMESTAMPTZ` (UTC) dan ditampilkan ke Super Admin dalam format WIB (`Asia/Jakarta`), sedangkan `planned_start_date` dan `planned_end_date` disimpan sebagai `DATE` murni tanpa konversi zona waktu.
* **Indeks Performa:** Indeks PostgreSQL pada `customer_verifications (status, submitted_at DESC)` untuk daftar antrean dan `customer_verifications (phone)` untuk pengecekan duplikasi instan.
