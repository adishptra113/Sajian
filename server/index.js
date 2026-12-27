require('dotenv').config();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const pool = require('./db');

const ROOT = path.join(__dirname, '..');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

let SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.startsWith('ganti-dengan')) {
  SECRET = crypto.randomBytes(48).toString('hex');
  console.warn('PERINGATAN: JWT_SECRET belum diisi di .env. Memakai kunci acak sementara (semua sesi login hilang saat server restart).');
}

/* ---------- Util ---------- */
const ROLE = { Pelanggan: 'customer', Admin: 'admin', Staf: 'staff' };
const httpErr = (status, message) => Object.assign(new Error(message), { status });
const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max + 1) : '');
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
const today = () => new Date().toLocaleDateString('sv-SE');
const METHOD = { qris: 'QRIS', transfer: 'Transfer', cash: 'Cash' };
const METHOD_REV = { QRIS: 'qris', Transfer: 'transfer', Cash: 'cash' };
const ORDER_STATUS = ['Menunggu Konfirmasi', 'Menunggu DP', 'Dikonfirmasi', 'Diproses', 'Siap Dikirim', 'Dikirim', 'Selesai', 'Dibatalkan'];

async function maxNum(c, table, col, prefix) {
  const [[r]] = await c.query(`SELECT MAX(CAST(SUBSTRING(\`${col}\`, ?) AS UNSIGNED)) AS m FROM \`${table}\` WHERE \`${col}\` REGEXP ?`,
    [prefix.length + 1, '^' + prefix + '[0-9]+$']);
  return r.m || 0;
}
const fmtId = (prefix, n, w = 3) => prefix + String(n).padStart(w, '0');
const nextId = async (c, table, col, prefix, w = 3) => fmtId(prefix, (await maxNum(c, table, col, prefix)) + 1, w);

// Transaksi dengan retry bila dua permintaan menghasilkan ID yang sama.
async function tx(fn) {
  for (let i = 0; ; i++) {
    const c = await pool.getConnection();
    try {
      await c.beginTransaction();
      const r = await fn(c);
      await c.commit();
      return r;
    } catch (e) {
      try { await c.rollback(); } catch (_) { /* abaikan */ }
      if (e.code === 'ER_DUP_ENTRY' && /PRIMARY/.test(e.sqlMessage || '') && i < 3) continue;
      throw e;
    } finally { c.release(); }
  }
}

// Batas percobaan login/registrasi per IP (in-memory, cukup untuk satu instance).
const hits = new Map();
const limiter = (req, res, next) => {
  const k = req.ip, now = Date.now(), w = 15 * 60 * 1000;
  const a = (hits.get(k) || []).filter(t => now - t < w);
  if (a.length >= 20) return res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi dalam beberapa menit.' });
  a.push(now); hits.set(k, a); next();
};
setInterval(() => { const now = Date.now(); for (const [k, a] of hits) if (!a.some(t => now - t < 900000)) hits.delete(k); }, 600000).unref();

/* ---------- App & autentikasi ---------- */
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
  next();
});
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

app.use('/api', h(async (req, res, next) => {
  const t = req.cookies.sj_token;
  if (t) {
    try {
      const { uid } = jwt.verify(t, SECRET);
      const [[u]] = await pool.query(
        'SELECT pg.id_pengguna, pg.nama, pg.email, pg.peran, pl.id_pelanggan FROM pengguna pg LEFT JOIN pelanggan pl ON pl.id_pengguna = pg.id_pengguna WHERE pg.id_pengguna = ?', [uid]);
      if (u) req.user = { id: u.id_pengguna, name: u.nama, email: u.email, role: ROLE[u.peran] || 'customer', cid: u.id_pelanggan };
    } catch (e) { /* token tidak valid/kedaluwarsa → anggap belum login */ }
  }
  next();
}));
const need = (...roles) => (req, res, next) =>
  !req.user ? res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' })
    : roles.length && !roles.includes(req.user.role) ? res.status(403).json({ error: 'Akses ditolak.' }) : next();
