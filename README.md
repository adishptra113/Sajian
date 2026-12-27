# Sajian Catering — Frontend + Backend (Node.js + MySQL/MariaDB)

Frontend HTML/CSS/JS sekarang terhubung ke database `pemesanan_catering` melalui server Express.
Data pengguna, menu, paket, pesanan, pembayaran, riwayat status, dan pengiriman semuanya tersimpan di MySQL.
Hanya isi **keranjang** yang masih disimpan di browser (localStorage).

## Cara menjalankan
Prasyarat: **Node.js 18+** dan **MySQL/MariaDB** berjalan (mis. XAMPP → Start "MySQL").

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: DB_USER / DB_PASSWORD (XAMPP default: root & kosong), JWT_SECRET, BANK_*
npm run setup               # buat DB, impor dump, sesuaikan tabel, isi menu, buat admin
npm start                   # buka http://localhost:3000
```
> Buka lewat `http://localhost:3000`, **bukan** lewat Live Server / dobel-klik `index.html`, karena API ada di server ini.

`npm run setup` aman dijalankan berulang kali dan tidak menghapus data yang sudah ada.

## Akun
| Peran | Login |
|---|---|
| Admin | nilai `ADMIN_EMAIL` / `ADMIN_PASSWORD` di `.env` (bawaan `admin@sajian.demo` / `Admin123!` — **ganti**) |
| Pelanggan (data dump) | `adi@gmail.com` / `sandi1`, `rasya@gmail.com` / `sandi2`, `rosyhan@gmail.com` / `sandi3` |

Password lama di dump (teks biasa) otomatis di-hash bcrypt oleh `npm run setup`; password login tetap sama.
Daftar sebagai Admin lewat form memerlukan `ADMIN_INVITE_CODE` dari `.env`.

## Struktur
```
public/            frontend (index.html, app.js, styles.css, paket-b.png)
server/index.js    API Express (login, menu, pesanan, pembayaran, admin)
server/db.js       koneksi MySQL (mysql2)
scripts/setup-db.js  impor dump + migrasi skema + seed
database/pemesanan_catering.sql   dump asli
uploads/           foto bukti pembayaran (tidak publik; diakses via /api/bukti/:id)
```

## Pemetaan fitur ke tabel
| Fitur | Tabel |
|---|---|
| Registrasi/login | `pengguna` (+ `pelanggan` untuk peran Pelanggan) |
| Paket A/B | `paket` |
| Menu makanan/minuman | `menu` |
| Checkout | `pesanan`, `detail_pesanan`, `riwayat_status` |
| Pembayaran DP/Lunas + bukti foto | `pembayaran` |
| Ubah status pesanan (admin) | `pesanan`, `riwayat_status`, `pengiriman` (otomatis untuk Siap Dikirim/Dikirim/Selesai) |

Alur status: pesanan baru = `Menunggu DP` → konfirmasi pembayaran pertama = `Dikonfirmasi` → admin mengubah ke `Diproses`, `Siap Dikirim`, `Dikirim`, `Selesai`.

## Perubahan skema oleh `npm run setup`
Dump asli tidak punya tempat untuk beberapa data yang dipakai UI, sehingga ditambahkan (data lama tetap):
- `pesanan`: `penerima`, `no_telepon`, `catatan`
- `menu`: `minimal_pesanan`, `deskripsi`, `gambar`, `ikon`, `warna`
- `paket`: `gambar`, `ikon`, `warna`, `status`; deskripsi Paket A/B disamakan dengan tampilan UI
- `detail_pesanan`: `id_menu` baru dan `id_paket` boleh NULL (satu baris = paket **atau** menu satuan)
- `pembayaran`: `bukti_pembayaran` (nama file foto), `nama_pengirim`; status `Ditolak` ditambahkan ke CHECK
- View `v_rincian_pesanan` diperbarui agar ikut menampilkan menu satuan
- Menu yang sudah pernah dipesan tidak dihapus dari DB saat admin menekan "Hapus"; statusnya jadi `Tidak Tersedia` (bisa diaktifkan lagi).

## Catatan keamanan
- Harga, total, dan nominal DP/pelunasan selalu dihitung ulang di server; role dicek di server pada setiap endpoint admin.
- Sesi memakai cookie `httpOnly` (JWT 7 hari). Isi `JWT_SECRET` dengan string acak panjang. Di produksi pakai HTTPS (`NODE_ENV=production` mengaktifkan cookie `secure`).
- Server hanya mendengarkan `127.0.0.1`. Untuk mengetes dari ponsel di jaringan yang sama, set `HOST=0.0.0.0` di `.env`.
- Ganti password admin bawaan dan `ADMIN_INVITE_CODE` sebelum dipakai sungguhan.

## Rekening pembayaran
Login sebagai Admin → menu **Rekening** untuk mengisi nama bank, nomor rekening, dan nama pemilik.
Isian itu muncul otomatis di halaman pembayaran; pelanggan juga bisa mengisi atau mengubahnya untuk pembayarannya sendiri.

## Tampilan
Beranda, katalog, detail paket, keranjang, panduan, login, pesanan, dan admin memakai gaya sajian-ui awal.
Alur checkout → pembayaran → status pesanan memakai tampilan versi perbaikan.
Gambar hero dan Paket A diambil dari Unsplash (perlu koneksi internet).
