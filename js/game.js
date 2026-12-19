/* Halaman 2: giliran tim, timer, antrean soal bersama, dan leaderboard */
let S = read(KS, null), custom = [], pool = [], byId = {}, lock = false, draft = { img: '' }, tick = null, deadline = 0;
const SVG = p => `<svg viewBox="0 0 24 24" class="h-9 w-9" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`;
const persist = () => write(KS, S);
const slot = () => S.queue.length ? 1 + rnd(S.queue.length) : 0; // jangan menimpa soal yang sedang tampil

/* ---------- Soal bersama ---------- */
function buildPool() { pool = DEFAULTS.concat(custom); byId = Object.fromEntries(pool.map(q => [q.id, q])) }
function sync() { // soal baru masuk antrean, soal yang dihapus dibuang
  S.queue = S.queue.filter(i => byId[i]);
  S.done = S.done.filter(i => byId[i]);
  const seen = new Set(S.queue.concat(S.done));
  pool.forEach(q => { if (!seen.has(q.id)) S.queue.splice(slot(), 0, q.id) });
  persist();
}

/* ---------- Timer ---------- */
function stopTimer() { clearInterval(tick); tick = null }
function drawTimer() {
  const left = Math.max(0, deadline - Date.now()), pct = left / (S.secs * 1000) * 100;
  $('tnum').textContent = Math.ceil(left / 1000);
  $('tbar').style.width = pct + '%';
  $('tbar').classList.toggle('bg-red-500', pct < 25); $('tbar').classList.toggle('bg-indigo-500', pct >= 25);
}
function startTimer() {
  stopTimer(); deadline = Date.now() + S.secs * 1000; drawTimer();
  tick = setInterval(() => { drawTimer(); if (Date.now() >= deadline) answer(null) }, 200);
}

/* ---------- Tampilan ---------- */
function visual(q, big) { // gambar memakai object-contain agar tidak terpotong
  if (!q.img) return el('span', 'leading-none', q.e);
  const im = new Image();
  im.src = q.img; im.alt = big ? 'Gambar soal' : '';
  im.className = big ? 'max-h-64 w-auto max-w-full rounded-2xl object-contain sm:max-h-72' : 'h-full w-full object-contain';
  im.onerror = () => im.replaceWith(el('span', 'leading-none', q.e || '🖼️'));
  return im;
}
function board() {
  const rows = S.teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.pts - a.pts || a.no - b.no || a.i - b.i);
  const ol = $('lb'); ol.replaceChildren();
  rows.forEach(t => {
    const rk = rows.findIndex(x => x.pts === t.pts), turn = t.i === S.turn && S.queue.length;
    const li = el('li', 'card flex items-center gap-3 rounded-2xl px-3 py-2' + (turn ? ' ring-2 ring-indigo-500' : ''));
    const info = el('div', 'min-w-0 flex-1'), nm = el('p', 'flex items-center gap-2 font-semibold');
    nm.append(el('span', 'truncate', t.n));
    if (turn) nm.append(el('span', 'shrink-0 rounded-full bg-indigo-600 px-2 text-xs font-semibold text-white', 'Giliran'));
    info.append(nm, el('p', 'mu text-xs', `✓ ${t.ok} benar · ✗ ${t.no} salah`));
    li.append(el('span', 'w-7 text-center text-xl', t.pts ? (['🥇', '🥈', '🥉'][rk] || rk + 1) : '–'), info, el('span', 'text-xl font-bold tabular-nums', t.pts));
    ol.append(li);
  });
}
function render() {
  lock = false; stopTimer(); board();
  const end = !S.queue.length;
  $('play').classList.toggle('hidden', end); $('end').classList.toggle('hidden', !end);
  if (end) {
    const top = Math.max(...S.teams.map(t => t.pts)), w = S.teams.filter(t => t.pts === top).map(t => t.n);
    $('endTxt').textContent = `${w.length > 1 ? 'Seri antara ' + w.join(' & ') : 'Pemenangnya: ' + w[0]} dengan ${top} poin. Semua ${pool.length} soal sudah terjawab benar.`;
    return;
  }
  const q = byId[S.queue[0]];
  $('turn').textContent = S.teams[S.turn].n;
  $('pic').replaceChildren(visual(q, true));
  $('txt').textContent = q.t;
  $('no').textContent = `${S.done.length} soal sudah terjawab · ${S.queue.length} soal diperebutkan`;
  if (!$('manage').open) startTimer();
}

