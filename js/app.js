/* Kuis Benar atau Salah: halaman kuis. Tim bermain satu per satu; soal, kunci jawaban, jam tim, stopwatch soal,
   dan skor dipegang server. Halaman ini hanya menampilkan dan mengirim jawaban. Butuh common.js. */
const KC = 'kuis-soal-buatan-v1', KM = 'kuis-musik-v1';
const BS = CFG.backsound || {};
let S = { round: null, phase: 'setup', turn: 0, current: null, roster: [], teamSeconds: 0, secondsLeft: null, total: 0, remaining: 0, answered: 0, teams: [] }; // status dari server
let cur = null, flashing = false, lock = false, busy = false, timeUp = false, custom = [], draft = { img: '' };
let seenEvent = 0, podiumRound = null, reqId = 0, appliedId = 0; // seenEvent: kejadian menyalip terakhir yang sudah ditampilkan; // podiumRound: putaran yang podiumnya sudah dibuka; reqId: mencegah status lama menimpa yang baru
const T = { end: 0, qStart: 0, flash: 0, ovt: 0, ovt2: 0, chip: 0 }; // end: kapan jam tim habis; qStart: kapan stopwatch soal mulai (performance.now)
const okImg = s => !s || /^(data:image\/|https?:\/\/)/.test(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad = n => String(n).padStart(2, '0');
const mmss = sec => { const s = Math.max(0, Math.ceil(sec)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60) }; // jam tim: 04:59
const stopw = ms => { const t = Math.floor(Math.max(0, ms) / 100), s = Math.floor(t / 10); return pad(Math.floor(s / 60)) + ':' + pad(s % 60) + '.' + (t % 10) }; // stopwatch: 00:07.4
const sgn = n => n > 0 ? '+' + n : String(n);
const dtk = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' dtk';

/* ---------- Tampilan ---------- */
function show(view, title, text) {
  ['wait', 'ready', 'play', 'end'].forEach(v => $(v).classList.toggle('hidden', v !== view));
  if (view === 'wait') { $('wT').textContent = title; $('wP').textContent = text || '' }
}
function notice(text) { const m = $('note'); m.textContent = text; m.classList.toggle('hidden', !text) }
function emo(t) { const s = document.createElement('span'); s.textContent = t; s.className = 'leading-none'; s.setAttribute('aria-hidden', 'true'); return s }
function visual(q, big) { // gambar ditampilkan utuh (object-contain), tidak dipotong
  if (!q.img) return emo(q.e);
  const im = new Image();
  im.src = q.img; im.alt = big ? 'Gambar soal' : '';
  im.className = big ? 'max-h-[60vh] w-auto max-w-full object-contain' : 'h-full w-full object-contain';
  im.onerror = () => im.replaceWith(emo(q.e || '🖼️'));
  return im;
}
function setActs(on) { ['bT', 'bF', 'pass'].forEach(id => { $(id).disabled = !on }) }

/* ---------- Jam tim (hitung mundur) dan stopwatch soal ---------- */
function paintTeamTime(l) {
  const lim = S.teamSeconds, bar = $('tBar');
  $('tTime').textContent = lim ? mmss(l) : '∞';
  bar.parentElement.classList.toggle('hidden', !lim);
  const r = lim ? Math.min(1, Math.max(0, l / lim)) : 1;
  bar.style.width = r * 100 + '%';
  bar.className = 'h-full rounded-full transition-all duration-200 ease-linear ' + (r > .5 ? 'bg-emerald-500' : r > .25 ? 'bg-amber-500' : 'bg-red-500');
}
function tick() {
  paintTension();
  if (S.phase === 'playing' && S.teamSeconds && S.secondsLeft != null) {
    const l = Math.max(0, (T.end - performance.now()) / 1000);
    paintTeamTime(l);
    const sec = Math.ceil(l); if (sec > 0 && sec <= 10 && sec !== T.beep) { T.beep = sec; SFX.play(sec <= 3 ? 'tick2' : 'tick') } // 10 detik terakhir berbunyi tik
    if (l <= 0 && !timeUp) onTimeUp();
  }
  if (cur && !flashing) $('qtime').textContent = stopw(performance.now() - T.qStart);
}
function paintTension() { // detak jantung dan dengung makin cepat serta tegang seiring waktu tim menipis
  const live = S.phase === 'playing' && !timeUp && !document.hidden && $('ovt').classList.contains('hidden');
  if (!live) return SFX.calm();
  const l = Math.max(0, (T.end - performance.now()) / 1000);
  SFX.tension(S.teamSeconds ? 1 - Math.min(1, l / S.teamSeconds) : .3);
}
function duck(ms) { // musik latar dikecilkan sebentar agar suara waktu habis menonjol
  if (!bgm) return; const v = Math.min(1, Math.max(0, +BS.volume || 0));
  bgm.volume = v * .2; setTimeout(() => { bgm.volume = v }, ms);
}
async function onTimeUp() { // jam tim habis: tombol dikunci, lalu menunggu server menutup giliran
  timeUp = true; setActs(false); SFX.calm(); duck(3800); SFX.play('timeup');
  for (let i = 0; i < 12 && S.phase === 'playing'; i++) { await sleep(500); try { await refresh() } catch (e) { break } }
}

/* ---------- Backsound ---------- */
let bgm = null, musicOn = false;
function paintMusic() { const b = $('mute'); b.textContent = musicOn ? '🔊' : '🔇'; b.setAttribute('aria-pressed', String(musicOn)) }
function playMusic() { if (bgm && musicOn && !document.hidden) bgm.play().catch(() => {}) }
function initAudio() {
  if (!BS.enabled || !BS.src) { musicOn = SFX.on(); $('mute').classList.remove('hidden'); paintMusic(); $('mute').onclick = () => { musicOn = SFX.toggle(); paintMusic() }; return } // tanpa musik latar, tombol tetap mengatur efek suara
  bgm = new Audio(BS.src); bgm.loop = true; bgm.preload = 'auto';
  bgm.volume = Math.min(1, Math.max(0, +BS.volume || 0));
  bgm.onerror = () => $('mute').classList.add('hidden');
  musicOn = read(KM, BS.defaultOn !== false) === true;
  $('mute').classList.remove('hidden'); paintMusic();
  // browser melarang suara otomatis, jadi musik mulai saat pemain pertama kali mengetuk atau menekan tombol
  const arm = () => { playMusic(); ['click', 'keydown'].forEach(ev => removeEventListener(ev, arm)) };
  ['click', 'keydown'].forEach(ev => addEventListener(ev, arm));
  $('mute').onclick = () => { musicOn = !musicOn; write(KM, musicOn); musicOn ? playMusic() : bgm.pause(); paintMusic() };
}
document.addEventListener('visibilitychange', () => { if (!bgm) return; document.hidden ? bgm.pause() : playMusic() });

/* ---------- Status, leaderboard, dan layar ---------- */
async function refresh() {
  const id = ++reqId, s = await api('GET', '/api/state');
  if (id < appliedId) return; // respons lama yang terlambat tiba diabaikan
  appliedId = id;
  if (S.round !== null && s.round !== S.round) return location.reload(); // permainan diatur ulang dari perangkat lain
  S = s;
  if (s.secondsLeft != null) T.end = performance.now() + s.secondsLeft * 1000;
  handleEvent(s.event);
  notice(''); sync();
}
function sync() { // layar mengikuti fase di server: siap > bermain > selesai
  if (S.phase === 'setup') return location.replace('index.html'); // belum ada tim
  paintTop(); paintBoard();
  $('sDone').textContent = S.answered; $('sLeft').textContent = S.remaining;
  if ($('lb').open && S.phase !== 'finished') $('lbSub').textContent = `${S.answered} dari ${S.total} soal sudah terjawab.`;
  if (S.phase === 'ready') { if (!flashing) showReady() } // hasil jawaban terakhir dibiarkan tampil dulu
  else if (S.phase === 'finished') { if (!flashing) { showEnd(); if (podiumRound !== S.round) { podiumRound = S.round; openLb() } } }
  else if (!flashing && !busy && !timeUp && (!cur || (S.active && cur.q.id !== S.active))) { cur = null; load() } // juga mengikuti bila soal diganti dari perangkat lain
}
function paintTop() {
  const over = S.phase === 'finished';
  $('tName').textContent = over ? '🏁 Permainan selesai' : '👥 ' + S.current;
  $('tSub').textContent = over ? `${S.roster.length} tim bermain` : `Tim ke-${S.turn + 1} dari ${S.roster.length}` + (S.phase === 'ready' ? ', belum mulai' : '') + (S.lap > 1 ? `, soal putaran ke-${S.lap}` : '');
  paintTeamTime(S.phase === 'playing' ? Math.max(0, (T.end - performance.now()) / 1000) : S.phase === 'ready' ? S.teamSeconds : 0);
}
function paintBoard() {
  const ul = $('board'); ul.replaceChildren();
  const rk = ranks(), line = (cls, txt) => { const e = document.createElement('p'); e.className = cls; e.textContent = txt; return e };
  S.teams.forEach((t, i) => {
    const rank = rk[i], li = document.createElement('li'), no = document.createElement('span'), name = document.createElement('div'), pts = document.createElement('b');
    li.className = 'grid grid-cols-[2rem_1fr_auto] items-center gap-2 rounded-xl px-2 py-1.5' + (t.current ? ' stage font-semibold' : '');
    no.textContent = t.points > 0 && rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : rank;
    name.className = 'min-w-0';
    name.append(line('truncate', (t.playing ? '● ' : '') + t.name), line('mu text-xs font-normal', `${t.correct} benar, ${t.wrong} salah, ${t.passes} pass` + (t.avgMs ? `, rata-rata ${dtk(t.avgMs)}` : '')));
    pts.className = 'text-xl tabular-nums'; pts.textContent = t.points;
    li.append(no, name, pts); ul.append(li);
  });
}
function ranks() { // poin, jawaban benar, dan kecepatan sama = peringkat sama
  let r = 0, prev = '';
  return S.teams.map((t, i) => { const sig = t.points + '/' + t.correct + '/' + t.avgMs; if (sig !== prev) { r = i + 1; prev = sig } return r });
}

/* ---------- Tim menyalip: animasi layar penuh ----------
   Kejadiannya dihitung server dan dikirim ke semua layar. Selama animasi, server menghentikan jam tim
   dan stopwatch soal berikutnya, jadi tim yang baru mencetak poin tidak kehilangan waktu. */
function handleEvent(ev) {
  if (!ev || ev.id <= seenEvent) return;
  seenEvent = ev.id;
  if (ev.left >= 700) showOvertake(ev, ev.left);
}
function hideOvertake() {
  clearTimeout(T.ovt); clearTimeout(T.ovt2);
  $('ovt').classList.add('hidden'); $('ovt').replaceChildren();
  document.querySelector('main').inert = false;
}
function countUp(el, from, to, delay, dur) { // angka poin naik dari lama ke baru
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || from === to) { el.textContent = to; return }
  const t0 = performance.now() + delay;
  const step = now => { const k = Math.min(1, Math.max(0, (now - t0) / dur)); el.textContent = Math.round(from + (to - from) * k); if (k < 1 && el.isConnected) requestAnimationFrame(step) };
  requestAnimationFrame(step); setTimeout(() => { el.textContent = to }, delay + dur + 150);
}
function showOvertake(ev, left) {
  if (S.phase === 'finished') return; // saat selesai, podium yang tampil
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e };
  hideOvertake(); SFX.play('overtake');
  const root = el('div', 'ovt'), body = el('div', 'ovt-body'), rows = el('div', 'ovt-rows'), spark = el('div', 'ovt-spark'), colors = ['#facc15', '#f97316', '#38bdf8', '#a3e635', '#f472b6'];
  const row = (cls, pos, name, pts) => { const r = el('div', 'ovt-row ' + cls); r.append(el('span', 'pos', '#' + pos), el('span', 'nm', name), el('b', 'pt', pts)); return r };
  const win = row('ovt-win', ev.whoPos, ev.who, ev.pts0), lose = row('ovt-lose', ev.otherPos, ev.other, ev.otherPts);
  if (ev.pts1 > ev.pts0) win.append(el('span', 'ovt-delta', '+' + (ev.pts1 - ev.pts0)));
  rows.append(win, lose); // urutan baru: yang menyalip di atas; animasinya meluncur dari posisi lama
  for (let i = 0; i < 28; i++) {
    const d = el('i'), a = i / 28 * Math.PI * 2 + Math.random() * .3, r = 8 + Math.random() * 9;
    d.style.background = colors[i % colors.length];
    d.style.setProperty('--dx', (Math.cos(a) * r).toFixed(1) + 'rem'); d.style.setProperty('--dy', (Math.sin(a) * r).toFixed(1) + 'rem');
    d.style.setProperty('--w', (.2 + Math.random() * .25).toFixed(2) + 's'); d.style.setProperty('--t', (1.1 + Math.random() * .7).toFixed(2) + 's');
    spark.append(d);
  }
  body.append(el('div', 'ovt-ring'), spark, el('p', 'ovt-title', 'SALIP!'), el('p', 'ovt-sub', `${ev.who} menyalip ${ev.other}` + (ev.extra ? ` dan ${ev.extra} tim lain` : '')), rows);
  const bar = el('div', 'ovt-bar'); bar.append(el('i')); bar.style.setProperty('--ms', left + 'ms');
  root.append(el('div', 'ovt-rays'), body, bar);
  $('ovt').replaceChildren(root); $('ovt').classList.remove('hidden');
  document.querySelector('main').inert = true; // tombol di belakang animasi tidak bisa ditekan
  countUp(win.querySelector('.pt'), ev.pts0, ev.pts1, 1300, 800);
  T.ovt = setTimeout(() => { root.classList.add('out'); T.ovt2 = setTimeout(hideOvertake, 450) }, Math.max(0, left - 450));
}