const publicUser = u => (u ? { name: u.name, email: u.email, role: u.role } : null);
const setCookie = (res, uid) => res.cookie('sj_token', jwt.sign({ uid }, SECRET, { expiresIn: '7d' }),
  { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 864e5 });

async function checkPassword(u, plain) {
  const s = u.kata_sandi;
  if (s.startsWith('$2')) return bcrypt.compare(plain, s);
  // Data lama berupa teks biasa: cocokkan lalu upgrade otomatis ke bcrypt.
  const a = Buffer.from(s), b = Buffer.from(plain);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (ok) await pool.query('UPDATE pengguna SET kata_sandi=? WHERE id_pengguna=?', [await bcrypt.hash(plain, 10), u.id_pengguna]);
  return ok;
}

// Rekening tujuan: diisi admin lewat dashboard (tabel pengaturan); .env hanya cadangan.
const BANK_KEYS = ['bank_nama', 'bank_no', 'bank_an'];
async function getBank() {
  const [rows] = await pool.query('SELECT kunci, nilai FROM pengaturan WHERE kunci IN (?)', [BANK_KEYS]);
  const db = Object.fromEntries(rows.map(r => [r.kunci, r.nilai]));
  const env = k => { const v = process.env[k] || ''; return v.startsWith('[') ? '' : v; };
  return { nama: db.bank_nama || env('BANK_NAMA'), no: db.bank_no || env('BANK_NO'), an: db.bank_an || env('BANK_AN') };
}
app.get('/api/config', h(async (req, res) => res.json({ bank: await getBank() })));
app.put('/api/admin/rekening', need('admin'), h(async (req, res) => {
  const b = req.body || {}, nama = str(b.nama, 50), no = str(b.no, 30), an = str(b.an, 50);
  if (!nama || nama.length > 50) throw httpErr(400, 'Nama bank wajib diisi (maks. 50 karakter).');
  if (!/^[0-9][0-9 .\-]{3,29}$/.test(no)) throw httpErr(400, 'Nomor rekening harus berupa angka (4–30 karakter).');
  if (!an || an.length > 50) throw httpErr(400, 'Nama pemilik wajib diisi (maks. 50 karakter).');
  await pool.query('INSERT INTO pengaturan (kunci,nilai) VALUES ? ON DUPLICATE KEY UPDATE nilai=VALUES(nilai)',
    [[['bank_nama', nama], ['bank_no', no], ['bank_an', an]]]);
  res.json({ bank: { nama, no, an } });
}));
app.get('/api/me', (req, res) => res.json({ user: publicUser(req.user) }));

app.post('/api/login', limiter, h(async (req, res) => {
  const email = str(req.body.email, 50).toLowerCase(), pw = typeof req.body.password === 'string' ? req.body.password : '';
  const [[u]] = await pool.query('SELECT * FROM pengguna WHERE email = ?', [email]);
  if (!u || !(await checkPassword(u, pw))) throw httpErr(401, 'Email atau password salah.');
  if ((ROLE[u.peran] || 'customer') !== req.body.role) throw httpErr(403, 'Peran tidak sesuai dengan akun ini.');
  setCookie(res, u.id_pengguna);
  res.json({ user: { name: u.nama, email: u.email, role: ROLE[u.peran] } });
}));

