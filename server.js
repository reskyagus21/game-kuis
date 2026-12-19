/* Server Kuis Benar atau Salah: tanpa dependensi, cukup `node server.js`.
   Tugasnya: membaca .env, menyajikan halaman, menyimpan gambar & soal buatan, dan menjalankan
   permainan (satu kumpulan soal untuk semua tim, batas waktu per soal, leaderboard). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const ROOT = __dirname;

/* ---------- .env ---------- */
try {
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || m[1] in process.env) continue; // variabel sistem lebih diutamakan daripada .env
    process.env[m[1]] = /^(".*"|'.*')$/.test(m[2]) ? m[2].slice(1, -1) : m[2].replace(/\s+#.*$/, '');
  }
} catch (e) { /* .env opsional: tanpa file ini dipakai nilai bawaan */ }

const num = (k, d, min, max) => { const n = parseFloat(process.env[k]); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d };
const bool = (k, d) => (process.env[k] || '') === '' ? d : /^(1|true|yes|on)$/i.test(process.env[k]);
const rnd = n => Math.floor(Math.random() * n);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]] } return a }

const HOST = process.env.HOST || '127.0.0.1';
const PORT = num('PORT', 3000, 1, 65535);
const UPLOAD_DIR = path.resolve(ROOT, process.env.UPLOAD_DIR || 'uploads');
const DATA_FILE = path.resolve(ROOT, process.env.DATA_FILE || 'data/soal.json');
const GAME_FILE = path.resolve(ROOT, process.env.GAME_FILE || 'data/game.json');
const AUDIO_DIR = path.join(ROOT, 'audio');
const MAX_BYTES = Math.round(num('UPLOAD_MAX_MB', 5, 0.1, 50) * 1024 * 1024);
const AUDIO_FILE = path.basename(process.env.BACKSOUND_FILE || 'backsound.mp3'); // basename: tidak bisa keluar dari audio/
const TEAM_MS = Math.round(num('TEAM_TIME_SECONDS', 300, 0, 7200) * 1000); // waktu tiap tim; 0 = tanpa batas
const MAX_TEAMS = Math.round(num('MAX_TEAMS', 8, 1, 20));
const PTS_OK = Math.round(num('POINTS_CORRECT', 4, -100, 100)); // poin untuk jawaban benar
const PTS_BAD = Math.round(num('POINTS_WRONG', -2, -100, 100)); // poin untuk jawaban salah
const PTS_PASS = Math.round(num('POINTS_PASS', -1, -100, 100)); // poin saat menekan Pass
const OVERTAKE_MS = Math.round(num('OVERTAKE_SECONDS', 4.5, 0, 15) * 1000); // lama animasi layar penuh saat tim menyalip; jam tim berhenti selama itu
const GRACE_MS = 1500; // jawaban yang sudah dikirim sebelum waktu tim habis tetap diterima walau tiba sedikit terlambat

/* Hanya nilai di sini yang dikirim ke browser (lewat /config.js). Jangan taruh rahasia di dalamnya. */
const publicConfig = () => ({
  teamSeconds: TEAM_MS / 1000,
  resultSeconds: num('RESULT_SECONDS', 2, 0, 10),
  pointsCorrect: PTS_OK, pointsWrong: PTS_BAD, pointsPass: PTS_PASS, timeupSound: Math.round(num('TIMEUP_SOUND', 3, 1, 5)), overtakeSeconds: OVERTAKE_MS / 1000,
  imageMaxPx: num('IMAGE_MAX_PX', 900, 100, 4000),
  maxTeams: MAX_TEAMS,
  pollSeconds: num('POLL_SECONDS', 2, 1, 30),
  backsound: {
    enabled: bool('BACKSOUND_ENABLED', true) && fs.existsSync(path.join(AUDIO_DIR, AUDIO_FILE)),
    src: '/audio/' + encodeURIComponent(AUDIO_FILE),
    volume: num('BACKSOUND_VOLUME', 0.3, 0, 1),
    defaultOn: bool('BACKSOUND_DEFAULT_ON', true)
  }
});