/* ---------- Pop-up leaderboard; saat permainan selesai berisi podium ---------- */
function confetti() {
  const box = $('confetti'), colors = ['#f59e0b', '#ef4444', '#22c55e', '#3b82f6', '#a855f7', '#ec4899']; box.replaceChildren();
  for (let i = 0; i < 36; i++) {
    const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = colors[i % colors.length];
    p.style.setProperty('--w', (1.8 + Math.random() * 1.6).toFixed(2) + 's'); p.style.setProperty('--t', (2.2 + Math.random() * 1.8).toFixed(2) + 's');
    box.append(p);
  }
}
function renderPodium() { // juara 2, 1, 3 dari kiri ke kanan; batang naik satu per satu dari juara 3
  const top = S.teams.slice(0, 3), rk = ranks(), wrap = $('pods'); wrap.replaceChildren(); $('confetti').replaceChildren();
  const look = { 1: { h: 9, d: '1.4s', m: '🥇', bg: 'linear-gradient(#fbd24a,#e0a100)' }, 2: { h: 6.5, d: '.8s', m: '🥈', bg: 'linear-gradient(#dfe3e8,#aab2bb)' }, 3: { h: 4.5, d: '.2s', m: '🥉', bg: 'linear-gradient(#e6a56a,#b9692b)' } };
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); e.className = cls; e.textContent = txt; return e };
  (top.length === 1 ? [0] : top.length === 2 ? [1, 0] : [1, 0, 2]).forEach(i => {
    const t = top[i], L = look[rk[i]] || look[3], col = mk('div', 'flex min-w-0 max-w-28 flex-1 flex-col items-center', '');
    col.style.setProperty('--d', L.d);
    if (rk[i] === 1 && t.points > 0) col.append(mk('div', 'pod-crown text-3xl leading-none', '👑'));
    const nm = mk('p', 'pod-txt w-full truncate text-center text-sm font-semibold sm:text-base', t.name); nm.title = t.name;
    const bar = mk('div', 'pod-bar mt-1 flex w-full items-start justify-center rounded-t-xl pt-2 text-3xl', L.m); bar.style.height = L.h + 'rem'; bar.style.background = L.bg;
    col.append(nm, mk('p', 'pod-txt text-sm', `${t.points} poin`), bar); wrap.append(col);
  });
  if (top[0] && top[0].points > 0) { confetti(); SFX.play('win') }
}
function openLb() {
  hideOvertake();
  const done = S.phase === 'finished', dlg = $('lb'), b = $('lbReset');
  $('lbT').textContent = done ? '🎉 Hasil akhir' : '🏆 Leaderboard';
  $('lbSub').textContent = done ? endText() : `${S.answered} dari ${S.total} soal sudah terjawab.`;
  $('podium').classList.toggle('hidden', !done); $('confetti').replaceChildren();
  if (done) renderPodium();
  b.textContent = done ? 'Main lagi (reset leaderboard)' : 'Reset leaderboard';
  b.className = done ? 'btn-go px-5 py-2.5' : 'btn2';
  paintBoard();
  if (!dlg.open) dlg.showModal();
}
$('lbBtn').onclick = openLb;
$('podiumBtn').onclick = openLb;
$('lbClose').onclick = () => $('lb').close();
$('lb').onclick = e => { if (e.target === $('lb')) $('lb').close() };