app.post('/api/register', limiter, h(async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 50), email = str(b.email, 50).toLowerCase(), phone = str(b.phone, 15), address = str(b.address, 100);
  const pw = typeof b.password === 'string' ? b.password : '', role = b.role === 'admin' ? 'admin' : 'customer';
  if (name.length < 2 || name.length > 50) throw httpErr(400, 'Nama 2–50 karakter.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 50) throw httpErr(400, 'Format email tidak valid.');
  if (!/^[0-9+\-\s]{8,15}$/.test(phone)) throw httpErr(400, 'Nomor HP tidak valid (8–15 digit).');
  if (pw.length < 6) throw httpErr(400, 'Password minimal 6 karakter.');
  if (pw.length > 72) throw httpErr(400, 'Password maksimal 72 karakter.');
  if (address.length > 100) throw httpErr(400, 'Alamat maksimal 100 karakter.');
  if (role === 'admin') {
    const code = process.env.ADMIN_INVITE_CODE;
    if (!code || b.invite !== code) throw httpErr(403, 'Kode undangan admin salah.');
  }
  const hash = await bcrypt.hash(pw, 10);
  let uid;
  try {
    uid = await tx(async c => {
      const id = await nextId(c, 'pengguna', 'id_pengguna', 'U');
      await c.query('INSERT INTO pengguna (id_pengguna,nama,email,kata_sandi,no_hp,peran) VALUES (?,?,?,?,?,?)',
        [id, name, email, hash, phone, role === 'admin' ? 'Admin' : 'Pelanggan']);
      if (role === 'customer') await c.query('INSERT INTO pelanggan (id_pelanggan,id_pengguna,alamat) VALUES (?,?,?)',
        [await nextId(c, 'pelanggan', 'id_pelanggan', 'C'), id, address || null]);
      return id;
    });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw httpErr(409, 'Email sudah terdaftar.');
    throw e;
  }
  setCookie(res, uid);
  res.status(201).json({ user: { name, email, role } });
}));

app.post('/api/logout', (req, res) => { res.clearCookie('sj_token'); res.json({ ok: true }); });

/* ---------- Menu & paket ---------- */
const ITEM_SQL = {
  paket: "SELECT id_paket AS id, nama_paket AS name, 'paket' AS cat, harga AS price, minimal_pesanan AS min, deskripsi AS description, gambar AS img, ikon, warna, status FROM paket",
  menu: 'SELECT id_menu AS id, nama_menu AS name, kategori AS cat, harga AS price, minimal_pesanan AS min, deskripsi AS description, gambar AS img, ikon, warna, status FROM menu'
};
const tblOf = id => (/^PK/.test(id) ? { t: 'paket', pk: 'id_paket', nm: 'nama_paket' } : { t: 'menu', pk: 'id_menu', nm: 'nama_menu' });

app.get('/api/items', h(async (req, res) => {
  const [p] = await pool.query(ITEM_SQL.paket + ' ORDER BY id_paket');
  const [m] = await pool.query(ITEM_SQL.menu + ' ORDER BY id_menu');
  res.json([...p, ...m]);
}));

app.post('/api/admin/items', need('admin'), h(async (req, res) => {
  const b = req.body || {}, cat = b.cat, name = str(b.name, 50), price = Math.round(Number(b.price)), min = Math.round(Number(b.min)) || 10;
  const desc = str(b.desc, 255) || null;
  if (!['paket', 'makanan', 'minuman'].includes(cat)) throw httpErr(400, 'Kategori tidak valid.');
  if (!name || name.length > (cat === 'paket' ? 30 : 50)) throw httpErr(400, `Nama wajib diisi (maks. ${cat === 'paket' ? 30 : 50} karakter).`);
  if (!(price > 0 && price < 1e9)) throw httpErr(400, 'Harga tidak valid.');
  if (!(min >= 1 && min <= 10000)) throw httpErr(400, 'Minimum porsi tidak valid.');
  const id = await tx(async c => {
    if (cat === 'paket') {
      const id = await nextId(c, 'paket', 'id_paket', 'PK');
      await c.query('INSERT INTO paket (id_paket,nama_paket,harga,minimal_pesanan,deskripsi) VALUES (?,?,?,?,?)', [id, name, price, min, desc]);
      return id;
    }
    const id = await nextId(c, 'menu', 'id_menu', 'M');
    await c.query("INSERT INTO menu (id_menu,nama_menu,harga,kategori,status,minimal_pesanan,deskripsi) VALUES (?,?,?,?,'Tersedia',?,?)", [id, name, price, cat, min, desc]);
    return id;
  });
  res.status(201).json({ id });
}));