/* ---------- Menjawab ---------- */
function result(win, title, text, next) {
  $('ricon').className = 'mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full text-white ' + (win ? 'bg-green-600' : 'bg-red-600');
  $('ricon').innerHTML = win ? SVG('M5 12.5l4.5 4.5L19 7.5') : SVG('M6 6l12 12M18 6L6 18');
  $('rt').textContent = title; $('rx').textContent = text;
  $('next').textContent = next ? `Lanjut: giliran ${next}` : 'Lihat hasil akhir';
  $('modal').showModal();
}
function answer(v) { // v: true/false, atau null jika waktu habis
  if (lock) return; lock = true; stopTimer();
  const id = S.queue.shift(), q = byId[id], t = S.teams[S.turn], win = v === q.a;
  if (win) { t.ok++; t.pts += 10; S.done.push(id) } else { t.no++; S.queue.splice(slot(), 0, id) }
  S.turn = (S.turn + 1) % S.teams.length;
  persist(); board();
  const next = S.queue.length ? S.teams[S.turn].n : '';
  if (win) result(true, `Benar! +10 poin untuk ${t.n} 🎉`, q.x, next);
  else result(false, `${v === null ? 'Waktu habis' : 'Jawaban salah'}, ${t.n}`, 'Soal ini kembali ke antrean secara acak dan bisa direbut tim lain.', next);
}
$('modal').addEventListener('close', render);
$('manage').addEventListener('close', render);
$('open').addEventListener('click', stopTimer);
const restart = () => { S = newSession(S.teams.map(t => t.n), S.secs, custom); persist(); render() };
$('again').onclick = restart;
$('rGame').onclick = () => { if (confirm('Ulang game dari awal? Skor dan soal akan direset.')) restart() };
$('rLb').onclick = () => { if (confirm('Reset leaderboard? Semua skor tim kembali ke 0, soal tidak berubah.')) { S.teams.forEach(t => { t.ok = t.no = t.pts = 0 }); persist(); render() } };
$('swap').onclick = () => { location.href = 'index.html' };

/* ---------- Tambah soal & gambar ---------- */
function toData(file, max = 640) { // perkecil gambar agar muat di penyimpanan browser
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onerror = no;
    r.onload = () => {
      const im = new Image();
      im.onerror = no;
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.8));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
function fmsg(text, bad) {
  const m = $('fmsg'); m.textContent = text;
  m.className = text ? 'rounded-xl p-3 text-sm font-medium ' + (bad ? 'err' : 'ok') : 'hidden';
}
function preview() {
  const src = draft.img || $('url').value.trim(), em = $('emoji').value.trim(), box = $('prev');
  const has = !!(src || em);
  box.classList.toggle('hidden', !has); box.classList.toggle('grid', has); $('clr').classList.toggle('hidden', !has);
  if (has) box.replaceChildren(visual({ img: src, e: em }, false));
}
function resetForm() { $('form').reset(); draft.img = ''; preview() }
function addMany(list) { // simpan, lalu masukkan ke antrean kuis
  const next = custom.concat(list);
  if (!write(KC, next)) return false;
  custom = next; buildPool(); sync(); renderList(); render();
  return true;
}
function removeQ(id) {
  custom = custom.filter(q => q.id !== id); write(KC, custom);
  buildPool(); sync(); renderList(); render();
}
function renderList() {
  const ul = $('list'); ul.replaceChildren(); $('cnt').textContent = custom.length;
  if (!custom.length) { const li = document.createElement('li'); li.className = 'mu text-sm'; li.textContent = 'Belum ada soal buatanmu.'; ul.append(li); return }
  custom.forEach(q => {
    const li = document.createElement('li'); li.className = 'card flex items-center gap-3 rounded-2xl p-2';
    const th = document.createElement('div'); th.className = 'stage grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl text-2xl'; th.append(visual(q, false));
    const tx = document.createElement('p'); tx.className = 'min-w-0 flex-1 truncate text-sm'; tx.textContent = q.t;
    const bd = document.createElement('span'); bd.className = 'rounded-full px-2 text-xs font-semibold text-white ' + (q.a ? 'bg-green-600' : 'bg-red-600'); bd.textContent = q.a ? 'Benar' : 'Salah';
    const del = document.createElement('button'); del.type = 'button'; del.className = 'btn2'; del.textContent = 'Hapus'; del.setAttribute('aria-label', 'Hapus soal: ' + q.t);
    del.onclick = () => { if (confirm('Hapus soal ini?')) removeQ(q.id) };
    li.append(th, tx, bd, del); ul.append(li);
  });
}