/* ---------- Penyimpanan ---------- */
for (const dir of [UPLOAD_DIR, path.dirname(DATA_FILE), path.dirname(GAME_FILE)]) fs.mkdirSync(dir, { recursive: true });
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) }
  catch (e) {
    if (e.code !== 'ENOENT') { try { fs.copyFileSync(file, file + '.bak') } catch (x) {} console.warn('Peringatan: ' + file + ' rusak, salinannya disimpan sebagai .bak') }
    return fallback;
  }
}
function writeJson(file, data) { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data, null, 1)); fs.renameSync(tmp, file) }

/* ---------- Bank soal: bawaan (js/questions.js, hanya dibaca server) + buatan (data/soal.json) ---------- */
function loadDefaults() {
  try {
    const raw = vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'questions.js'), 'utf8') + '\n;DEFAULT_RAW', {}, { timeout: 1000 });
    return Array.from(raw, (r, i) => { const [e, t, a, ...x] = String(r).split('|'); return { id: 'd' + i, e, img: '', t, a: a === '1', x: x.join('|') } });
  } catch (e) { console.error('Peringatan: js/questions.js tidak bisa dibaca: ' + e.message); return [] }
}
const DEFAULTS = loadDefaults(), DEF = new Map(DEFAULTS.map(q => [q.id, q]));
let questions = readJson(DATA_FILE, []); if (!Array.isArray(questions)) questions = [];
const save = () => writeJson(DATA_FILE, questions);
const find = id => DEF.get(id) || questions.find(q => q.id === id);
const allIds = () => DEFAULTS.map(q => q.id).concat(questions.map(q => q.id));

const httpError = (status, message) => Object.assign(new Error(message), { status });
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };
const UPLOAD_URL = /^\/uploads\/[a-f0-9]{16}\.(jpg|png|gif|webp)$/;