app.patch('/api/admin/items/:id', need('admin'), h(async (req, res) => {
  const { t, pk } = tblOf(req.params.id), sets = [], vals = [];
  if (req.body.price !== undefined) {
    const p = Math.round(Number(req.body.price));
    if (!(p > 0 && p < 1e9)) throw httpErr(400, 'Harga tidak valid.');
    sets.push('harga=?'); vals.push(p);
  }
  if (req.body.status !== undefined) {
    if (!['Tersedia', 'Tidak Tersedia'].includes(req.body.status)) throw httpErr(400, 'Status tidak valid.');
    sets.push('status=?'); vals.push(req.body.status);
  }
  if (!sets.length) throw httpErr(400, 'Tidak ada perubahan.');
  const [r] = await pool.query(`UPDATE \`${t}\` SET ${sets.join(',')} WHERE \`${pk}\`=?`, [...vals, req.params.id]);
  if (!r.affectedRows) throw httpErr(404, 'Menu tidak ditemukan.');
  res.json({ ok: true });
}));

app.delete('/api/admin/items/:id', need('admin'), h(async (req, res) => {
  const { t, pk } = tblOf(req.params.id);
  try {
    const [r] = await pool.query(`DELETE FROM \`${t}\` WHERE \`${pk}\`=?`, [req.params.id]);
    if (!r.affectedRows) throw httpErr(404, 'Menu tidak ditemukan.');
    res.json({ ok: true, soft: false });
  } catch (e) {
    // Sudah dipakai pada pesanan/paket → jangan hapus riwayat, cukup nonaktifkan.
    if (e.code === 'ER_ROW_IS_REFERENCED_2' || e.errno === 1451) {
      await pool.query(`UPDATE \`${t}\` SET status='Tidak Tersedia' WHERE \`${pk}\`=?`, [req.params.id]);
      return res.json({ ok: true, soft: true });
    }
    throw e;
  }
}));

/* ---------- Pesanan ---------- */
async function loadOrders(where, params) {
  const [rows] = await pool.query(
    `SELECT ps.*, pg.nama, pg.email, pg.no_hp FROM pesanan ps
     JOIN pelanggan pl ON pl.id_pelanggan = ps.id_pelanggan JOIN pengguna pg ON pg.id_pengguna = pl.id_pengguna
     ${where} ORDER BY CHAR_LENGTH(ps.id_pesanan), ps.id_pesanan`, params);
  if (!rows.length) return [];
  const ids = rows.map(r => r.id_pesanan);
  const [lines] = await pool.query(
    `SELECT dp.id_pesanan, COALESCE(dp.id_menu, dp.id_paket) AS id, COALESCE(m.nama_menu, pk.nama_paket) AS name, dp.harga_satuan AS price, dp.jumlah AS qty
     FROM detail_pesanan dp LEFT JOIN menu m ON m.id_menu = dp.id_menu LEFT JOIN paket pk ON pk.id_paket = dp.id_paket
     WHERE dp.id_pesanan IN (?) ORDER BY CHAR_LENGTH(dp.id_detail_pesanan), dp.id_detail_pesanan`, [ids]);
  const [pays] = await pool.query('SELECT * FROM pembayaran WHERE id_pesanan IN (?) ORDER BY CHAR_LENGTH(id_pembayaran), id_pembayaran', [ids]);
  return rows.map(o => {
    const P = pays.filter(p => p.id_pesanan === o.id_pesanan);
    const hasDP = P.some(p => p.jenis_pembayaran === 'DP' && p.status_pembayaran !== 'Ditolak');
    return {
      id: o.id_pesanan, user: o.email, name: o.nama,
      recipient: o.penerima || o.nama, phone: o.no_telepon || o.no_hp, address: o.alamat_pengiriman,
      date: o.tanggal_acara, orderDate: o.tanggal_pesan, event: o.nama_acara, note: o.catatan,
      total: o.total_biaya, status: o.status_pesanan,
      lines: lines.filter(l => l.id_pesanan === o.id_pesanan).map(({ id, name, price, qty }) => ({ id, name, price, qty })),
      payments: P.map(p => ({
        id: p.id_pembayaran,
        kind: p.jenis_pembayaran === 'DP' ? 'dp' : hasDP ? 'rest' : 'full',
        method: METHOD_REV[p.metode_pembayaran] || 'cash',
        amount: p.jumlah_bayar,
        proof: p.bukti_pembayaran ? '/api/bukti/' + p.id_pembayaran : null,
        sender: p.nama_pengirim || '', bank: p.bank_nama ? { nama: p.bank_nama, no: p.bank_no, an: p.bank_an } : null, date: p.tanggal_pembayaran,
        status: p.status_pembayaran === 'Menunggu' ? 'waiting' : p.status_pembayaran === 'Ditolak' ? 'rejected' : 'confirmed'
      }))
    };
  });
}

