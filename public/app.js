/* Sajian UI v3.0 — frontend; data diambil dari server (MySQL) lewat /api. Keranjang disimpan di browser. */
const $=(s,r=document)=>r.querySelector(s),rp=n=>'Rp'+Math.round(n).toLocaleString('id-ID');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){toast('Penyimpanan penuh. Gunakan foto yang lebih kecil.');return false}};
let _t;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(_t);_t=setTimeout(()=>t.classList.remove('show'),2600)}
const art=(e,c)=>'data:image/svg+xml;utf8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${c}"/><text x="200" y="185" font-size="120" text-anchor="middle">${e}</text></svg>`);
const IMG_A='https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=85';
const IMG_HERO='https://images.unsplash.com/photo-1543353071-873f17a7a088?auto=format&fit=crop&w=1400&q=90';
const CATS={paket:'Paket',makanan:'Makanan',minuman:'Minuman'};
const ICON={paket:['🍱','#e8efe3'],makanan:['🍽️','#f5dfc6'],minuman:['🥤','#e9dfc7']};
let BANK={nama:'',no:'',an:''};
/* Data dari server (MySQL). Keranjang tetap di browser. */
const S={all:[],items:[],users:[],sess:null,cart:load('sj_cart',{}),orders:[],q:'',cat:'all',sort:'def',selPay:null,modal:null,err:null};
const item=id=>S.items.find(i=>i.id===id);
const cartLines=()=>Object.entries(S.cart).map(([id,q])=>({it:item(id),q})).filter(l=>l.it);
async function api(path,opt={}){const r=await fetch('/api'+path,{method:opt.method||'GET',headers:opt.body!==undefined?{'Content-Type':'application/json'}:{},credentials:'same-origin',body:opt.body!==undefined?JSON.stringify(opt.body):undefined});let d=null;try{d=await r.json()}catch(e){}if(!r.ok){const e=new Error((d&&d.error)||'Terjadi kesalahan ('+r.status+')');e.status=r.status;throw e}return d}
const mapItem=i=>({id:i.id,name:i.name,cat:i.cat,price:i.price,min:i.min,desc:i.description||'',status:i.status,img:i.img||(i.id==='PK001'?IMG_A:null)||art(i.ikon||ICON[i.cat][0],i.warna||ICON[i.cat][1])});
async function sync(){try{const[cfg,items,me]=await Promise.all([api('/config'),api('/items'),api('/me')]);BANK=cfg.bank;S.all=items.map(mapItem);S.items=S.all.filter(i=>i.status==='Tersedia');S.sess=me.user;
 if(S.sess){S.orders=(await api('/pesanan')).orders;S.users=S.sess.role==='admin'?(await api('/admin/pelanggan')).users:[]}else{S.orders=[];S.users=[]}
 let ch=false;for(const id of Object.keys(S.cart))if(!item(id)){delete S.cart[id];ch=true}if(ch)save('sj_cart',S.cart);S.err=null}
 catch(e){S.err='Tidak dapat terhubung ke server: '+e.message}}
const paidOf=o=>o.payments.filter(p=>p.status==='confirmed').reduce((a,p)=>a+p.amount,0);
const waitOf=o=>o.payments.filter(p=>p.status==='waiting').reduce((a,p)=>a+p.amount,0);
function payState(o){const p=paidOf(o);if(p>=o.total)return{label:'Lunas',cls:'done'};
 if(waitOf(o))return{label:'Menunggu konfirmasi admin',cls:'pending'};
 if(p>0)return{label:'DP terkonfirmasi — sisa '+rp(o.total-p),cls:'processing'};
 if(o.payments.length&&o.payments[o.payments.length-1].status==='rejected')return{label:'Pembayaran ditolak — kirim ulang',cls:'cancel'};
 return{label:'Belum dibayar',cls:'cancel'}}
const PAYL={waiting:['Menunggu konfirmasi','pending'],confirmed:['Sudah dikonfirmasi','done'],rejected:['Ditolak','cancel']};
const KIND={dp:'DP 50%',full:'Lunas',rest:'Pelunasan'};
const ORDST=['Menunggu Konfirmasi','Menunggu DP','Dikonfirmasi','Diproses','Siap Dikirim','Dikirim','Selesai','Dibatalkan'];
const cls=s=>({'Menunggu Konfirmasi':'pending','Menunggu DP':'pending',Dikonfirmasi:'processing',Diproses:'processing','Siap Dikirim':'processing',Dikirim:'processing',Selesai:'done',Dibatalkan:'cancel'}[s]);
const fmtDate=d=>{if(!d)return'-';const x=new Date(String(d).slice(0,10)+'T00:00:00');return isNaN(x)?d:x.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})};
const statusBadge=s=>`<span class="admin-badge ${cls(s)}">${esc(s)}</span>`;
const cartTotal=()=>cartLines().reduce((a,l)=>a+l.q*l.it.price,0);
const badge=(t,c)=>`<span class="badge ${c==='pending'?'pending':c==='done'?'done':c==='cancel'?'cancel':''}">${esc(t)}</span>`;
const go=h=>{location.hash=h};

