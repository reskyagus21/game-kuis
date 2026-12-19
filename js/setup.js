/* Halaman 1: memasukkan nama tim. Butuh common.js dan sfx.js. */
const box = $('teams'), MAX = CFG.maxTeams;
const count = () => box.children.length;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sg = n => n > 0 ? '+' + n : String(n);
let inProgress = false; // sudah ada permainan yang berjalan di server

function sync() { // nomor urutan main, tombol hapus, dan tombol tambah mengikuti jumlah baris
  [...box.children].forEach((row, i) => {
    const inp = row.querySelector('input'); inp.placeholder = 'Nama tim ' + (i + 1); inp.setAttribute('aria-label', 'Nama tim ' + (i + 1));
    row.querySelector('.num').textContent = i + 1;
    row.querySelector('button').classList.toggle('hidden', count() === 1);
  });
  $('addTeam').classList.toggle('hidden', count() >= MAX);
}
function addRow(value = '') {
  const row = document.createElement('div'); row.className = 'flex items-center gap-2';
  const no = document.createElement('span'); no.className = 'num fd self-stretch text-xl'; no.title = 'Urutan bermain'; no.setAttribute('aria-hidden', 'true');
  const inp = document.createElement('input'); inp.className = 'inp w-full'; inp.maxLength = 20; inp.value = value; inp.autocomplete = 'off';
  inp.oninput = () => $('err').classList.add('hidden');
  const del = document.createElement('button'); del.type = 'button'; del.className = 'btn2'; del.textContent = '✕'; del.setAttribute('aria-label', 'Hapus tim ini');
  del.onclick = () => { SFX.play('del'); row.remove(); sync() };
  row.append(no, inp, del); box.append(row); sync();
  return inp;
}
function fail(text) { const m = $('err'); m.textContent = text; m.classList.remove('hidden'); SFX.play('wrong') }

$('addTeam').onclick = () => { if (count() < MAX) { SFX.play('pop'); addRow().focus() } };
$('form').onsubmit = async e => {
  e.preventDefault();
  const names = [...box.querySelectorAll('input')].map(i => i.value.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!names.length) return fail('Isi minimal satu nama tim.');
  if (new Set(names.map(n => n.toLowerCase())).size !== names.length) return fail('Nama tim tidak boleh sama.');
  if (inProgress && !confirm('Permainan yang sedang berjalan akan dihapus beserta skornya. Mulai permainan baru?')) return;
  $('go').disabled = true;
  try { await api('POST', '/api/setup', { names }); SFX.play('start'); if (SFX.on()) await sleep(700); location.href = 'kuis.html' } // jeda singkat agar fanfare terdengar
  catch (err) { fail(err.message); $('go').disabled = false }
};

/* Aturan main tampil sebagai label berwarna */
(() => {
  const r = $('rules'), add = (cls, txt) => { const c = document.createElement('span'); c.className = 'chip ' + cls; c.textContent = txt; r.append(c) };
  add('tm', CFG.teamSeconds ? '⏱ ' + fmtDur(CFG.teamSeconds) + ' per tim' : '⏱ Tanpa batas waktu');
  add('ok2', '✓ Benar ' + sg(CFG.pointsCorrect) + ' poin'); add('bad', '✗ Salah ' + sg(CFG.pointsWrong) + ' poin'); add('bad', '⏭ Pass ' + sg(CFG.pointsPass ?? -1) + ' poin');
  $('info').textContent = (CFG.teamSeconds ? 'Jawab sebanyak-banyaknya sebelum waktu habis.' : 'Jawab sampai menekan "Akhiri giliran".') + ' Semua tim memakai satu kumpulan soal yang sama.';
})();

/* Judul besar: tiap huruf bergoyang bergantian; diklik = loncat + suara boing */
document.querySelectorAll('.wd').forEach(w => {
  [...w.dataset.t].forEach((ch, i) => { const s = document.createElement('i'); s.textContent = ch; s.style.setProperty('--i', i + (+w.dataset.o || 0)); s.setAttribute('aria-hidden', 'true'); w.append(s) });
});
$('hero').onclick = () => {
  const h = $('hero'); SFX.play('boing'); h.classList.remove('jump'); void h.offsetWidth; h.classList.add('jump');
  setTimeout(() => h.classList.remove('jump'), 1400);
};
const paintSnd = () => { const o = SFX.on(); $('snd').textContent = o ? '🔊' : '🔇'; $('snd').setAttribute('aria-pressed', String(o)) };
$('snd').onclick = () => { SFX.toggle(); paintSnd(); SFX.play('pop') };
paintSnd();

(async () => { // nama tim terakhir terisi otomatis; bila permainan masih berjalan, beri pilihan melanjutkan
  let s = null;
  try { s = await api('GET', '/api/state') } catch (e) { fail(e.message) }
  inProgress = !!(s && s.started);
  ((s && s.roster.length) ? s.roster.slice(0, MAX) : ['']).forEach(addRow);
  $('resume').classList.toggle('hidden', !inProgress);
  if (inProgress) {
    $('resumeTxt').textContent = `Permainan masih berjalan (${s.roster.join(', ')}). Lanjutkan, atau mulai permainan baru di bawah, yang menghapus skor.`;
    $('go').textContent = 'Mulai permainan baru';
  }
})();