function showReady() {
  clearFlash(); cur = null; timeUp = false; show('ready');
  const prev = S.teams.find(t => t.idx === S.turn - 1);
  $('rT').textContent = `Siap, ${S.current}?`;
  $('rP').textContent = (S.teamSeconds ? `Waktu ${fmtDur(S.teamSeconds)} untuk menjawab sebanyak-banyaknya.` : 'Tanpa batas waktu; tekan "Akhiri giliran" bila sudah selesai.')
    + ` Benar ${sgn(CFG.pointsCorrect)} poin, salah ${sgn(CFG.pointsWrong)} poin, pass ${sgn(CFG.pointsPass ?? -1)} poin. Tekan Pass untuk mengganti soal yang belum bisa dijawab.`;
  $('rPrev').classList.toggle('hidden', !prev);
  if (prev) $('rPrev').textContent = `${prev.name} selesai: ${prev.points} poin (${prev.correct} benar, ${prev.wrong} salah, ${prev.passes} pass).`;
  $('startBtn').textContent = 'Mulai giliran ' + S.current;
}
function endText() {
  const top = S.teams[0];
  if (!top || top.points <= 0) return 'Belum ada tim yang mendapat poin.';
  const w = S.teams.filter(t => t.points === top.points && t.correct === top.correct && t.avgMs === top.avgMs).map(t => t.name);
  return (w.length > 1 ? 'Seri! Pemenang: ' + w.join(', ') : 'Pemenang: ' + w[0]) + ` dengan ${top.points} poin` + (top.avgMs ? ` (rata-rata ${dtk(top.avgMs)} per soal).` : '.');
}
function showEnd() { clearFlash(); cur = null; timeUp = false; $('endTxt').textContent = endText(); show('end') }