app.get('/api/pesanan', need('customer', 'admin', 'staff'), h(async (req, res) => {
  const mine = req.user.role === 'customer';
  res.json({ orders: mine ? await loadOrders('WHERE pl.id_pengguna = ?', [req.user.id]) : await loadOrders('', []) });
}));

app.post('/api/pesanan', need('customer'), h(async (req, res) => {
  const b = req.body || {};
  const recipient = str(b.recipient, 50), phone = str(b.phone, 15), address = str(b.address, 100), event = str(b.event, 50) || null, note = str(b.note, 255) || null;
  if (recipient.length < 2 || recipient.length > 50) throw httpErr(400, 'Nama penerima 2–50 karakter.');
  if (!/^[0-9+\-\s]{8,15}$/.test(phone)) throw httpErr(400, 'Nomor telepon tidak valid.');
  if (!isDate(b.date) || b.date < today()) throw httpErr(400, 'Tanggal acara tidak valid (tidak boleh sebelum hari ini).');
  if (address.length < 5 || address.length > 100) throw httpErr(400, 'Alamat pengiriman 5–100 karakter.');
  if (event && event.length > 50) throw httpErr(400, 'Nama acara maksimal 50 karakter.');
  if (note && note.length > 255) throw httpErr(400, 'Catatan maksimal 255 karakter.');
  if (!req.user.cid) throw httpErr(403, 'Akun ini tidak memiliki profil pelanggan.');
  if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 50) throw httpErr(400, 'Keranjang kosong.');

  const want = new Map();
  for (const l of b.lines) {
    const q = Number(l && l.qty);
    if (!l || typeof l.id !== 'string' || !Number.isInteger(q) || q < 1 || q > 10000) throw httpErr(400, 'Jumlah item tidak valid.');
    want.set(l.id, (want.get(l.id) || 0) + q);
  }
  const ids = [...want.keys()];
  const [pk] = await pool.query(ITEM_SQL.paket + ' WHERE id_paket IN (?)', [ids]);
  const [mn] = await pool.query(ITEM_SQL.menu + ' WHERE id_menu IN (?)', [ids]);
  const found = [...pk.map(x => ({ ...x, kind: 'paket' })), ...mn.map(x => ({ ...x, kind: 'menu' }))];
  let total = 0;
  const rows = ids.map(id => {
    const it = found.find(x => x.id === id), qty = want.get(id);
    if (!it || it.status !== 'Tersedia') throw httpErr(400, 'Ada menu yang tidak tersedia lagi. Perbarui keranjang Anda.');
    if (qty < it.min) throw httpErr(400, `Minimal ${it.min} porsi untuk ${it.name}.`);
    total += it.price * qty;
    return { it, qty };
  });

  const id = await tx(async c => {
    const id = await nextId(c, 'pesanan', 'id_pesanan', 'P');
    await c.query(
      `INSERT INTO pesanan (id_pesanan,id_pelanggan,tanggal_pesan,tanggal_acara,nama_acara,alamat_pengiriman,total_biaya,status_pesanan,penerima,no_telepon,catatan)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [id, req.user.cid, today(), b.date, event, address, total, 'Menunggu DP', recipient, phone, note]);
    let n = await maxNum(c, 'detail_pesanan', 'id_detail_pesanan', 'DP');
    for (const { it, qty } of rows) {
      await c.query('INSERT INTO detail_pesanan (id_detail_pesanan,id_pesanan,id_paket,id_menu,jumlah,harga_satuan,subtotal) VALUES (?,?,?,?,?,?,?)',
        [fmtId('DP', ++n), id, it.kind === 'paket' ? it.id : null, it.kind === 'menu' ? it.id : null, qty, it.price, it.price * qty]);
    }
    await logStatus(c, id, req.user.id, 'Menunggu DP');
    return id;
  });
  res.status(201).json({ id, total });
}));

async function logStatus(c, orderId, userId, status) {
  await c.query('INSERT INTO riwayat_status (id_riwayat,id_pesanan,diubah_oleh,status,waktu_perubahan) VALUES (?,?,?,?,NOW())',
    [await nextId(c, 'riwayat_status', 'id_riwayat', 'RS'), orderId, userId, status]);
}

app.patch('/api/admin/pesanan/:id/status', need('admin'), h(async (req, res) => {
  const status = req.body.status;
  if (!ORDER_STATUS.includes(status)) throw httpErr(400, 'Status tidak valid.');
  await tx(async c => {
    const [[o]] = await c.query('SELECT status_pesanan FROM pesanan WHERE id_pesanan=? FOR UPDATE', [req.params.id]);
    if (!o) throw httpErr(404, 'Pesanan tidak ditemukan.');
    if (o.status_pesanan === status) return;
    await c.query('UPDATE pesanan SET status_pesanan=? WHERE id_pesanan=?', [status, req.params.id]);
    await logStatus(c, req.params.id, req.user.id, status);
    // Sinkronkan tabel pengiriman
    const ship = { 'Siap Dikirim': 'Belum Dikirim', 'Dikirim': 'Dalam Perjalanan', 'Selesai': 'Sudah Diterima' }[status];
    if (ship) {
      const [[s]] = await c.query('SELECT id_pengiriman, tanggal_pengiriman FROM pengiriman WHERE id_pesanan=?', [req.params.id]);
      const date = status === 'Siap Dikirim' ? null : (s && s.tanggal_pengiriman) || today();
      if (s) await c.query('UPDATE pengiriman SET status_pengiriman=?, tanggal_pengiriman=?, id_pengguna=? WHERE id_pengiriman=?', [ship, date, req.user.id, s.id_pengiriman]);
      else await c.query('INSERT INTO pengiriman (id_pengiriman,id_pesanan,id_pengguna,tanggal_pengiriman,status_pengiriman) VALUES (?,?,?,?,?)',
        [await nextId(c, 'pengiriman', 'id_pengiriman', 'PG'), req.params.id, req.user.id, date, ship]);
    }
  });
  res.json({ ok: true });
}));

/* ---------- Pembayaran ---------- */
function saveProof(dataUrl) {
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(typeof dataUrl === 'string' ? dataUrl : '');
  if (!m) throw httpErr(400, 'Format foto tidak valid (gunakan JPG/PNG).');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 3 * 1024 * 1024) throw httpErr(400, 'Foto terlalu besar (maks. 3 MB).');
  const okMagic = m[1] === 'jpeg' ? buf.slice(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) : buf.slice(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  if (!okMagic) throw httpErr(400, 'Isi file bukan gambar yang valid.');
  const name = crypto.randomBytes(16).toString('hex') + (m[1] === 'jpeg' ? '.jpg' : '.png');
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return name;
}

app.post('/api/pesanan/:id/pembayaran', need('customer'), h(async (req, res) => {
  const b = req.body || {}, sender = str(b.sender, 50), method = METHOD[b.method];
  if (!method) throw httpErr(400, 'Metode pembayaran tidak valid.');
  if (!sender || sender.length > 50) throw httpErr(400, 'Isi nama pengirim (maks. 50 karakter).');
  if (!isDate(b.date)) throw httpErr(400, 'Tanggal pembayaran tidak valid.');
  const bank = str(b.bank, 50), bankNo = str(b.bankNo, 30), bankAn = str(b.bankAn, 50);
  if (!bank || bank.length > 50) throw httpErr(400, 'Isi nama bank (maks. 50 karakter).');
  if (!/^[0-9][0-9 .\-]{3,29}$/.test(bankNo)) throw httpErr(400, 'Nomor rekening harus berupa angka (4–30 karakter).');
  if (!bankAn || bankAn.length > 50) throw httpErr(400, 'Isi atas nama rekening (maks. 50 karakter).');
  if (b.kind !== 'dp' && b.kind !== 'full') throw httpErr(400, 'Jenis pembayaran tidak valid.');
  const proofFile = method === 'Cash' ? null : saveProof(b.proof);
  try {
    const id = await tx(async c => {
      const [[o]] = await c.query(
        `SELECT ps.id_pesanan, ps.total_biaya, ps.status_pesanan FROM pesanan ps JOIN pelanggan pl ON pl.id_pelanggan=ps.id_pelanggan
         WHERE ps.id_pesanan=? AND pl.id_pengguna=? FOR UPDATE`, [req.params.id, req.user.id]);
      if (!o) throw httpErr(404, 'Pesanan tidak ditemukan.');
      if (o.status_pesanan === 'Dibatalkan') throw httpErr(409, 'Pesanan ini sudah dibatalkan.');
      const [pays] = await c.query('SELECT jumlah_bayar, status_pembayaran FROM pembayaran WHERE id_pesanan=?', [o.id_pesanan]);
      const paid = pays.filter(p => ['Dibayar', 'Lunas'].includes(p.status_pembayaran)).reduce((a, p) => a + p.jumlah_bayar, 0);
      if (pays.some(p => p.status_pembayaran === 'Menunggu')) throw httpErr(409, 'Masih ada pembayaran yang menunggu konfirmasi admin.');
      const rem = o.total_biaya - paid;
      if (rem <= 0) throw httpErr(409, 'Pesanan ini sudah lunas.');
      // Nominal ditentukan server, bukan dari klien.
      const jenis = paid === 0 && b.kind === 'dp' ? 'DP' : 'Pelunasan';
      const amount = jenis === 'DP' ? Math.ceil(o.total_biaya / 2) : rem;
      const id = await nextId(c, 'pembayaran', 'id_pembayaran', 'PB');
      await c.query(
        `INSERT INTO pembayaran (id_pembayaran,id_pesanan,tanggal_pembayaran,jumlah_bayar,jenis_pembayaran,metode_pembayaran,status_pembayaran,bukti_pembayaran,nama_pengirim,bank_nama,bank_no,bank_an)
         VALUES (?,?,?,?,?,?,'Menunggu',?,?,?,?,?)`, [id, o.id_pesanan, b.date, amount, jenis, method, proofFile, sender, bank, bankNo, bankAn]);
      return id;
    });
    res.status(201).json({ id });
  } catch (e) {
    if (proofFile) fs.unlink(path.join(UPLOAD_DIR, proofFile), () => {});
    throw e;
  }
}));

app.patch('/api/admin/pembayaran/:id', need('admin'), h(async (req, res) => {
  const st = req.body.status;
  if (st !== 'confirmed' && st !== 'rejected') throw httpErr(400, 'Status tidak valid.');
  await tx(async c => {
    const [[p]] = await c.query('SELECT * FROM pembayaran WHERE id_pembayaran=? FOR UPDATE', [req.params.id]);
    if (!p) throw httpErr(404, 'Pembayaran tidak ditemukan.');
    if (p.status_pembayaran !== 'Menunggu') throw httpErr(409, 'Pembayaran ini sudah diproses.');
    const next = st === 'rejected' ? 'Ditolak' : p.jenis_pembayaran === 'DP' ? 'Dibayar' : 'Lunas';
    await c.query('UPDATE pembayaran SET status_pembayaran=? WHERE id_pembayaran=?', [next, p.id_pembayaran]);
    if (st === 'confirmed') {
      const [[o]] = await c.query('SELECT status_pesanan FROM pesanan WHERE id_pesanan=? FOR UPDATE', [p.id_pesanan]);
      if (['Menunggu DP', 'Menunggu Konfirmasi'].includes(o.status_pesanan)) {
        await c.query("UPDATE pesanan SET status_pesanan='Dikonfirmasi' WHERE id_pesanan=?", [p.id_pesanan]);
        await logStatus(c, p.id_pesanan, req.user.id, 'Dikonfirmasi');
      }
    }
  });
  res.json({ ok: true });
}));

// Foto bukti hanya dapat dilihat pemilik pesanan atau admin.
app.get('/api/bukti/:id', need('customer', 'admin', 'staff'), h(async (req, res) => {
  const [[p]] = await pool.query(
    `SELECT pb.bukti_pembayaran, pl.id_pengguna FROM pembayaran pb JOIN pesanan ps ON ps.id_pesanan=pb.id_pesanan
     JOIN pelanggan pl ON pl.id_pelanggan=ps.id_pelanggan WHERE pb.id_pembayaran=?`, [req.params.id]);
  if (!p || !p.bukti_pembayaran || (req.user.role === 'customer' && p.id_pengguna !== req.user.id)) throw httpErr(404, 'Bukti tidak ditemukan.');
  res.set('Cache-Control', 'private, max-age=3600');
  res.sendFile(path.join(UPLOAD_DIR, path.basename(p.bukti_pembayaran)));
}));

/* ---------- Pelanggan (admin) ---------- */
app.get('/api/admin/pelanggan', need('admin'), h(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT pg.nama AS name, pg.email, pg.no_hp AS phone, pl.alamat AS address FROM pelanggan pl
     JOIN pengguna pg ON pg.id_pengguna = pl.id_pengguna ORDER BY CHAR_LENGTH(pl.id_pelanggan), pl.id_pelanggan`);
  res.json({ users: rows });
}));

/* ---------- Static & error ---------- */
app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));
app.use(express.static(path.join(ROOT, 'public')));
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Data terlalu besar.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Permintaan tidak valid.' });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
});