function sniff(b) { // kenali jenis gambar dari isinya, bukan dari klaim pengirim
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'jpg';
  const h = b.subarray(0, 4).toString('latin1');
  if (h === '\x89PNG') return 'png';
  if (h === 'GIF8') return 'gif';
  if (h === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
}
const removeImage = url => { if (UPLOAD_URL.test(url || '')) fs.unlink(path.join(UPLOAD_DIR, path.basename(url)), () => {}) };

function addQuestion(b) {
  const t = String(b.t || '').trim().slice(0, 200), e = String(b.e || '').trim().slice(0, 8);
  const x = String(b.x || '').trim().slice(0, 250);
  let img = String(b.img || '').trim(), buf = null, ext = '';
  if (!t) throw httpError(400, 'Pernyataan tidak boleh kosong.');
  if (typeof b.a !== 'boolean') throw httpError(400, 'Jawaban harus benar atau salah.');
  if (!img && !e) throw httpError(400, 'Tambahkan gambar, alamat gambar, atau emoji.');
  if (img.startsWith('data:')) {
    const m = /^data:image\/(?:jpeg|png|webp|gif);base64,/.exec(img.slice(0, 40));
    if (!m) throw httpError(400, 'Format gambar tidak didukung. Pakai JPG, PNG, WEBP, atau GIF.');
    buf = Buffer.from(img.slice(m[0].length), 'base64');
    if (buf.length > MAX_BYTES) throw httpError(413, 'Gambar terlalu besar (maks. ' + (MAX_BYTES / 1048576) + ' MB).');
    ext = sniff(buf);
    if (!ext) throw httpError(400, 'File gambar rusak atau tidak valid.');
  } else if (img && !/^https?:\/\/\S{1,2000}$/i.test(img)) {
    throw httpError(400, 'Alamat gambar harus diawali http:// atau https://.');
  }
  if (buf) { // simpan gambar sebagai file; yang dicatat di soal hanya alamatnya
    const name = crypto.randomBytes(8).toString('hex') + '.' + ext;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    img = '/uploads/' + name;
  }
  // id dari klien hanya diterima saat memindahkan soal lama dari browser
  const id = /^c[a-z0-9]{4,24}$/.test(b.id || '') && !questions.some(q => q.id === b.id) ? b.id : 'c' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
  const q = { id, e, img, t, a: b.a, x };
  questions.push(q); G.pool.splice(rnd(G.pool.length + 1), 0, id); // soal baru ikut diperebutkan di sisa permainan
  try { save(); saveGame() } catch (err) { questions.pop(); G.pool = G.pool.filter(i => i !== id); removeImage(img); throw err }
  return q;
}

function deleteQuestion(id) {
  const i = questions.findIndex(q => q.id === id);
  if (i < 0) throw httpError(404, 'Soal tidak ditemukan.');
  const [q] = questions.splice(i, 1);
  G.pool = G.pool.filter(x => x !== id); G.done = G.done.filter(x => x !== id);
  if (G.active && G.active.qid === id) G.active = null;
  save(); saveGame(); removeImage(q.img);
}

function exportAll() { // gambar disisipkan sebagai data URL agar file ekspor bisa dibawa ke perangkat lain
  return questions.map(({ e, img, t, a, x }) => {
    if (UPLOAD_URL.test(img)) {
      try { const f = path.join(UPLOAD_DIR, path.basename(img)); img = 'data:' + MIME[path.extname(f)] + ';base64,' + fs.readFileSync(f).toString('base64') } catch (err) { img = '' }
    }
    return { e, img, t, a, x };
  });
}

/* ---------- Permainan ----------
   Tim bermain satu per satu, sesuai urutan nama yang dimasukkan. Tiap tim mendapat TEAM_TIME_SECONDS untuk menjawab
   sebanyak-banyaknya dari satu kumpulan soal yang dipakai bersama; soal yang sudah dijawab tidak muncul lagi.
   Poin: benar = POINTS_CORRECT, salah = POINTS_WRONG, pass = POINTS_PASS.
   G.phase  : setup (belum ada tim) > ready (menunggu tim G.turn menekan mulai) > playing (jam tim berjalan) > finished
   G.pool   : soal yang belum diambil. Soal yang di-pass atau tertahan saat waktu habis kembali ke sini.
   G.active : soal yang sedang tampil untuk tim yang bermain (startedAt = awal stopwatch soal itu)
   G.done   : soal yang sudah dijawab
   G.event  : kejadian "tim menyalip" terakhir. Selama animasinya tampil (G.hold) jam tim dan stopwatch soal berhenti. */
let G;
const saveGame = () => writeJson(GAME_FILE, G);
const cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
const keyOf = name => name.toLowerCase();
const newTeam = name => ({ key: keyOf(name), name, points: 0, correct: 0, wrong: 0, passes: 0, timeMs: 0 });
const newGame = (round, names, eventSeq = 0) => ({ round, phase: names.length ? 'ready' : 'setup', turn: 0, deadline: 0, active: null, last: null, event: null, hold: 0, eventSeq, teams: names.map(newTeam), pool: shuffle(allIds()), done: [], lap: 1 });

function loadGame() {
  const g = readJson(GAME_FILE, null);
  if (!g || !Array.isArray(g.pool) || !Array.isArray(g.teams) || !['setup', 'ready', 'playing', 'finished'].includes(g.phase)) { G = newGame(1, []); return saveGame() } // juga untuk data versi lama
  const ids = new Set(allIds());
  g.round = +g.round || 1; g.turn = Math.max(0, Math.floor(+g.turn) || 0); g.deadline = +g.deadline || 0; g.last = null; g.event = null; g.hold = 0; g.eventSeq = +g.eventSeq || 0;
  g.teams = g.teams.filter(t => t && t.key && t.name).map(t => {
    const c = +t.correct || 0, w = +t.wrong || 0;
    return { key: t.key, name: t.name, points: t.points === undefined ? c * PTS_OK + w * PTS_BAD + (+t.passes || 0) * PTS_PASS : +t.points || 0, correct: c, wrong: w, passes: +t.passes || 0, timeMs: +t.timeMs || 0 };
  });
  g.lap = Math.max(1, Math.round(+g.lap) || 1);
  g.pool = g.pool.filter(i => ids.has(i)); g.done = (Array.isArray(g.done) ? g.done : []).filter(i => ids.has(i));
  g.active = g.phase === 'playing' && g.active && ids.has(g.active.qid) ? { qid: g.active.qid, startedAt: +g.active.startedAt || Date.now() } : null;
  if (!g.teams.length) g.phase = 'setup'; else if (g.turn >= g.teams.length) g.phase = 'finished';
  const seen = new Set(g.pool.concat(g.done, g.active ? [g.active.qid] : []));
  for (const id of allIds()) if (!seen.has(id)) g.pool.splice(rnd(g.pool.length + 1), 0, id); // soal baru dari questions.js
  G = g; saveGame();
}

function cleanNames(names) {
  if (!Array.isArray(names) || !names.length || names.length > MAX_TEAMS) throw httpError(400, `Masukkan 1 sampai ${MAX_TEAMS} nama tim.`);
  const out = [], seen = new Set();
  for (const raw of names) {
    const n = cleanName(raw);
    if (!n) throw httpError(400, 'Nama tim tidak boleh kosong.');
    if (seen.has(keyOf(n))) throw httpError(400, `Nama tim "${n}" dipakai dua kali.`);
    seen.add(keyOf(n)); out.push(n);
  }
  return out;
}
function setupGame(names) { G = newGame(G.round + 1, cleanNames(names), G.eventSeq); saveGame(); return stateOf() } // permainan baru dengan tim ini
function resetGame() { G = newGame(G.round + 1, G.teams.map(t => t.name), G.eventSeq); saveGame(); return stateOf() } // skor nol, daftar tim tetap

const avgOf = t => t.avgMs || Infinity; // tim yang belum menjawab dianggap paling lambat
function board() { // urutan leaderboard: poin, lalu jawaban benar terbanyak, lalu rata-rata waktu jawab tercepat, lalu urutan main
  return G.teams.map((t, i) => { const n = t.correct + t.wrong; return { key: t.key, name: t.name, idx: i, points: t.points, correct: t.correct, wrong: t.wrong, passes: t.passes, avgMs: n ? Math.round(t.timeMs / n) : 0 } })
    .sort((a, b) => b.points - a.points || b.correct - a.correct || (avgOf(a) - avgOf(b)) || a.idx - b.idx);
}
const evOut = ev => ev ? { ...ev, left: Math.max(0, ev.at + ev.ms - Date.now()) } : null;

function endTurn() { // soal yang sedang tampil dikembalikan ke kumpulan soal, giliran pindah ke tim berikutnya
  if (G.active) { G.pool.splice(rnd(G.pool.length + 1), 0, G.active.qid); G.active = null }
  G.turn++; G.deadline = 0; G.phase = G.turn >= G.teams.length ? 'finished' : 'ready';
}
function refill(avoid) { // soal habis: semua soal diacak ulang dan dipakai lagi (putaran berikutnya); false bila memang tidak ada soal
  const all = allIds(); if (!all.length) return false;
  const last = avoid || G.done[G.done.length - 1];
  G.pool = shuffle(all); G.done = []; G.lap++;
  if (G.pool.length > 1 && G.pool[0] === last) G.pool.push(G.pool.shift()); // soal pertama putaran baru tidak sama dengan soal terakhir sebelumnya
  return true;
}
function finishAll() { G.turn = G.teams.length; G.phase = 'finished'; G.deadline = 0; G.active = null } // tidak ada soal tersisa
function sweep() { // dijalankan di setiap permintaan: menutup giliran yang waktunya habis
  if (G.phase !== 'playing') return;
  const now = Date.now();
  if (!G.active && !G.pool.length) { if (!refill()) finishAll(); saveGame() }
  else if (G.deadline && now > G.deadline && (!G.active || now > G.deadline + GRACE_MS)) { endTurn(); saveGame() }
}

function startTurn() {
  sweep();
  if (G.phase === 'ready') { G.phase = 'playing'; G.deadline = TEAM_MS ? Date.now() + TEAM_MS : 0; G.active = null; saveGame() }
  else if (G.phase !== 'playing') throw httpError(409, G.phase === 'finished' ? 'Permainan sudah selesai.' : 'Belum ada tim terdaftar.');
  return stateOf();
}
function questionOut() { // jawaban sengaja tidak dikirim ke browser. elapsedMs negatif = stopwatch baru mulai setelah animasi menyalip selesai
  const q = find(G.active.qid);
  return { phase: G.phase, question: { id: q.id, e: q.e, img: q.img, t: q.t }, elapsedMs: Date.now() - G.active.startedAt };
}
function assign() { // memastikan ada soal aktif; false bila soal habis
  if (!G.active) {
    if (!G.pool.length && !refill()) { finishAll(); saveGame(); return false }
    G.active = { qid: G.pool.shift(), startedAt: Math.max(Date.now(), G.hold) }; saveGame();
  }
  return true;
}
function nextFor() {
  sweep();
  if (G.phase !== 'playing' || !assign()) return { phase: G.phase };
  return questionOut();
}
function passFor(qid) { // soal dikembalikan ke urutan paling belakang, tim langsung mendapat soal lain
  sweep();
  if (G.phase !== 'playing') throw httpError(409, 'Giliran belum berjalan.');
  if (G.deadline && Date.now() > G.deadline) throw httpError(409, 'Waktu giliran sudah habis.');
  if (typeof qid !== 'string' || !G.active || G.active.qid !== qid) throw httpError(409, 'Soal ini sudah tidak aktif.');
  const pid = G.active.qid; G.active = null; if (G.pool.length) G.pool.push(pid); else refill(pid); G.teams[G.turn].passes++; G.teams[G.turn].points += PTS_PASS; // pass mengurangi poin
  assign(); saveGame();
  return questionOut();
}
function answerFor(qid, ans) {
  if (typeof qid !== 'string' || typeof ans !== 'boolean') throw httpError(400, 'Data jawaban tidak valid.');
  sweep();
  if (G.last && G.last.qid === qid) return G.last.res; // pengiriman ganda: hasilnya tetap yang pertama
  if (G.phase !== 'playing' || !G.active || G.active.qid !== qid) throw httpError(409, 'Soal ini sudah tidak aktif.');
  const q = find(qid), t = G.teams[G.turn], now = Date.now(), ms = Math.max(0, now - G.active.startedAt), correct = ans === q.a, pts = correct ? PTS_OK : PTS_BAD;
  const before = board().map(x => x.key), pts0 = t.points;
  correct ? t.correct++ : t.wrong++; t.points += pts; t.timeMs += ms;
  G.done.push(qid); G.active = null;
  // jawaban salah tidak dibocorkan: kunci dan penjelasan hanya dikirim untuk jawaban benar
  const res = correct ? { qid, correct, points: pts, ms, x: q.x === 'Jawabanmu tepat!' ? '' : q.x } : { qid, correct, points: pts, ms };
  const after = board(), i0 = before.indexOf(t.key), i1 = after.findIndex(x => x.key === t.key);
  const passed = after.filter((x, j) => j > i1 && before.indexOf(x.key) < i0); // tim yang tadinya di atas, sekarang di bawah tim ini
  if (OVERTAKE_MS && passed.length) { // tim menyalip tim lain
    const o = passed[0];
    G.event = { id: ++G.eventSeq, at: now, ms: OVERTAKE_MS, who: t.name, whoPos: i1 + 1, pts0, pts1: t.points, other: o.name, otherPos: after.indexOf(o) + 1, otherPts: o.points, extra: passed.length - 1 };
    G.hold = now + OVERTAKE_MS; if (G.deadline && now <= G.deadline) G.deadline += OVERTAKE_MS; // jam tim berhenti selama animasi
    res.event = evOut(G.event);
  }
  G.last = { qid, res };
  sweep(); saveGame(); // bila jam tim sudah lewat saat jawaban ini masuk, giliran berakhir sekarang
  return res;
}
function endFor() { // tim mengakhiri giliran lebih awal
  sweep();
  if (G.phase !== 'playing') throw httpError(409, 'Giliran belum berjalan.');
  endTurn(); saveGame();
  return stateOf();
}

function stateOf() {
  sweep();
  const total = allIds().length, remaining = G.pool.length + (G.active ? 1 : 0), over = G.phase === 'finished' || !G.teams.length, now = Date.now();
  const teams = board().map(({ key, ...t }) => ({ ...t, playing: G.phase === 'playing' && t.idx === G.turn, current: !over && t.idx === G.turn }));
  return {
    round: G.round, phase: G.phase, turn: G.turn, current: over ? null : G.teams[G.turn].name, roster: G.teams.map(t => t.name),
    started: G.phase === 'playing' || G.phase === 'finished' || (G.phase === 'ready' && G.turn > 0),
    teamSeconds: TEAM_MS / 1000, secondsLeft: G.phase === 'playing' && G.deadline ? Math.max(0, (G.deadline - now) / 1000) : null,
    active: G.phase === 'playing' && G.active ? G.active.qid : null, // layar lain memakainya untuk mengikuti soal yang sedang tampil
    event: G.event && G.event.at + G.event.ms > now ? evOut(G.event) : null, // animasi menyalip yang masih berlangsung
    total, remaining, answered: total - remaining, lap: G.lap, finished: G.phase === 'finished', teams
  };
}

loadGame();

/* ---------- HTTP ---------- */
function send(res, code, obj, extra) {
  const body = typeof obj === 'string' ? obj : JSON.stringify(obj);
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) }, extra));
  res.end(body);
}
function readBody(req, limit, tooBig) {
  return new Promise((ok, no) => {
    const parts = []; let n = 0, over = false;
    req.on('data', c => { n += c.length; if (n > limit) { if (!over) { over = true; no(httpError(413, tooBig || 'Data terlalu besar.')) } } else parts.push(c) });
    req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
    req.on('error', no);
  });
}
async function postJson(req, limit, tooBig) {
  // wajib application/json: permintaan lintas situs bertipe text/plain tidak bisa mengubah data
  if (!/^application\/json/i.test(req.headers['content-type'] || '')) throw httpError(415, 'Content-Type harus application/json.');
  let b; try { b = JSON.parse(await readBody(req, limit, tooBig)) } catch (e) { throw e.status ? e : httpError(400, 'Data tidak valid.') }
  return b && typeof b === 'object' && !Array.isArray(b) ? b : {};
}