/* ---------- Bermain ---------- */
function setQuestion(r) {
  cur = { q: r.question }; clearFlash(); show('play');
  $('pic').replaceChildren(visual(cur.q, true)); $('txt').textContent = cur.q.t;
  T.qStart = performance.now() - r.elapsedMs; $('qtime').textContent = stopw(r.elapsedMs); // stopwatch dari server, jadi aman saat halaman dimuat ulang
  setActs(!timeUp);
}
async function load() { // minta soal untuk tim yang sedang bermain
  if (busy) return; busy = true;
  try {
    const r = await api('POST', '/api/game/next', {});
    if (r.question) setQuestion(r); else await refresh(); // tanpa soal = giliran sudah berakhir atau soal habis
  } catch (e) { notice(e.message) }
  finally { busy = false }
}
function clearFlash() { clearTimeout(T.flash); flashing = false; $('flash').classList.add('hidden'); $('acts').classList.remove('hidden'); $('fT').textContent = ''; $('fX').textContent = '' }
function flashDone() { // lanjut ke soal berikutnya
  if (!flashing) return;
  clearFlash(); cur = null;
  if (S.phase === 'playing' && !timeUp) load(); else refresh().catch(e => notice(e.message));
}
function showFlash(r) { // jawaban benar: hasil tampil sebentar; jam tim tetap berjalan
  flashing = true; SFX.play('correct'); $('qtime').textContent = stopw(r.ms);
  if (!CFG.resultSeconds) return flashDone();
  $('flash').className = 'rounded-2xl p-4 ok';
  $('fT').textContent = `Benar! ${sgn(r.points)} poin (${dtk(r.ms)})`;
  $('fX').textContent = r.x || ''; $('fX').classList.toggle('hidden', !r.x);
  $('acts').classList.add('hidden'); $('flash').classList.remove('hidden');
  T.flash = setTimeout(flashDone, CFG.resultSeconds * 1000);
}
function showChip(r) { // jawaban salah: hanya label singkat, tanpa penjelasan dan tanpa menghentikan permainan
  const c = $('chip'); clearTimeout(T.chip); if (!r.pass) SFX.play('wrong');
  c.textContent = r.pass ? `⏭ Pass, ${sgn(r.points)} poin` : r.points ? `✗ Salah, ${sgn(r.points)} poin` : '✗ Salah';
  c.classList.remove('hidden'); T.chip = setTimeout(() => c.classList.add('hidden'), 1300);
}
async function submit(ans) {
  if (lock || !cur || flashing || timeUp) return; lock = true;
  try {
    const r = await api('POST', '/api/game/answer', { qid: cur.q.id, answer: ans });
    handleEvent(r.event);
    if (r.correct) showFlash(r);
    else { showChip(r); cur = null; load() } // salah: tanpa penjelasan, langsung soal berikutnya
    refresh().catch(() => {});
  } catch (e) {
    if (e.status === 409) { cur = null; notice('Soal ini sudah tidak aktif. Memuat soal berikutnya…'); await load() } else notice(e.message);
  } finally { lock = false }
}
async function pass() { // ganti soal; soal yang di-pass kembali paling belakang di kumpulan soal
  if (lock || !cur || flashing || timeUp) return; lock = true;
  try { setQuestion(await api('POST', '/api/game/pass', { qid: cur.q.id })); SFX.play('pass'); showChip({ pass: true, points: CFG.pointsPass ?? -1 }); refresh().catch(() => {}) }
  catch (e) { if (e.status === 409) { cur = null; await load() } else notice(e.message) }
  finally { lock = false }
}
$('bT').onclick = () => submit(true);
$('bF').onclick = () => submit(false);
$('pass').onclick = pass;
$('fNext').onclick = flashDone;
$('startBtn').onclick = async () => {
  try { timeUp = false; S = await api('POST', '/api/game/start', {}); T.beep = 0; SFX.play('start'); if (S.secondsLeft != null) T.end = performance.now() + S.secondsLeft * 1000; sync() }
  catch (e) { notice(e.message) }
};
$('endTurn').onclick = async () => {
  if (!confirm(`Akhiri giliran ${S.current} sekarang?`)) return;
  try { S = await api('POST', '/api/game/end', {}); clearFlash(); cur = null; sync() } catch (e) { notice(e.message) }
};
async function resetGame(ask) {
  if (ask && !confirm('Reset leaderboard?\nSkor semua tim dihapus, semua soal kembali ke awal, dan permainan mulai lagi dari tim pertama. Daftar tim tetap.')) return;
  try { S = await api('POST', '/api/reset', {}); if ($('lb').open) $('lb').close(); clearFlash(); cur = null; timeUp = false; sync() } catch (e) { notice(e.message) }
}
$('lbReset').onclick = () => resetGame(S.phase !== 'finished'); // setelah selesai tidak perlu konfirmasi
$('again').onclick = () => resetGame(false);