$('open').onclick = () => { fmsg(''); renderList(); $('manage').showModal() };
$('closeM').onclick = () => $('manage').close();
$('manage').onclick = e => { if (e.target === $('manage')) $('manage').close() };
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { draft.img = await toData(f); $('url').value = ''; fmsg(''); preview() }
  catch (err) { draft.img = ''; e.target.value = ''; fmsg('Gambar tidak bisa dibaca. Coba file JPG atau PNG lain.', true); preview() }
};
$('url').oninput = () => { draft.img = ''; $('file').value = ''; preview() };
$('emoji').oninput = preview;
$('clr').onclick = () => { $('file').value = ''; $('url').value = ''; $('emoji').value = ''; draft.img = ''; preview() };
$('form').onsubmit = e => {
  e.preventDefault();
  const img = draft.img || $('url').value.trim(), em = $('emoji').value.trim(), t = $('stmt').value.trim();
  if (!img && !em) return fmsg('Tambahkan gambar, alamat gambar, atau emoji.', true);
  if (!t) return fmsg('Pernyataan tidak boleh kosong.', true);
  const q = { id: newId(), e: em, img, t, a: document.querySelector('input[name=ans]:checked').value === '1', x: $('fx').value.trim() || 'Jawabanmu tepat!' };
  if (!addMany([q])) return fmsg('Penyimpanan browser penuh. Hapus beberapa soal bergambar atau pakai gambar yang lebih kecil.', true);
  resetForm(); fmsg('Soal tersimpan dan sudah masuk ke antrean kuis.');
};

/* ---------- Ekspor & impor soal buatan (JSON) ---------- */
$('bExport').onclick = () => {
  if (!custom.length) return fmsg('Belum ada soal buatanmu untuk diekspor.', true);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(custom, null, 1)], { type: 'application/json' }));
  a.download = 'soal-kuis.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('bImport').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const arr = JSON.parse(await f.text());
    const list = (Array.isArray(arr) ? arr : [])
      .filter(q => q && typeof q.t === 'string' && q.t.trim() && typeof q.a === 'boolean' && (q.img || q.e) && okImg(String(q.img || '')))
      .map(q => ({ id: newId(), e: String(q.e || '').slice(0, 8), img: String(q.img || ''), t: q.t.trim().slice(0, 200), a: q.a, x: String(q.x || 'Jawabanmu tepat!').slice(0, 250) }));
    if (!list.length) throw 0;
    if (!addMany(list)) return fmsg('Penyimpanan browser penuh, impor dibatalkan.', true);
    fmsg(`${list.length} soal berhasil diimpor.`);
  } catch (err) { fmsg('File tidak valid. Pakai file JSON hasil ekspor dari kuis ini.', true) }
};


/* ---------- Mulai ---------- */
if (!(S && Array.isArray(S.teams) && S.teams.length && Array.isArray(S.queue) && Array.isArray(S.done))) location.replace('index.html');
else {
  S.turn = (+S.turn || 0) % S.teams.length; S.secs = +S.secs || 20;
  custom = loadCustom(); buildPool(); sync(); render();
}