/* ---------- Tampilan pelanggan (gaya sajian-ui) ---------- */
const BRAND='♧ sajian.<small>GOOD FOOD. GREAT MOMENTS.</small>';
function hdr(){const n=cartLines().reduce((a,l)=>a+l.q,0),u=S.sess,cust=u&&u.role==='customer';
return `<header class="topbar shell"><a class="brand" href="#/">${BRAND}</a>
<nav class="nav"><a href="#/">Beranda</a><a href="#/menu">Paket Catering</a><a href="#/panduan">Cara Pemesanan</a><a href="#/keranjang">Keranjang (${n})</a>${cust?'<a href="#/riwayat">Pesanan & Pembayaran</a>':''}${u&&u.role==='admin'?'<a href="#/admin/dashboard">Dashboard Admin</a>':''}</nav>
<div class="actions">${u?`<span class="small">${esc(u.name)}</span><button class="btn outline" data-act="logout">Keluar</button>`:'<button class="btn" data-act="login">Masuk</button>'}</div></header>`}
const foot='<footer class="footer shell"><span class="brand">♧ sajian.</span><span>Good food. Great moments.</span><span>© 2026 Sajian.</span></footer>';
const page=c=>hdr()+`<main class="shell">${c}</main>`+foot;
const fallback=`onerror="this.onerror=null;this.src='${art('🍱','#e8efe3').replace(/'/g,'%27')}'"`;
const cards=list=>`<div class="cards">${list.map(i=>`<article class="package-card"><img loading="lazy" src="${i.img}" alt="${esc(i.name)}" ${fallback}><div class="card-body"><h3>${esc(i.name)}</h3><p class="muted">${esc(i.desc)}</p><div class="price">${rp(i.price)} / porsi</div><p class="small">Minimal ${i.min} porsi</p><a class="btn outline" href="#/detail/${i.id}">Lihat detail</a></div></article>`).join('')}</div>`;
const STEPS3=`<div class="steps"><div class="step"><strong>01</strong><h3>Pilih paket</h3><p class="muted">Tentukan paket dan jumlah porsi sesuai kebutuhan.</p></div><div class="step"><strong>02</strong><h3>Isi detail acara</h3><p class="muted">Masukkan tanggal acara dan alamat pengiriman.</p></div><div class="step"><strong>03</strong><h3>Bayar & pantau</h3><p class="muted">Bayar DP atau lunas, lalu pantau statusnya.</p></div></div>`;
function vHome(){const P=S.items.filter(i=>i.cat==='paket'),list=(P.length?P:S.items).slice(0,2),all=S.items;
const start=all.length?`<p class="small">Mulai ${rp(Math.min(...list.map(i=>i.price)))} / porsi · Min. ${Math.min(...list.map(i=>i.min))} porsi</p>`:'';
return page(`<section class="hero"><div><div class="eyebrow">Catering untuk setiap acara</div><h1>Sajian terbaik untuk setiap momenmu.</h1><p>Dari rapat kantor hingga perayaan istimewa, pilih paket catering sesuai kebutuhan dan jadwalkan pesananmu dengan mudah.</p><div class="actions"><a class="btn" href="#/menu">Eksplor paket</a><a class="btn outline" href="#/panduan">Cara pemesanan</a></div>${start}</div><img class="hero-img" src="${IMG_HERO}" alt="Hidangan catering" ${fallback}></section>
<div class="benefits"><span>Paket sesuai kebutuhan</span><span>Harga per porsi transparan</span><span>Pengiriman terjadwal</span></div>
<section class="section"><div class="section-head"><div><div class="eyebrow">Pilihan paket</div><h2>Temukan sajian untuk acaramu.</h2><span class="muted">Pilih paket, tentukan jumlah porsi, dan sesuaikan dengan jadwal acaramu.</span></div><a class="btn outline" href="#/menu">Lihat semua paket</a></div>${cards(list)}</section>
<section class="section"><div class="eyebrow">Cara pemesanan</div><h2>Tiga langkah, sajian siap dipesan.</h2>${STEPS3}<div class="cta"><h2>Ada acara dalam waktu dekat?</h2><p class="muted">Rencanakan hidanganmu bersama Sajian.</p><a class="btn" href="#/menu">Pesan sekarang</a></div></section>`)}
function vMenu(){let l=S.items.filter(i=>(S.cat==='all'||i.cat===S.cat)&&(i.name+' '+i.desc).toLowerCase().includes(S.q.toLowerCase()));
if(S.sort==='lo')l.sort((a,b)=>a.price-b.price);if(S.sort==='hi')l.sort((a,b)=>b.price-a.price);if(S.sort==='min')l.sort((a,b)=>a.min-b.min);
return page(`<div class="page-head"><div class="eyebrow">Sajian / Paket Catering</div><h1>Paket catering untuk acaramu.</h1><p class="muted">Temukan paket, makanan, dan minuman yang sesuai dengan jumlah tamu dan anggaran acaramu.</p></div>
<div class="panel"><div class="toolbar"><input class="field" id="fq" placeholder="Cari nama paket..." value="${esc(S.q)}"><select class="field" id="fc"><option value="all">Semua kategori</option>${Object.entries(CATS).map(([k,v])=>`<option value="${k}" ${S.cat===k?'selected':''}>${v}</option>`).join('')}</select><select class="field" id="fs">${[['def','Urutkan'],['lo','Harga terendah'],['hi','Harga tertinggi'],['min','Minimum porsi']].map(([k,v])=>`<option value="${k}" ${S.sort===k?'selected':''}>${v}</option>`).join('')}</select></div>
<p class="small">${l.length} pilihan ditemukan</p>${l.length?cards(l):'<div class="empty"><h2>Paket tidak ditemukan</h2><p class="muted">Coba gunakan kata pencarian lain.</p><button class="btn" data-act="reset">Lihat semua paket</button></div>'}</div>`)}
function vDetail(id){const p=item(id);if(!p)return page('<div class="empty"><h2>Paket tidak ditemukan</h2><a class="btn" href="#/menu">Lihat paket catering</a></div>');
if(!S.detail||S.detail.id!==id)S.detail={id,qty:S.cart[id]||p.min};const q=S.detail.qty;
return page(`<div class="page-head"><div class="eyebrow">Beranda / Paket Catering / ${esc(p.name)}</div></div><div class="detail-grid"><div><img src="${p.img}" alt="${esc(p.name)}" ${fallback}><h2 class="serif" style="color:var(--green)">Tentang paket ini</h2><p class="muted">${esc(p.desc)}</p><p class="small">Foto merupakan ilustrasi penyajian. Komposisi menu mengikuti deskripsi.</p></div>
<section class="panel"><div class="eyebrow">${CATS[p.cat]}</div><h1 class="serif" style="color:var(--green);margin:8px 0">${esc(p.name)}</h1><p class="muted">${esc(p.desc)}</p><div class="price">${rp(p.price)} / porsi</div><div class="step"><strong>Minimal ${p.min} porsi</strong><p class="small">Jumlah pesanan harus memenuhi minimum porsi.</p></div><h3>Jumlah porsi</h3><div class="qty"><button type="button" data-act="dq" data-v="-1">−</button><input class="field qty-input" type="number" min="1" value="${q}" data-chg="dqty"><button type="button" data-act="dq" data-v="1">+</button></div>${q<p.min?`<p class="validation-error">Minimal pemesanan ${p.min} porsi. Tambah ${p.min-q} porsi untuk melanjutkan.</p>`:'<p class="validation-ok">Jumlah porsi memenuhi minimum pemesanan.</p>'}<div class="summary-row"><span>Subtotal</span><strong>${rp(q*p.price)}</strong></div><button class="btn" style="width:100%;margin-top:15px" data-act="add" data-id="${p.id}" ${q<p.min?'disabled':''}>${S.cart[id]?'Perbarui keranjang':'Tambahkan ke keranjang'}</button></section></div>`)}
function vCart(){const L=cartLines();if(!L.length)return page('<div class="page-head"><h1>Keranjang pesananmu.</h1></div><div class="empty"><h2>Keranjang masih kosong.</h2><p class="muted">Mulai pilih paket catering untuk acaramu.</p><a class="btn" href="#/menu">Lihat paket catering</a></div>');
const bad=L.some(l=>l.q<l.it.min),tot=cartTotal();
return page(`<div class="page-head"><h1>Keranjang pesananmu.</h1><p class="muted">Periksa kembali paket dan jumlah porsi sebelum melanjutkan.</p></div><div class="cart-layout"><div class="panel">${L.map(l=>`<div class="cart-item"><img src="${l.it.img}" alt="${esc(l.it.name)}" ${fallback}><div><strong>${esc(l.it.name)}</strong><p class="small">${rp(l.it.price)} / porsi · Minimal ${l.it.min}</p><div class="qty"><button data-act="cq" data-id="${l.it.id}" data-v="-1">−</button><input class="field qty-input" type="number" min="1" value="${l.q}" data-chg="qty" data-id="${l.it.id}"><button data-act="cq" data-id="${l.it.id}" data-v="1">+</button></div>${l.q<l.it.min?`<p class="validation-error">${esc(l.it.name)}: minimal ${l.it.min} porsi (kurang ${l.it.min-l.q}).</p>`:`<p class="validation-ok">Memenuhi minimum ${l.it.min} porsi.</p>`}</div><div><strong>${rp(l.q*l.it.price)}</strong><br><button class="btn light" style="margin-top:8px" data-act="askdel" data-id="${l.it.id}">Hapus</button></div></div>`).join('')}<a class="btn outline" style="margin-top:15px" href="#/menu">Tambah paket lain</a></div>
<aside class="panel"><h2>Ringkasan pesanan</h2><div class="summary-row"><span>Total paket</span><strong>${L.length}</strong></div><div class="summary-row"><span>Total porsi</span><strong>${L.reduce((a,l)=>a+l.q,0)}</strong></div><div class="summary-row"><strong>Total</strong><strong class="price">${rp(tot)}</strong></div><button class="btn" style="width:100%;margin-top:15px" data-act="checkout" ${bad?'disabled':''}>Lanjut checkout</button>${bad?'<p class="validation-error">Perbaiki jumlah porsi yang belum memenuhi minimum.</p>':''}</aside></div>`)}
const vGuide=()=>page(`<div class="page-head"><div class="eyebrow">Panduan</div><h1>Panduan pemesanan.</h1><p class="muted">Pelajari proses pemesanan catering sebelum menentukan paket.</p></div><section class="panel"><div class="eyebrow">Cara pemesanan</div><h2>Tiga langkah, sajian siap dipesan.</h2>${STEPS3}</section><div class="cta"><h2>Siap merencanakan acara?</h2><a class="btn" href="#/menu">Pilih paket catering</a></div>`);
function vCheckout(){if(!S.sess||S.sess.role!=='customer'){return hdr()+'<main class="shell"><div class="empty"><h2>Masuk sebagai pelanggan</h2><p class="muted">Checkout hanya untuk akun pelanggan.</p><button class="btn" data-act="login">Masuk / Daftar</button></div></main>'+foot}
const L=cartLines();if(!L.length){go('/keranjang');return ''}const tot=L.reduce((a,l)=>a+l.q*l.it.price,0),u=S.sess;
return flow(1,'Konfirmasi pesananmu.','Periksa kembali detail acara dan jumlah pesanan sebelum melanjutkan.',`<form class="card" data-form="order"><h2>Detail acara</h2><div class="form-grid">
<div class="form-group"><label>Nama pemesan</label><input class="field" value="${esc(u.name)}" disabled></div>
<div class="form-group"><label for="o-r">Nama penerima</label><input class="field" id="o-r" required value="${esc(u.name)}"></div>
<div class="form-group"><label for="o-p">No. telepon</label><input class="field" id="o-p" type="tel" required maxlength="15" placeholder="08xxxxxxxxxx"></div>
<div class="form-group"><label for="o-e">Nama acara (opsional)</label><input class="field" id="o-e" maxlength="50" placeholder="Rapat kantor, arisan…"></div>
<div class="form-group full"><label for="o-d">Tanggal acara</label><input class="field" id="o-d" type="date" required min="${new Date().toLocaleDateString('sv-SE')}"></div>
<div class="form-group full"><label for="o-a">Alamat pengiriman</label><textarea class="field" id="o-a" required maxlength="100"></textarea></div>
<div class="form-group full"><label for="o-n">Catatan (opsional)</label><textarea class="field" id="o-n"></textarea></div></div><p class="validation-error" id="o-err"></p><button class="btn wide" type="submit">Konfirmasi pesanan</button></form>`,
`<h2>Ringkasan pesanan</h2>${L.map(l=>row(`${esc(l.it.name)} · ${l.q} porsi`,rp(l.q*l.it.price))).join('')}${row('Total pesanan',rp(tot),'total')}<div class="due"><span>Total tagihan</span><strong>${rp(tot)}</strong></div>`)}
const flowHdr=n=>`<header class="flow-top"><a class="brand" href="#/">sajian.</a><ol class="steps">${['Checkout','Pembayaran','Status pesanan'].map((t,i)=>`<li${i+1===n?' class="on" aria-current="step"':''}>${i+1} ${t}</li>`).join('')}</ol><span class="who">${esc(S.sess.name)}</span></header>`;
const row=(a,b,c='')=>`<div class="sum-row ${c}"><span>${a}</span><b>${b}</b></div>`;
const flow=(n,title,sub,card,side)=>`<div class="flow">${flowHdr(n)}<main class="flow-main"><h1>${title}</h1><p class="flow-sub">${sub}</p><div class="flow-grid"><div>${card}</div><aside class="card">${side}</aside></div></main></div>`;
const proofBox=p=>p.proof?`<a href="${p.proof}" target="_blank" rel="noopener"><img class="proof-img" src="${p.proof}" alt="Bukti pembayaran"></a>`:'<span class="small">Tunai — tanpa foto</span>';
function vPay(id){const o=S.orders.find(x=>x.id===id);if(!o||!S.sess||(S.sess.role==='customer'&&o.user!==S.sess.email))return hdr()+'<main class="shell"><div class="empty"><h2>Pesanan tidak ditemukan</h2><a class="btn" href="#/riwayat">Ke riwayat</a></div></main>'+foot;
const paid=paidOf(o),wait=waitOf(o),rem=o.total-paid,F=S.form||(S.form={type:'',method:'transfer',file:null,sender:'',date:new Date().toLocaleDateString('sv-SE')});
const cancel=o.status==='Dibatalkan',rejected=o.payments.length&&o.payments[o.payments.length-1].status==='rejected';
const type=paid>0?(F.type==='rest'?'rest':''):(F.type==='dp'||F.type==='full'?F.type:''),dp=Math.ceil(o.total/2),amt=type==='dp'?dp:rem;
const NAME={dp:'Uang muka 50%',full:'Pembayaran penuh',rest:'Pelunasan sisa tagihan'};
const pick=(v,label,c='')=>`<button type="button" class="btn wide ${c}" data-act="pick" data-k="type" data-v="${v}">${label}</button>`;
let n=3,title,sub,card,due=['Sisa tagihan',rem];
if(cancel){title='Pesanan dibatalkan.';sub='Pesanan ini tidak bisa dibayar.';card='<section class="card"><a class="btn wide light" href="#/riwayat">Lihat riwayat</a></section>'}
else if(rem<=0){title='Pembayaran lunas.';sub='Terima kasih. Seluruh pembayaran untuk pesanan ini sudah terverifikasi.';card=`<section class="card"><h2 class="ok">Status: ${esc(o.status)}</h2>${row('Jumlah porsi',o.lines.reduce((a,l)=>a+l.qty,0)+' porsi')}${row('Total dibayar',rp(paid),'total')}<a class="btn wide light" href="#/riwayat">Lihat riwayat</a></section>`}
else if(wait>0){const p=o.payments.find(x=>x.status==='waiting');title='Menunggu verifikasi.';sub='Pengajuan pembayaran sudah tercatat. Admin akan memeriksa transaksi ini.';due=['Menunggu verifikasi',wait];card=`<section class="card"><h2>${paid>0?NAME.rest:wait<o.total?NAME.dp:NAME.full}</h2>${row('Nominal diajukan',rp(wait),'total')}<p class="muted">Kamu tidak perlu membayar ulang.</p>${p&&p.proof?`<a class="btn wide light" href="${p.proof}" target="_blank" rel="noopener">Lihat bukti transfer</a>`:''}</section>`}
else if(!type){due=['Tagihan saat ini',rem];
 if(paid>0){title='DP sudah terverifikasi.';sub='Pesananmu sudah dikonfirmasi. Kamu bisa melunasi sisa tagihan sekarang.';due=['Sisa tagihan',rem];card=`<section class="card"><h2 class="ok">Uang muka diterima</h2>${row('Sudah dibayar',rp(paid))}${pick('rest','Lunasi sisa tagihan · '+rp(rem))}</section>`}
 else{n=2;title='Pesanan berhasil dibuat.';sub='Pilih pembayaran sekarang. Admin akan memeriksa pembayaran setelah kamu mengajukannya.';card=`<section class="card"><h2>Mau bayar berapa?</h2><p class="muted">Kalau pilih DP, sisa ${rp(o.total-dp)} bisa dibayar setelah verifikasi.</p>${pick('dp','Bayar DP 50% · '+rp(dp))}${pick('full','Bayar lunas · '+rp(o.total),'light')}</section>`}}
else{n=2;title='Transfer bank.';sub=NAME[type]+' · '+rp(amt);due=['Tagihan saat ini',amt];card=`<section class="card"><h2>Rekening tujuan</h2><p class="muted">Tulis #${o.id} di berita transfer.</p><div class="bank">${[['bank','pb','Bank','nama','Contoh: BRI',50],['no','pn','Nomor rekening','no','Contoh: 1234567890',30],['an','pa','Atas nama','an','Nama pemilik rekening',50]].map(([k,i,l,c,h,m])=>`<div class="form-group"><label for="${i}">${l}</label><input class="field" id="${i}" maxlength="${m}" placeholder="${h}" value="${esc(F[k]??BANK[c]??'')}" data-chg="bank" data-k="${k}"></div>`).join('')}</div>${row('Nominal pembayaran',rp(amt),'total')}
<div class="upload"><input type="file" id="pf" accept="image/*" hidden><button type="button" class="btn light" data-act="file">${F.file?'Ganti foto':'Pilih foto bukti transfer'}</button>${F.file?`<div><img class="proof-img" src="${F.file}" alt="Pratinjau bukti"><button type="button" class="admin-danger-btn" data-act="clrfile">Hapus foto</button></div>`:''}</div>
<div class="form-grid"><div class="form-group"><label for="ps">Nama pengirim</label><input class="field" id="ps" value="${esc(F.sender)}" data-chg="sender"></div><div class="form-group"><label for="pd">Tanggal bayar</label><input class="field" id="pd" type="date" value="${F.date}" data-chg="date"></div></div>
<p class="validation-error" id="pe"></p><button class="btn wide" data-act="submitpay" data-id="${o.id}">Kirim bukti pembayaran</button><button type="button" class="back" data-act="pick" data-k="type" data-v="">‹ ${paid>0?'Kembali ke status DP':'Ganti jenis pembayaran'}</button></section>`}
if(rejected&&!wait&&rem>0&&!cancel)sub+=' Pembayaran sebelumnya ditolak, silakan kirim ulang.';
return flow(n,title,sub,card,`<h2>Ringkasan pesanan</h2><p class="muted">#${o.id}${o.event?' · '+esc(o.event):''}</p>${o.lines.map(l=>row(`${esc(l.name)} · ${l.qty} porsi`,rp(l.qty*l.price))).join('')}${row('Total pesanan',rp(o.total),'total')}${row('Sudah terverifikasi',rp(paid))}<div class="due"><span>${due[0]}</span><strong>${rp(due[1])}</strong></div>`)}
function vHist(){if(!S.sess||S.sess.role!=='customer')return page('<div class="empty"><h2>Masuk sebagai pelanggan</h2><button class="btn" data-act="login">Masuk</button></div>');
const L=S.orders.filter(o=>o.user===S.sess.email).slice().reverse();
return page(`<div class="page-head"><h1>Pesanan saya.</h1><p class="muted">Pantau perkembangan pesanan dan pembayaran cateringmu.</p></div>${L.length?`<div class="panel table-wrap"><table class="data-table"><thead><tr><th>No. Pesanan</th><th>Acara</th><th>Tanggal acara</th><th>Total</th><th>Pembayaran</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${L.map(o=>{const st=payState(o),lunas=paidOf(o)>=o.total,batal=o.status==='Dibatalkan';return `<tr><td>${esc(o.id)}</td><td>${esc(o.event||'-')}</td><td>${fmtDate(o.date)}</td><td>${rp(o.total)}</td><td>${badge(st.label,st.cls)}</td><td>${statusBadge(o.status)}</td><td><button class="admin-text-btn" data-act="detail" data-id="${o.id}">Detail</button>${batal?'':`<a class="admin-text-btn" href="#/bayar/${o.id}">${lunas||waitOf(o)?'Lihat pembayaran':'Bayar'}</a>`}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty"><h2>Belum ada pesanan</h2><a class="btn" href="#/menu">Pilih paket</a></div>'}`)}

/* ---------- Admin (gaya sajian-ui) ---------- */
const TABS=[['dashboard','Dashboard','▦','Selamat datang, Admin. Berikut ringkasan operasional Sajian.'],['pesanan','Pesanan','▤','Periksa pesanan masuk dan perbarui status pemesanan pelanggan.'],['menu','Menu','☷','Kelola paket, makanan, dan minuman catering.'],['pembayaran','Pembayaran','▤','Periksa bukti dan verifikasi pembayaran DP maupun pelunasan.'],['pelanggan','Pelanggan','♙','Data akun pelanggan yang terdaftar di Sajian.'],['rekening','Rekening','▣','Atur rekening tujuan yang ditampilkan kepada pelanggan saat membayar.']];
function vAdmin(tab){if(!S.sess||S.sess.role!=='admin')return page('<div class="empty"><h2>Khusus admin</h2><button class="btn" data-act="login">Masuk</button></div>');
const T=TABS.find(t=>t[0]===tab)||TABS[0];tab=T[0];
const O=S.orders,P=O.flatMap(o=>o.payments.map(p=>({o,p}))),stat=(a,b,c)=>`<article class="admin-stat"><span>${a}</span><strong>${b}</strong><small>${c}</small></article>`;let b='';
if(tab==='dashboard'){const rev=O.reduce((a,o)=>a+paidOf(o),0),active=O.filter(o=>!['Selesai','Dibatalkan'].includes(o.status)).length,counts=ORDST.map(n=>[n,O.filter(o=>o.status===n).length]),max=Math.max(1,...counts.map(x=>x[1]));
b=`<div class="admin-stats">${stat('Total pesanan',O.length,'Semua status')}${stat('Pesanan aktif',active,'Belum selesai / dibatalkan')}${stat('Pembayaran diterima',rp(rev),'Sudah dikonfirmasi')}${stat('Pelanggan terdaftar',S.users.length,'Akun pelanggan')}</div><section class="admin-card status-card"><h2>Distribusi status pesanan</h2>${counts.map(([n,c])=>`<div class="status-line"><span>${n}</span><div class="status-track"><i style="width:${c/max*100}%"></i></div><b>${c}</b></div>`).join('')}</section><section class="admin-card"><h2>Pesanan terbaru</h2>${tblOrders(O.slice(-6).reverse())}</section>`}
if(tab==='pesanan')b=`<section class="admin-card"><div class="admin-card-head"><h2>Daftar pesanan</h2><span class="admin-count">${O.length} pesanan</span></div>${tblOrders(O.slice().reverse(),1)}</section>`;
if(tab==='menu')b=`<section class="admin-card"><div class="admin-card-head"><h2>Daftar menu (${S.all.length})</h2><button class="btn" data-act="newitem">+ Tambah menu</button></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Menu</th><th>Kategori</th><th>Harga</th><th>Min.</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${S.all.map(i=>`<tr><td><div class="admin-package-cell"><img src="${i.img}" alt="" ${fallback}><b>${esc(i.name)}</b></div></td><td>${CATS[i.cat]}</td><td><input class="field" style="width:110px;padding:6px" type="number" value="${i.price}" data-chg="price" data-id="${i.id}"></td><td>${i.min}</td><td><span class="admin-badge ${i.status==='Tersedia'?'done':'cancel'}">${esc(i.status)}</span></td><td>${i.status==='Tersedia'?'':`<button class="admin-text-btn" data-act="actitem" data-id="${i.id}">Aktifkan</button>`}<button class="admin-danger-btn" data-act="delitem" data-id="${i.id}">Hapus</button></td></tr>`).join('')}</tbody></table></div></section>`;
if(tab==='pembayaran'){const sel=P.find(x=>x.o.id+':'+x.p.id===S.selPay)||P.find(x=>x.p.status==='waiting')||P[P.length-1],n=s=>P.filter(x=>x.p.status===s).length;
b=`<div class="admin-stats admin-stats-three">${stat('Menunggu',n('waiting'),'Perlu diperiksa')}${stat('Terkonfirmasi',n('confirmed'),'Sudah diverifikasi')}${stat('Ditolak',n('rejected'),'Perlu dikirim ulang')}</div>
<section class="admin-card"><h2>Daftar pembayaran</h2>${P.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Metode</th><th>Jenis</th><th>Dibayar</th><th>Bukti</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${P.slice().reverse().map(x=>`<tr><td>#${x.o.id}</td><td>${esc(x.o.name)}</td><td>${x.p.method.toUpperCase()}</td><td>${KIND[x.p.kind]}</td><td>${rp(x.p.amount)}</td><td>${x.p.proof?'Ada foto':'Tunai'}</td><td><span class="admin-badge ${PAYL[x.p.status][1]}">${PAYL[x.p.status][0]}</span></td><td><button class="admin-text-btn" data-act="selpay" data-v="${x.o.id}:${x.p.id}">${x.p.status==='waiting'?'Periksa':'Lihat'}</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="admin-empty">Belum ada pembayaran.</div>'}</section>
${sel?`<section class="admin-card"><h2>Periksa #${sel.o.id} — ${esc(sel.o.name)}</h2><div class="pay-row"><div>${proofBox(sel.p)}</div><div><div>Jenis: <b>${KIND[sel.p.kind]}</b> · Metode: <b>${sel.p.method.toUpperCase()}</b></div><div>Nominal: <b>${rp(sel.p.amount)}</b> dari total ${rp(sel.o.total)}</div><div class="small">Pengirim: ${esc(sel.p.sender||'-')} · ${esc(sel.p.date)}</div>${sel.p.bank?`<div>Rekening tujuan (diisi pelanggan): <b>${esc(sel.p.bank.nama)} ${esc(sel.p.bank.no)}</b> a.n. ${esc(sel.p.bank.an)}</div>${BANK.no&&BANK.no!==sel.p.bank.no?'<p class="validation-error">Berbeda dengan rekening resmi di menu Rekening. Pastikan dana benar-benar masuk.</p>':''}`:''}<p class="small">Cocokkan nominal bukti dengan ${rp(sel.p.amount)} sebelum mengonfirmasi.</p><button class="btn" data-act="pconf" data-v="${sel.o.id}:${sel.p.id}:confirmed" ${sel.p.status!=='waiting'?'disabled':''}>Konfirmasi pembayaran</button> <button class="btn danger" data-act="pconf" data-v="${sel.o.id}:${sel.p.id}:rejected" ${sel.p.status!=='waiting'?'disabled':''}>Tolak</button></div></div></section>`:''}`}
if(tab==='pelanggan'){const U=S.users;b=`<section class="admin-card"><h2>Daftar pelanggan (${U.length})</h2>${U.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Nama</th><th>Email</th><th>No. HP</th><th>Alamat</th><th>Jumlah pesanan</th></tr></thead><tbody>${U.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.phone)}</td><td>${esc(u.address||'-')}</td><td>${O.filter(o=>o.user===u.email).length}</td></tr>`).join('')}</tbody></table></div>`:'<div class="admin-empty">Belum ada pelanggan.</div>'}</section>`}
if(tab==='rekening')b=`<section class="admin-card" style="max-width:520px"><h2>Rekening tujuan</h2><form data-form="bank"><div class="form-grid" style="grid-template-columns:1fr"><div class="form-group"><label for="b-n">Nama bank</label><input class="field" id="b-n" required maxlength="50" value="${esc(BANK.nama)}" placeholder="Contoh: BCA"></div><div class="form-group"><label for="b-r">Nomor rekening</label><input class="field" id="b-r" required inputmode="numeric" maxlength="30" value="${esc(BANK.no)}" placeholder="Contoh: 1234567890"></div><div class="form-group"><label for="b-a">Nama pemilik rekening</label><input class="field" id="b-a" required maxlength="50" value="${esc(BANK.an)}" placeholder="Sesuai buku tabungan"></div></div><p class="validation-error" id="a-err"></p><button class="btn" type="submit">Simpan rekening</button></form></section>`;
return `<div class="admin-shell"><aside class="admin-sidebar"><a class="admin-brand" href="#/admin/dashboard"><span class="brand-mark">♧</span><span>sajian.<small>GOOD FOOD. GREAT MOMENTS.</small></span></a><div class="admin-workspace">ADMIN WORKSPACE</div><nav class="admin-nav">${TABS.map(t=>`<button class="${t[0]===tab?'active':''}" data-act="tab" data-v="${t[0]}"><span class="admin-nav-icon">${t[2]}</span>${t[1]}</button>`).join('')}</nav><button class="admin-logout" data-act="logout">↪ &nbsp; Keluar</button></aside><main class="admin-main"><div class="admin-topline"><span>Workspace / ${T[1]} · <a href="#/">Lihat situs</a></span><span><b>Admin</b> · ${esc(S.sess.name)}</span></div><div class="admin-heading"><h1>${T[1]}</h1><p>${T[3]}</p></div>${b}</main></div>`}
function tblOrders(L,edit){if(!L.length)return '<div class="admin-empty">Belum ada pesanan.</div>';
return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Acara</th><th>Total</th><th>Pembayaran</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${L.map(o=>{const s=payState(o);return `<tr><td>#${o.id}</td><td>${esc(o.name)}</td><td>${esc(o.date)}${o.event?'<div class="small">'+esc(o.event)+'</div>':''}</td><td>${rp(o.total)}</td><td><span class="admin-badge ${s.cls}">${esc(s.label)}</span></td><td>${edit?`<select class="admin-status-select" data-chg="ost" data-id="${o.id}">${ORDST.map(x=>`<option ${x===o.status?'selected':''}>${x}</option>`).join('')}</select>`:`<span class="admin-badge ${cls(o.status)}">${o.status}</span>`}</td><td><button class="admin-text-btn" data-act="detail" data-id="${o.id}">Detail</button></td></tr>`}).join('')}</tbody></table></div>`}

/* ---------- Modal ---------- */
const box=(html,w=480)=>`<div class="modal-backdrop" data-act="closem"><div class="modal auth-modal" style="width:min(${w}px,100%)"><button class="modal-close" data-act="closem" aria-label="Tutup">×</button>${html}</div></div>`;
function modal(){const m=S.modal;if(!m)return '';
if(m.type==='added'){const p=item(m.id);return p?box(`<span class="admin-badge done">✓ Berhasil disimpan</span><h2 class="serif" style="font-size:30px;margin:14px 0">Masuk keranjang!</h2><p>${esc(p.name)} · ${S.cart[p.id]} porsi</p><h3 style="color:var(--green)">Subtotal ${rp(p.price*S.cart[p.id])}</h3><p class="muted">Kamu bisa memilih paket lain sebelum melanjutkan pemesanan.</p><div style="display:grid;gap:10px"><button class="btn" data-act="goto" data-v="/keranjang">Lihat keranjang</button><button class="btn" data-act="goto" data-v="/menu">Lanjut pilih paket</button><button class="btn outline" data-act="closem">Tutup</button></div>`,420):''}
if(m.type==='del'){const p=item(m.id);return p?box(`<h2>Hapus ${esc(p.name)}?</h2><p class="muted">Paket ini akan dihapus dari keranjang. Kamu bisa menambahkannya kembali nanti.</p><div class="modal-actions"><button class="btn outline" data-act="closem">Batal</button><button class="btn danger" data-act="del" data-id="${p.id}">Ya, hapus</button></div>`):''}
if(m.type==='detail'){const o=S.orders.find(x=>x.id===m.id);if(!o)return '';const r=(a,b)=>`<div class="summary-row"><span>${a}</span><strong style="text-align:right">${b}</strong></div>`,paid=paidOf(o);
return box(`<div class="eyebrow">Detail pesanan</div><h2>${esc(o.id)}${o.event?' · '+esc(o.event):''}</h2><p>${statusBadge(o.status)}</p>${S.sess.role==='admin'?r('Pemesan',esc(o.name)+' · '+esc(o.user)):''}${r('Tanggal pesan',fmtDate(o.orderDate))}${r('Tanggal acara',fmtDate(o.date))}${r('Penerima',esc(o.recipient)+' · '+esc(o.phone))}${r('Alamat',esc(o.address))}${r('Catatan',esc(o.note||'-'))}<h3 style="margin-top:18px">Pesanan</h3>${o.lines.map(l=>r(`${esc(l.name)} × ${l.qty} (${rp(l.price)})`,rp(l.qty*l.price))).join('')}${r('Total',rp(o.total))}${r('Sudah dibayar',rp(paid))}${r('Sisa pembayaran',rp(Math.max(0,o.total-paid)))}${o.payments.length?`<h3 style="margin-top:18px">Pembayaran</h3>${o.payments.map(p=>r(`${KIND[p.kind]} · ${p.method.toUpperCase()} · ${fmtDate(p.date)} (${PAYL[p.status][0]})`,rp(p.amount))).join('')}`:''}`,620)}
if(m.type==='item')return box(`<h2>Tambah menu</h2><form data-form="item"><div class="form-grid" style="grid-template-columns:1fr"><div class="form-group"><label>Nama menu *</label><input class="field" id="n-n" required maxlength="50"></div><div class="form-group"><label>Kategori</label><select class="field" id="n-c">${Object.entries(CATS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div><div class="form-group"><label>Harga / porsi (Rp) *</label><input class="field" id="n-p" type="number" min="1" required></div><div class="form-group"><label>Minimum porsi *</label><input class="field" id="n-m" type="number" min="1" value="10" required></div><div class="form-group"><label>Deskripsi</label><textarea class="field" id="n-d" maxlength="255"></textarea></div></div><p class="validation-error" id="a-err"></p><div class="modal-actions"><button class="btn" type="submit">Simpan</button><button type="button" class="btn light" data-act="closem">Batal</button></div></form>`);
const reg=m==='reg',r=S.role||'customer';
const g=(label,input)=>`<div class="form-group" style="margin-top:12px"><label>${label}</label>${input}</div>`;
return box(`<div class="eyebrow">Sajian / Akun</div><h2>${reg?'Buat akun Sajian.':'Selamat datang kembali.'}</h2><p class="muted">${reg?'Daftar akun untuk mulai memesan catering.':'Masuk untuk melanjutkan pemesanan dan melihat riwayat pesanan.'}</p><form data-form="${reg?'reg':'login'}">
${reg?g('Nama lengkap','<input class="field" id="a-n" autocomplete="name" required maxlength="50" placeholder="Nama lengkap">')+g('Nomor HP','<input class="field" id="a-h" type="tel" required maxlength="15" placeholder="08xxxxxxxxxx">')+g('Alamat (opsional)','<textarea class="field" id="a-d" maxlength="100" placeholder="Alamat lengkap"></textarea>'):''}
${g('Email','<input class="field" id="a-e" type="email" autocomplete="email" required placeholder="nama@email.com">')}
${g('Password',`<div class="password-wrap"><input class="field" id="a-p" type="password" autocomplete="${reg?'new-password':'current-password'}" required minlength="6" placeholder="Minimal 6 karakter"><button type="button" class="password-toggle" data-act="eye">Lihat</button></div>`)}
${reg?g('Konfirmasi password','<input class="field" id="a-c" type="password" required placeholder="Ulangi password">'):''}
${g(reg?'Daftar sebagai':'Masuk sebagai',`<select class="field" id="a-r" data-chg="role"><option value="customer" ${r==='customer'?'selected':''}>Pelanggan</option><option value="admin" ${r==='admin'?'selected':''}>Admin</option></select>`)}
${reg?`<div class="form-group" id="invite" style="margin-top:12px;display:${r==='admin'?'flex':'none'}"><label>Kode undangan admin</label><input class="field" id="a-k"></div>`:''}
<p class="validation-error" id="a-err"></p><button class="btn" style="width:100%" type="submit">${reg?'Daftar':'Masuk'}</button></form>
<p class="small auth-switch">${reg?'Sudah punya akun?':'Belum punya akun?'} <button data-act="${reg?'login':'reg'}">${reg?'Masuk':'Daftar sekarang'}</button></p>`)}

/* ---------- Router ---------- */
function render(){const h=location.hash.replace(/^#\/?/,'').split('/'),r=h[0]||'';let v;
 if(r==='admin')v=vAdmin(h[1]||'dashboard');else if(r==='menu')v=vMenu();else if(r==='keranjang')v=vCart();else if(r==='checkout')v=vCheckout();else if(r==='bayar')v=vPay(h[1]);else if(r==='riwayat')v=vHist();else if(r==='detail')v=vDetail(h[1]);else if(r==='panduan')v=vGuide();else v=vHome();
 const f=document.activeElement&&document.activeElement.id,pos=document.activeElement&&document.activeElement.selectionStart;
 $('#app').innerHTML=(S.err?'<div class="shell"><p class="validation-error" style="padding:12px 0">'+esc(S.err)+'</p></div>':'')+v+modal();
 if(f&&['fq'].includes(f)){const e=$('#'+f);if(e){e.focus();try{e.setSelectionRange(pos,pos)}catch(x){}}}}
window.addEventListener('hashchange',()=>{S.form=null;S.detail=null;S.modal=null;S.role=null;render();scrollTo(0,0);sync().then(render)});
function img2data(file,cb){const rd=new FileReader();rd.onload=()=>{const im=new Image();im.onload=()=>{const m=900,k=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);cb(c.toDataURL('image/jpeg',.7))};im.onerror=()=>toast('File bukan gambar yang valid');im.src=rd.result};rd.readAsDataURL(file)}

document.addEventListener('click',async e=>{const t=e.target.closest('[data-act]');if(!t)return;const a=t.dataset.act,id=t.dataset.id,v=t.dataset.v;
 try{
  if(a==='closem'){if(e.target!==t&&t.classList.contains('modal-backdrop'))return;S.modal=null;S.role=null}
  else if(a==='login'||a==='reg')S.modal=a;
  else if(a==='logout'){await api('/logout',{method:'POST',body:{}});await sync();go('/')}
  else if(a==='add'){const it=item(id),q=S.detail.qty;if(q<it.min)return toast('Minimal '+it.min+' porsi untuk '+it.name);S.cart[id]=q;save('sj_cart',S.cart);S.modal={type:'added',id}}
  else if(a==='del'){delete S.cart[id];save('sj_cart',S.cart);S.modal=null;toast('Paket dihapus')}
  else if(a==='askdel')S.modal={type:'del',id};
  else if(a==='detail')S.modal={type:'detail',id};
  else if(a==='newitem')S.modal={type:'item'};
  else if(a==='goto'){S.modal=null;if(location.hash!=='#'+v)return go(v)}
  else if(a==='reset'){S.q='';S.cat='all';S.sort='def'}
  else if(a==='dq')S.detail.qty=Math.max(1,S.detail.qty+Number(v));
  else if(a==='cq'){S.cart[id]=Math.max(1,(S.cart[id]||0)+Number(v));save('sj_cart',S.cart)}
  else if(a==='eye'){const i=$('#a-p');i.type=i.type==='password'?'text':'password';t.textContent=i.type==='password'?'Lihat':'Sembunyikan';return}
  else if(a==='checkout')go('/checkout');
  else if(a==='pick'){S.form[t.dataset.k]=v;if(v==='cash')S.form.file=null}
  else if(a==='file'){$('#pf').click();return}
  else if(a==='clrfile')S.form.file=null;
  else if(a==='submitpay')return submitPay(id);
  else if(a==='tab')return go('/admin/'+v);
  else if(a==='selpay')S.selPay=v;
  else if(a==='pconf'){const[,pid,st]=v.split(':');await api('/admin/pembayaran/'+pid,{method:'PATCH',body:{status:st}});await sync();toast(st==='confirmed'?'Pembayaran dikonfirmasi':'Pembayaran ditolak')}
  else if(a==='delitem'){if(!confirm('Hapus menu ini?'))return;const r=await api('/admin/items/'+id,{method:'DELETE'});await sync();toast(r.soft?'Menu sudah dipakai pesanan, jadi dinonaktifkan':'Menu dihapus')}
  else if(a==='actitem'){await api('/admin/items/'+id,{method:'PATCH',body:{status:'Tersedia'}});await sync();toast('Menu diaktifkan')}
 }catch(err){toast(err.message);await sync()}
 render()});

document.addEventListener('change',async e=>{const t=e.target;
 try{
  if(t.id==='pf'&&t.files[0]){if(!/^image\//.test(t.files[0].type))return toast('Pilih file gambar (JPG/PNG)');img2data(t.files[0],d=>{S.form.file=d;render()});return}
  if(t.id==='fc')S.cat=t.value;else if(t.id==='fs')S.sort=t.value;
  else if(t.dataset.chg==='qty'){S.cart[t.dataset.id]=Math.max(0,parseInt(t.value)||0);save('sj_cart',S.cart)}
  else if(t.dataset.chg==='bank'){S.form[t.dataset.k]=t.value;return}
  else if(t.dataset.chg==='sender'){S.form.sender=t.value;return}else if(t.dataset.chg==='date'){S.form.date=t.value;return}
  else if(t.dataset.chg==='role'){S.role=t.value;const k=$('#invite');if(k)k.style.display=t.value==='admin'?'flex':'none';return}
  else if(t.dataset.chg==='dqty'){S.detail.qty=Math.max(1,parseInt(t.value)||1)}
  else if(t.dataset.chg==='price'){const n=parseInt(t.value);if(!(n>0)){await sync()}else{await api('/admin/items/'+t.dataset.id,{method:'PATCH',body:{price:n}});await sync();toast('Harga diperbarui')}}
  else if(t.dataset.chg==='ost'){await api('/admin/pesanan/'+t.dataset.id+'/status',{method:'PATCH',body:{status:t.value}});await sync();toast('Status pesanan diperbarui')}
  else return;
 }catch(err){toast(err.message);await sync()}
 render()});
document.addEventListener('input',e=>{const d=e.target.dataset;if(S.form&&d.chg==='bank')S.form[d.k]=e.target.value;if(S.form&&d.chg==='sender')S.form.sender=e.target.value;if(e.target.id==='fq'){S.q=e.target.value;render()}});

async function submitPay(id){if(S.paying)return;const o=S.orders.find(x=>x.id===id),F=S.form,paid=paidOf(o),rem=o.total-paid-waitOf(o),err=m=>{$('#pe').textContent=m};
 if(rem<=0)return;const bank=(F.bank??BANK.nama??'').trim(),no=(F.no??BANK.no??'').trim(),an=(F.an??BANK.an??'').trim();if(!bank||!no||!an)return err('Isi nama bank, nomor rekening, dan atas nama.');if(F.method!=='cash'&&!F.file)return err('Unggah foto bukti pembayaran terlebih dahulu.');if(!F.sender.trim())return err('Isi nama pengirim.');if(!F.date)return err('Isi tanggal pembayaran.');
 S.paying=true;
 try{await api('/pesanan/'+id+'/pembayaran',{method:'POST',body:{kind:paid===0&&F.type==='dp'?'dp':'full',method:F.method,sender:F.sender.trim(),bank,bankNo:no,bankAn:an,date:F.date,proof:F.method==='cash'?null:F.file}});
  S.form=null;await sync();toast('Pembayaran dikirim. Menunggu konfirmasi admin.');render()}
 catch(e){err(e.message)}finally{S.paying=false}}

document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target.dataset.form,v=i=>($('#'+i)||{value:''}).value.trim(),err=m=>{const x=$('#a-err')||$('#o-err');x?x.textContent=m:toast(m)},btn=e.target.querySelector('button[type=submit]');
 if(btn){if(btn.disabled)return;btn.disabled=true}
 try{
  if(f==='login'){await api('/login',{method:'POST',body:{email:v('a-e'),password:$('#a-p').value,role:v('a-r')}});S.modal=null;S.role=null;await sync();render();if(S.sess&&S.sess.role==='admin')go('/admin/dashboard')}
  else if(f==='reg'){const role=v('a-r');if($('#a-p').value.length<6)return err('Password minimal 6 karakter.');if($('#a-p').value!==$('#a-c').value)return err('Konfirmasi password tidak cocok.');
   await api('/register',{method:'POST',body:{name:v('a-n'),email:v('a-e'),password:$('#a-p').value,phone:v('a-h'),address:v('a-d'),role,invite:v('a-k')}});
   S.modal=null;S.role=null;await sync();render();go(role==='admin'?'/admin/dashboard':'/')}
  else if(f==='order'){const L=cartLines();if(L.some(l=>l.q<l.it.min))return err('Ada jumlah di bawah minimum.');if(!/^[0-9+\-\s]{8,15}$/.test(v('o-p')))return err('Nomor telepon tidak valid.');
   const r=await api('/pesanan',{method:'POST',body:{recipient:v('o-r'),phone:v('o-p'),date:v('o-d'),address:v('o-a'),note:v('o-n'),event:v('o-e'),lines:L.map(l=>({id:l.it.id,qty:l.q}))}});
   S.cart={};save('sj_cart',S.cart);await sync();go('/bayar/'+r.id)}
  else if(f==='bank'){await api('/admin/rekening',{method:'PUT',body:{nama:v('b-n'),no:v('b-r'),an:v('b-a')}});await sync();toast('Rekening disimpan');render()}
  else if(f==='item'){await api('/admin/items',{method:'POST',body:{name:v('n-n'),cat:v('n-c'),price:+v('n-p'),min:+v('n-m')||10,desc:v('n-d')}});await sync();S.modal=null;toast('Menu ditambahkan');render()}
 }catch(ex){err(ex.message)}finally{if(btn)btn.disabled=false}});

/* Saat menunggu konfirmasi admin, halaman pembayaran memperbarui statusnya otomatis. */
setInterval(()=>{const h=location.hash.replace(/^#\/?/,'').split('/');if(h[0]!=='bayar'||S.modal||document.hidden)return;const o=S.orders.find(x=>x.id===h[1]);if(o&&waitOf(o)>0)sync().then(render)},15000);

$('#app').innerHTML='<main class="shell"><p class="muted" style="padding:40px 0">Memuat…</p></main>';
sync().then(render);