async function poll() { try { await refresh() } catch (e) { notice(e.message) } }

/* ---------- Tambah soal & gambar ---------- */
function toData(file, max = CFG.imageMaxPx) { // perkecil gambar (perbandingan tetap, tidak dipotong) sebelum dikirim ke server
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
async function addMany(list) { // kirim ke server (gambar disimpan sebagai file); soal baru ikut diperebutkan
  const saved = [];
  try { for (const q of list) saved.push(await api('POST', '/api/questions', q)) }
  finally { if (saved.length) { custom = custom.concat(saved); renderList(); refresh().catch(() => {}) } }
  return saved.length;
}
async function removeQ(id) {
  try { await api('DELETE', '/api/questions/' + encodeURIComponent(id)) } catch (e) { return fmsg(e.message, true) }
  custom = custom.filter(q => q.id !== id); renderList(); refresh().catch(() => {});
  if (cur && cur.q.id === id) { clearFlash(); cur = null; load() } // soal yang sedang tampil ikut dibatalkan server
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

$('open').onclick = async () => {
  fmsg('');
  try { const list = await api('GET', '/api/questions'); custom = Array.isArray(list) ? list.filter(q => q && q.id && q.t) : [] } catch (e) { fmsg(e.message, true) }
  renderList(); $('manage').showModal();
};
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
$('form').onsubmit = async e => {
  e.preventDefault();
  const img = draft.img || $('url').value.trim(), em = $('emoji').value.trim(), t = $('stmt').value.trim();
  if (!img && !em) return fmsg('Tambahkan gambar, alamat gambar, atau emoji.', true);
  if (!t) return fmsg('Pernyataan tidak boleh kosong.', true);
  const q = { e: em, img, t, a: document.querySelector('input[name=ans]:checked').value === '1', x: $('fx').value.trim() };
  const btn = e.submitter; if (btn) btn.disabled = true;
  try { await addMany([q]); resetForm(); fmsg('Soal tersimpan dan ikut diperebutkan di sisa permainan.') }
  catch (err) { fmsg(err.message, true) }
  finally { if (btn) btn.disabled = false }
};

/* ---------- Ekspor & impor soal buatan (JSON) ---------- */
$('bExport').onclick = () => {
  if (!custom.length) return fmsg('Belum ada soal buatanmu untuk diekspor.', true);
  const a = document.createElement('a'); a.href = '/api/export'; a.download = 'soal-kuis.json'; a.click(); // gambar ikut tersimpan di dalam file
};
$('bImport').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let list;
  try {
    const arr = JSON.parse(await f.text());
    list = (Array.isArray(arr) ? arr : [])
      .filter(q => q && typeof q.t === 'string' && q.t.trim() && typeof q.a === 'boolean' && (q.img || q.e) && okImg(String(q.img || '')))
      .map(q => ({ e: String(q.e || '').slice(0, 8), img: String(q.img || ''), t: q.t.trim().slice(0, 200), a: q.a, x: String(q.x || '').slice(0, 250) }));
    if (!list.length) throw 0;
  } catch (err) { return fmsg('File tidak valid. Pakai file JSON hasil ekspor dari kuis ini.', true) }
  try { fmsg(`${await addMany(list)} soal berhasil diimpor.`) } catch (err) { fmsg(err.message, true) }
};

/* ---------- Mulai ---------- */
async function migrateLocal() { // soal lama di browser (versi sebelum ada server) dipindahkan ke server, sekali saja
  const old = read(KC, []);
  if (!Array.isArray(old)) return;
  while (old.length) {
    const q = old[0];
    if (q && q.t && typeof q.a === 'boolean' && (q.img || q.e) && okImg(q.img || ''))
      await api('POST', '/api/questions', { id: q.id, e: q.e || '', img: q.img || '', t: q.t, a: q.a, x: q.x === 'Jawabanmu tepat!' ? '' : q.x || '' });
    old.shift(); write(KC, old);
  }
}
(async () => {
  initAudio();
  try { await migrateLocal() } catch (e) { console.warn('Pemindahan soal lama tertunda:', e.message) }
  await poll();
})();
setInterval(poll, Math.max(1, +CFG.pollSeconds || 2) * 1000);
setInterval(tick, 100);