/* ---------- Start ---------- */
(async () => {
  try {
    await pool.query('SELECT 1');
    await pool.query('CREATE TABLE IF NOT EXISTS pengaturan (kunci VARCHAR(30) PRIMARY KEY, nilai VARCHAR(100) NOT NULL)');
    for (const [col, len] of [['bank_nama', 50], ['bank_no', 30], ['bank_an', 50]]) {
      const [x] = await pool.query('SHOW COLUMNS FROM pembayaran LIKE ?', [col]);
      if (!x.length) await pool.query(`ALTER TABLE pembayaran ADD COLUMN ${col} VARCHAR(${len}) NULL`);
    }
    const [c] = await pool.query("SHOW COLUMNS FROM pesanan LIKE 'penerima'");
    if (!c.length) console.warn('PERINGATAN: skema belum dimigrasi. Jalankan: npm run setup');
  } catch (e) {
    console.error('Tidak dapat terhubung ke database:', e.message);
    console.error('Periksa .env (DB_HOST/DB_USER/DB_PASSWORD/DB_NAME), pastikan MySQL/MariaDB berjalan, lalu jalankan: npm run setup');
    process.exit(1);
  }
  const port = Number(process.env.PORT) || 3000, host = process.env.HOST || '127.0.0.1';
  app.listen(port, host, () => console.log(`Sajian berjalan di http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`));
})();
