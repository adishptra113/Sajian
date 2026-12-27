/*
 * npm run setup
 * - Membuat database bila belum ada dan mengimpor database/pemesanan_catering.sql bila tabel belum ada
 * - Menambah kolom yang dibutuhkan aplikasi (aman dijalankan berulang kali)
 * - Mengisi data menu, meng-hash password lama, dan membuat akun admin awal
 * Data yang sudah ada TIDAK dihapus.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const DB = process.env.DB_NAME || 'pemesanan_catering';
const cfg = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || ''
};
if (!/^[A-Za-z0-9_]+$/.test(DB)) { console.error('DB_NAME hanya boleh huruf, angka, dan underscore.'); process.exit(1); }

const log = m => console.log('  ' + m);

(async () => {
  const root = await mysql.createConnection({ ...cfg, multipleStatements: true });
  await root.query(`CREATE DATABASE IF NOT EXISTS \`${DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
  await root.query(`USE \`${DB}\``);
  const q = async (sql, p) => (await root.query(sql, p))[0];

  console.log('[1/5] Skema dasar');
  const tbl = await q('SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?', [DB, 'pengguna']);
  if (!tbl.length) {
    const dump = fs.readFileSync(path.join(__dirname, '..', 'database', 'pemesanan_catering.sql'), 'utf8');
    await root.query(dump);
    log('Dump pemesanan_catering.sql berhasil diimpor.');
  } else log('Tabel sudah ada, impor dilewati.');

  const hasCol = async (t, c) => (await q('SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=?', [DB, t, c])).length > 0;
  const addCol = async (t, c, def) => { if (!(await hasCol(t, c))) { await q(`ALTER TABLE \`${t}\` ADD COLUMN \`${c}\` ${def}`); log(`+ ${t}.${c}`); } };
  const hasConstraint = async (t, n) => (await q('SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=? AND TABLE_NAME=? AND CONSTRAINT_NAME=?', [DB, t, n])).length > 0;

  console.log('[2/5] Menyesuaikan tabel');
  // pesanan: data penerima & catatan dari form checkout
  await addCol('pesanan', 'penerima', 'VARCHAR(50) NULL');
  await addCol('pesanan', 'no_telepon', 'VARCHAR(15) NULL');
  await addCol('pesanan', 'catatan', 'VARCHAR(255) NULL');
  // menu: minimum porsi, deskripsi, tampilan
  await addCol('menu', 'minimal_pesanan', 'INT(11) NOT NULL DEFAULT 10');
  await addCol('menu', 'deskripsi', 'VARCHAR(255) NULL');
  await addCol('menu', 'gambar', 'VARCHAR(255) NULL');
  await addCol('menu', 'ikon', 'VARCHAR(8) NULL');
  await addCol('menu', 'warna', 'VARCHAR(9) NULL');
  // paket: tampilan + status (agar bisa dinonaktifkan bila sudah dipakai pesanan)
  await addCol('paket', 'gambar', 'VARCHAR(255) NULL');
  await addCol('paket', 'ikon', 'VARCHAR(8) NULL');
  await addCol('paket', 'warna', 'VARCHAR(9) NULL');
  await addCol('paket', 'status', "VARCHAR(15) NOT NULL DEFAULT 'Tersedia'");
  if (!(await hasConstraint('paket', 'ck_paket_status'))) {
    await q("ALTER TABLE paket ADD CONSTRAINT ck_paket_status CHECK (status IN ('Tersedia','Tidak Tersedia'))");
    log('+ paket.ck_paket_status');
  }
  // detail_pesanan: satu baris bisa berisi paket ATAU menu satuan
  const col = await q("SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='detail_pesanan' AND COLUMN_NAME='id_paket'", [DB]);
  if (col[0] && col[0].IS_NULLABLE === 'NO') { await q('ALTER TABLE detail_pesanan MODIFY id_paket VARCHAR(10) NULL'); log('detail_pesanan.id_paket -> NULL'); }
  if (!(await hasCol('detail_pesanan', 'id_menu'))) {
    await q('ALTER TABLE detail_pesanan ADD COLUMN id_menu VARCHAR(10) NULL, ADD KEY id_menu (id_menu), ADD CONSTRAINT detail_pesanan_ibfk_3 FOREIGN KEY (id_menu) REFERENCES menu (id_menu)');
    log('+ detail_pesanan.id_menu');
  }
  if (!(await hasConstraint('detail_pesanan', 'ck_detail_item'))) {
    await q('ALTER TABLE detail_pesanan ADD CONSTRAINT ck_detail_item CHECK ((id_paket IS NOT NULL AND id_menu IS NULL) OR (id_paket IS NULL AND id_menu IS NOT NULL))');
    log('+ detail_pesanan.ck_detail_item');
  }
  // pembayaran: bukti foto, nama pengirim, status "Ditolak"
  await addCol('pembayaran', 'bukti_pembayaran', 'VARCHAR(100) NULL');
  await addCol('pembayaran', 'nama_pengirim', 'VARCHAR(50) NULL');
  const ck = await q("SELECT CHECK_CLAUSE FROM information_schema.CHECK_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=? AND CONSTRAINT_NAME='ck_pembayaran_status'", [DB]);
  if (!ck.length || !/Ditolak/.test(ck[0].CHECK_CLAUSE)) {
    if (ck.length) await q('ALTER TABLE pembayaran DROP CONSTRAINT ck_pembayaran_status');
    await q("ALTER TABLE pembayaran ADD CONSTRAINT ck_pembayaran_status CHECK (status_pembayaran IN ('Menunggu','Dibayar','Lunas','Ditolak'))");
    log('pembayaran.ck_pembayaran_status + Ditolak');
  }

  // View rincian: sertakan baris menu satuan (view asli hanya meng-join tabel paket)
  await q(`CREATE OR REPLACE VIEW v_rincian_pesanan AS
    SELECT ps.id_pesanan AS id_pesanan, pg.nama AS nama_pelanggan, ps.nama_acara AS nama_acara,
           COALESCE(pk.nama_paket, mn.nama_menu) AS nama_paket, dp.jumlah AS jumlah, dp.subtotal AS subtotal, ps.status_pesanan AS status_pesanan
    FROM pesanan ps
    JOIN pelanggan pl ON pl.id_pelanggan = ps.id_pelanggan
    JOIN pengguna pg ON pg.id_pengguna = pl.id_pengguna
    JOIN detail_pesanan dp ON dp.id_pesanan = ps.id_pesanan
    LEFT JOIN paket pk ON pk.id_paket = dp.id_paket
    LEFT JOIN menu mn ON mn.id_menu = dp.id_menu`);
  log('View v_rincian_pesanan diperbarui (paket + menu satuan).');

  console.log('[3/5] Data paket & menu');
  const firstRun = (await q('SELECT COUNT(*) n FROM paket WHERE ikon IS NULL'))[0].n > 0;
  if (firstRun) {
    await q("UPDATE paket SET ikon='🍱', warna='#e8efe3', deskripsi='Nasi putih, ayam goreng berbumbu, tumis sayuran, sambal, dan es teh.' WHERE id_paket='PK001'");
    await q("UPDATE paket SET ikon='🍛', warna='#f3ead6', gambar='paket-b.png', deskripsi='Nasi kuning, ayam goreng, sate berbumbu, snack/gorengan, sayuran, sambal, dan minuman cola.' WHERE id_paket='PK002'");
    log('Deskripsi & tampilan Paket A/B disesuaikan dengan UI.');
  }
  const menuCount = (await q('SELECT COUNT(*) n FROM menu'))[0].n;
  if (!menuCount) {
    const M = [
      ['Soto Ayam', 'makanan', 18000, 10, 'Soto ayam kuah kuning dengan suwiran ayam, telur, dan bihun.', '🍲', '#f6eccf'],
      ['Rendang Sapi', 'makanan', 32000, 10, 'Rendang sapi empuk berbumbu rempah, disajikan dengan nasi.', '🥘', '#efd9cf'],
      ['Ayam Bakar Madu', 'makanan', 26000, 10, 'Ayam bakar bumbu madu dengan lalapan dan sambal terasi.', '🍗', '#f5dfc6'],
      ['Sate Ayam (10 tusuk)', 'makanan', 22000, 10, 'Sate ayam bumbu kacang dengan lontong.', '🍢', '#f0dcc8'],
      ['Gado-gado', 'makanan', 16000, 10, 'Sayuran rebus, tahu, tempe, telur, dan saus kacang.', '🥗', '#dcebd5'],
      ['Nasi Liwet Komplit', 'makanan', 28000, 10, 'Nasi liwet gurih, ayam suwir, teri, tahu, dan lalap.', '🍚', '#f1ecd7'],
      ['Lumpia Semarang', 'makanan', 8000, 20, 'Lumpia isi rebung dan ayam, digoreng renyah (per buah).', '🥟', '#f2e2c9'],
      ['Risoles Mayones', 'makanan', 7000, 20, 'Risoles isi sayur, telur, dan mayones (per buah).', '🌯', '#f3e5cf'],
      ['Kue Lapis Legit', 'makanan', 6000, 20, 'Kue lapis manis lembut (per potong).', '🍰', '#efddd4'],
      ['Es Teh Manis', 'minuman', 5000, 20, 'Teh manis dingin segar.', '🧋', '#e9dfc7'],
      ['Es Jeruk', 'minuman', 7000, 20, 'Perasan jeruk segar dengan es.', '🍊', '#fbe3c2'],
      ['Kopi Susu Dingin', 'minuman', 12000, 20, 'Kopi susu gula aren dalam gelas saji.', '☕', '#e6d5c6'],
      ['Jus Alpukat', 'minuman', 14000, 20, 'Jus alpukat kental dengan cokelat.', '🥑', '#dfeccd'],
      ['Air Mineral 600ml', 'minuman', 4000, 20, 'Air mineral kemasan botol.', '💧', '#d9eaf3'],
      ['Wedang Jahe', 'minuman', 6000, 20, 'Minuman jahe hangat, cocok untuk acara pagi.', '🍵', '#f1e4c8']
    ];
    for (let i = 0; i < M.length; i++) {
      const m = M[i];
      await q('INSERT INTO menu (id_menu,nama_menu,harga,kategori,status,minimal_pesanan,deskripsi,ikon,warna) VALUES (?,?,?,?,?,?,?,?,?)',
        ['M' + String(i + 1).padStart(3, '0'), m[0], m[2], m[1], 'Tersedia', m[3], m[4], m[5], m[6]]);
    }
    log(`${M.length} menu ditambahkan.`);
  } else log('Tabel menu sudah berisi data, dilewati.');

  console.log('[4/5] Keamanan password');
  const plain = await q("SELECT id_pengguna, kata_sandi FROM pengguna WHERE kata_sandi NOT LIKE '$2%'");
  for (const u of plain) await q('UPDATE pengguna SET kata_sandi=? WHERE id_pengguna=?', [await bcrypt.hash(u.kata_sandi, 10), u.id_pengguna]);
  log(plain.length ? `${plain.length} password teks-biasa di-hash (bcrypt). Password login tetap sama.` : 'Semua password sudah ter-hash.');

  console.log('[5/5] Akun admin');
  const aEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(), aPass = process.env.ADMIN_PASSWORD || '';
  if (!aEmail || !aPass) log('ADMIN_EMAIL/ADMIN_PASSWORD kosong di .env — pembuatan admin dilewati.');
  else if ((await q('SELECT 1 FROM pengguna WHERE email=?', [aEmail])).length) log(`Akun ${aEmail} sudah ada.`);
  else {
    const m = (await q("SELECT MAX(CAST(SUBSTRING(id_pengguna,2) AS UNSIGNED)) m FROM pengguna WHERE id_pengguna LIKE 'U%'"))[0].m || 0;
    const id = 'U' + String(m + 1).padStart(3, '0');
    await q('INSERT INTO pengguna (id_pengguna,nama,email,kata_sandi,no_hp,peran) VALUES (?,?,?,?,?,?)',
      [id, process.env.ADMIN_NAME || 'Admin Sajian', aEmail, await bcrypt.hash(aPass, 10), '080000000000', 'Admin']);
    log(`Admin dibuat: ${aEmail} (${id}). Segera ganti password default untuk penggunaan nyata.`);
  }

  await root.end();
  console.log('\nSelesai. Jalankan: npm start');
})().catch(e => { console.error('\nSetup gagal:', e.message); process.exit(1); });