/* Hanya halaman dan folder ini yang disajikan. .env, server.js, dan data/ tidak pernah disajikan.
   js/questions.js berisi kunci jawaban, jadi tidak ada di daftar JS publik (hanya dibaca server). */
const PAGES = { '/': 'index.html', '/index.html': 'index.html', '/kuis': 'kuis.html', '/kuis.html': 'kuis.html', '/suara': 'suara.html', '/suara.html': 'suara.html' };
const JS_PUBLIC = new Set(['common.js', 'sfx.js', 'setup.js', 'app.js']);
const PUBLIC = { '/css/': path.join(ROOT, 'css'), '/js/': path.join(ROOT, 'js'), '/audio/': AUDIO_DIR, '/uploads/': UPLOAD_DIR };
function locate(pathname) {
  if (PAGES[pathname]) return path.join(ROOT, PAGES[pathname]);
  for (const [prefix, dir] of Object.entries(PUBLIC)) {
    if (!pathname.startsWith(prefix)) continue;
    if (prefix === '/js/' && !JS_PUBLIC.has(pathname.slice(prefix.length))) return null;
    const file = path.resolve(dir, pathname.slice(prefix.length));
    return file.startsWith(dir + path.sep) ? file : null;
  }
  return null;
}
function serveFile(req, res, file) {
  fs.stat(file, (err, st) => {
    const type = MIME[path.extname(file).toLowerCase()];
    if (err || !st.isFile() || !type) return send(res, 404, { error: 'Tidak ditemukan.' });
    const h = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': file.startsWith(UPLOAD_DIR + path.sep) ? 'public, max-age=31536000, immutable' : 'no-cache' };
    if (!st.size) { res.writeHead(200, Object.assign(h, { 'Content-Length': 0 })); return res.end() }
    let start = 0, end = st.size - 1, code = 200;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); // Safari wajib mendukung Range untuk memutar audio
    if (m && (m[1] || m[2])) {
      if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(end, +m[2]) } else start = Math.max(0, st.size - +m[2]);
      if (start > end) { res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }); return res.end() }
      code = 206; h['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
    }
    h['Content-Length'] = end - start + 1;
    res.writeHead(code, h);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
  });
}

