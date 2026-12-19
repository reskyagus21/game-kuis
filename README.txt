KUIS BENAR ATAU SALAH (MODE TIM BERGILIRAN)
===========================================
Cara pakai
1. Pasang Node.js versi 18 atau lebih baru (tidak perlu npm install, tanpa dependensi).
2. Di folder ini jalankan:  npm start   (atau: node server.js)
3. Buka alamat yang tampil di terminal, biasanya http://127.0.0.1:3000
   Buka lewat alamat itu, bukan dengan klik dua kali file HTML, karena soal, skor, dan waktu dipegang server.
   Perlu internet untuk Tailwind CDN dan font.

Cara bermain
- Halaman 1 (index.html): masukkan nama tim. Tim paling atas bermain lebih dulu.
- Halaman 2 (kuis.html): kuis dan leaderboard.
- Tim bermain SATU PER SATU. Giliran dimulai saat tombol "Mulai giliran" ditekan. Tiap tim mendapat waktu
  TEAM_TIME_SECONDS (bawaan 5 menit) untuk menjawab sebanyak-banyaknya. Jam tim ada di bagian atas layar.
- Tiap soal punya stopwatch sendiri (menghitung naik) yang mulai saat soal tampil.
- Tombol Pass mengganti soal yang belum bisa dijawab. Soal itu tidak dihitung salah dan masuk lagi ke urutan
  paling belakang kumpulan soal. Pass tidak mengurangi poin, tapi jam tim tetap berjalan.
- Semua tim memakai SATU kumpulan soal. Soal yang sudah dijawab tidak muncul lagi untuk tim mana pun.
  Contoh: dari 100 soal, bila tim A sudah menjawab 10 soal, sisa 90 soal diperebutkan tim lainnya.
- Skor: benar = 1 poin. Salah = 0 poin dan soalnya tidak muncul lagi. Hasil jawaban (dan penjelasan, bila ada)
  tampil sebentar sebelum soal berikutnya (RESULT_SECONDS). Jam tim tetap berjalan selama itu.
- Saat jam tim habis, soal yang sedang tampil ditarik kembali ke kumpulan soal (tidak dihitung salah),
  lalu layar menunggu tim berikutnya menekan "Mulai giliran". Tim juga boleh menekan "Akhiri giliran" lebih awal.
- Permainan selesai saat tim terakhir selesai, atau saat semua soal sudah terjawab (tim yang belum sempat main
  mendapat 0). Peringkat: poin benar terbanyak, lalu salah paling sedikit, lalu rata-rata waktu menjawab tercepat.
- Tombol "Reset leaderboard" (atau "Main lagi") menghapus skor, mengembalikan semua soal, dan mulai lagi dari
  tim pertama. Daftar tim tetap sama. Untuk mengganti tim, pakai tombol "Ganti tim".
- Jam dan stopwatch dihitung server, jadi memuat ulang halaman tidak mengulang waktu, dan jam tidak berhenti saat
  form "Tambah soal" dibuka.
- Layar ini satu layar bersama: halaman kuis yang dibuka di perangkat lain menampilkan permainan yang sama
  (berguna sebagai layar tonton), dan tombolnya juga berfungsi di semua perangkat.

Isi folder
- server.js           server: baca .env, kelola soal, giliran, jam, skor, dan simpan gambar
- .env                pengaturan. Ubah lalu jalankan ulang server.
- index.html          halaman 1: memasukkan nama tim
- kuis.html           halaman 2: kuis, leaderboard, tambah soal
- css/style.css       warna, tema terang/gelap, animasi
- js/common.js        fungsi bersama
- js/setup.js         logika halaman 1
- js/app.js           logika halaman 2 (tampilan, jam, stopwatch, musik, tambah soal)
- js/questions.js     100 soal bawaan beserta kunci jawaban. Hanya dibaca server, tidak dikirim ke browser.
                      Format: emoji|pernyataan|1 benar atau 0 salah|penjelasan
- audio/backsound.mp3 musik latar bawaan (ganti dengan lagu sendiri, lalu sesuaikan BACKSOUND_FILE)
- uploads/            gambar soal buatan (dibuat otomatis)
- data/soal.json      daftar soal buatan (dibuat otomatis)
- data/game.json      status permainan (dibuat otomatis, tetap ada setelah server dimatikan)

Pengaturan di .env
- HOST, PORT          alamat server. HOST=0.0.0.0 agar bisa dibuka dari perangkat lain.
- TEAM_TIME_SECONDS   waktu tiap tim (detik). 0 = tanpa batas waktu (giliran diakhiri dengan tombol).
- RESULT_SECONDS      lama hasil jawaban tampil. 0 = langsung lanjut.
- MAX_TEAMS           jumlah tim maksimal.
- POLL_SECONDS        seberapa sering layar memeriksa status.
- BACKSOUND_*         nyala/mati, nama file di folder audio/, volume 0-1, menyala saat pertama dibuka.
- UPLOAD_DIR, DATA_FILE, GAME_FILE, UPLOAD_MAX_MB, IMAGE_MAX_PX   lokasi simpan, batas ukuran, ukuran gambar.

Tampilan soal
- Layar lebar: gambar di kiri, soal di kanan (pernyataan, stopwatch, tombol Benar/Salah/Pass).
  Layar sempit (HP): gambar di atas, soal di bawahnya.
- Gambar selalu tampil utuh (tidak dipotong), disesuaikan ke ruang yang tersedia dengan perbandingan tetap.

Tambah soal
- Tombol "+ Tambah soal" di halaman kuis: unggah gambar, tempel URL gambar, atau pakai emoji.
- Gambar diperkecil (sesuai IMAGE_MAX_PX, perbandingan tetap) lalu disimpan sebagai file di folder uploads/.
- Soal baru langsung masuk ke sisa permainan. Menghapus soal yang sedang tampil membuat tim langsung mendapat soal lain.
- Ekspor/Impor: satu file JSON berisi soal beserta gambarnya (untuk cadangan).
- Soal permanen: tambahkan baris di js/questions.js lalu jalankan ulang server. Soal baru dari file itu
  otomatis masuk ke permainan yang sedang berjalan.

Keamanan
- Server belum memakai login: siapa pun yang bisa membuka alamatnya bisa menjawab, mereset leaderboard, dan
  menambah/menghapus soal. Biarkan HOST=127.0.0.1, atau pasang di belakang proteksi (VPN, reverse proxy dengan
  login) bila dibuka ke jaringan lain.
- Kunci jawaban soal bawaan tidak pernah dikirim ke browser. Kunci soal buatan bisa terbaca lewat menu Ekspor.
- Hanya halaman, css, js/common.js, js/setup.js, js/app.js, audio, dan uploads yang disajikan. .env, server.js,
  js/questions.js, dan data/ tidak bisa diakses dari browser.