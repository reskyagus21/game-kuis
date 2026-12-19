/* Fungsi bersama untuk semua halaman (dimuat sebelum setup.js dan app.js) */
const $ = id => document.getElementById(id);
const CFG = Object.assign({ teamSeconds: 300, resultSeconds: 2, pointsCorrect: 4, pointsWrong: 1, overtakeSeconds: 4.5, imageMaxPx: 900, maxTeams: 8, pollSeconds: 2, backsound: {} }, window.APP_CONFIG); // dari .env lewat /config.js
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch (e) { return false } };

async function api(method, url, body) {
  let r;
  try { r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }) }
  catch (e) { throw Object.assign(new Error('Server tidak terhubung. Jalankan "npm start", lalu buka lewat alamat server (bukan membuka file HTML langsung).'), { status: 0 }) }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Terjadi kesalahan pada server (' + r.status + ').'), { status: r.status });
  return j;
}

/* Durasi untuk teks: 300 -> "5 menit", 90 -> "1 menit 30 detik" */
function fmtDur(sec) {
  const m = Math.floor(sec / 60), d = Math.round(sec % 60);
  return [m ? m + ' menit' : '', d || !m ? d + ' detik' : ''].filter(Boolean).join(' ');
}