async function route(req, res) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch (e) { throw httpError(400, 'Alamat tidak valid.') }
  if (pathname.includes('\0')) throw httpError(400, 'Alamat tidak valid.');
  const m = req.method, SMALL = 10000;

  if (pathname === '/config.js') return send(res, 200, 'window.APP_CONFIG=' + JSON.stringify(publicConfig()) + ';', { 'Content-Type': 'text/javascript; charset=utf-8' });

  if (pathname === '/api/state' && m === 'GET') return send(res, 200, stateOf());
  if (pathname === '/api/setup' && m === 'POST') return send(res, 200, setupGame((await postJson(req, SMALL)).names));
  if (pathname === '/api/game/start' && m === 'POST') { await postJson(req, SMALL); return send(res, 200, startTurn()) }
  if (pathname === '/api/game/next' && m === 'POST') { await postJson(req, SMALL); return send(res, 200, nextFor()) }
  if (pathname === '/api/game/pass' && m === 'POST') return send(res, 200, passFor((await postJson(req, SMALL)).qid));
  if (pathname === '/api/game/answer' && m === 'POST') { const b = await postJson(req, SMALL); return send(res, 200, answerFor(b.qid, b.answer)) }
  if (pathname === '/api/game/end' && m === 'POST') { await postJson(req, SMALL); return send(res, 200, endFor()) }
  if (pathname === '/api/reset' && m === 'POST') { await postJson(req, SMALL); return send(res, 200, resetGame()) }

  if (pathname === '/api/questions' && m === 'GET') return send(res, 200, questions);
  if (pathname === '/api/export' && m === 'GET') return send(res, 200, JSON.stringify(exportAll(), null, 1), { 'Content-Disposition': 'attachment; filename="soal-kuis.json"' });
  if (pathname === '/api/questions' && m === 'POST') return send(res, 201, addQuestion(await postJson(req, Math.ceil(MAX_BYTES * 1.4) + 20000, 'Gambar terlalu besar (maks. ' + (MAX_BYTES / 1048576) + ' MB).'))); // base64 sekitar 1,37 kali ukuran asli
  const del = /^\/api\/questions\/([^/]+)$/.exec(pathname);
  if (del && m === 'DELETE') { deleteQuestion(del[1]); return send(res, 200, { ok: true }) }

  if (pathname.startsWith('/api/')) throw httpError(404, 'Tidak ditemukan.');
  if (m !== 'GET' && m !== 'HEAD') throw httpError(405, 'Metode tidak diizinkan.');
  const file = locate(pathname);
  if (!file) throw httpError(404, 'Tidak ditemukan.');
  serveFile(req, res, file);
}

const server = http.createServer(async (req, res) => {
  try { await route(req, res) }
  catch (e) {
    if (!e.status) console.error(e);
    if (res.headersSent) return res.end();
    send(res, e.status || 500, { error: e.status ? e.message : 'Terjadi kesalahan pada server.' });
  }
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} sudah dipakai. Ganti PORT di file .env.` : e); process.exit(1) });
server.listen(PORT, HOST, () => {
  console.log(`Kuis berjalan di http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`Soal: ${DEFAULTS.length} bawaan + ${questions.length} buatan | Waktu tiap tim: ${TEAM_MS ? TEAM_MS / 1000 + ' detik' : 'tanpa batas'}`);
  console.log(`Poin: benar ${PTS_OK >= 0 ? '+' : ''}${PTS_OK}, salah ${PTS_BAD >= 0 ? '+' : ''}${PTS_BAD}, pass 0 | Animasi menyalip: ${OVERTAKE_MS ? OVERTAKE_MS / 1000 + ' detik' : 'mati'}`);
  console.log(`Gambar soal: ${UPLOAD_DIR}\nData: ${DATA_FILE}, ${GAME_FILE}`);
  if (bool('BACKSOUND_ENABLED', true) && !publicConfig().backsound.enabled) console.warn(`Peringatan: file backsound audio/${AUDIO_FILE} tidak ditemukan, musik latar dimatikan.`);
});