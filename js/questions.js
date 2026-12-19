const DEFAULT_RAW = [
  // A. PROFIL PERUSAHAAN
  "🎂|Aniversary Maxplus berlangsung pada 28 September.|1|Maxplus resmi berdiri pada 28 September.",
  "🏷️|Maxplus Indonesia Anugrah adalah nama perusahaan. |0| yang benar adalah (Anugerah) dengan ge ",
  "🧑‍🤝‍🧑|Jumlah karyawan Maxplus adalah 108 orang.|1|Maxplus memiliki 108 orang karyawan.",
  "👑|CEO Maxplus adalah Pak Abang suluh husudo.|1|Pak Abang suluh husudo menjabat sebagai CEO.",
  "🪙|CFO Maxplus adalah Pak Lewi Verdatama Eka Putra.|0|CFO Maxplus adalah Pak Maretwo.",
  "🧰|VP Internal Support Maxplus adalah Pak Andry Nata Wijaya.|1|Pak Andry Nata Wijaya menjabat sebagai VP Internal Support.",
  "📣|VP Marketing and Sales Maxplus adalah Pak Lewi Verdatama Eka Putra.|1|Pak Lewi Verdatama Eka Putra menjabat sebagai VP Marketing and Sales.",
  "🏗️|VP IT Infrastructure Solution Maxplus adalah Pak Abdul Kudus.|1|Pak Abdul Kudus menjabat sebagai VP IT Infrastructure Solution.",
  "🎧|Manager Remote Support Maxplus adalah Pak Muhammad Idam Rafiqi.|1|Pak Muhammad Idam Rafiqi menjabat sebagai Manager Remote Support.",
  "📍|Di Suite berapa Kantor Maxplus berada |1|Lokasi kantor Maxplus adalah Lantai 2 Suite 201.",
  "🔗|Domain resmi Maxplus adalah Maxplus.com.|0|Domain resmi Maxplus adalah Maxplus.co.id.",
  "📞|Nomor telepon kantor Maxplus adalah (021) 5020-8798.|1|Nomor telepon kantor Maxplus adalah (021) 5020-8798.",
  "🧩|Jumlah ruangan di kantor Maxplus adalah 16.|1|Maxplus memiliki 16 ruangan.",

  // B. STRUKTUR ORGANISASI
  "🪪|Pak Agus bimantoro menjabat sebagai VP SOC.|1| Pak Agus bimantoro merupakan VP dari SOC.",
  "💵|Pak Lewi Verdatama Eka Putra menjabat sebagai CFO.|0|Pak Lewi Verdatama Eka Putra menjabat sebagai VP Marketing and Sales.",
  "🖧|Pak Abdul Kudus menjabat sebagai VP IT Infrastructure Solution.|1|Nama tersebut tercatat untuk jabatan VP IT Infrastructure Solution.",
  "🎩|Pak Abang suluh husudo menjabat sebagai CFO.|0|Pak Abang suluh husudo menjabat sebagai CEO.",
  "💳|Pak Maretwo menjabat sebagai CFO.|1|CFO Maxplus adalah Pak Maretwo.",
  "🛟|Pak Muhammad Idam Rafiqi merupakan Manager Remote Support.|1|Manager Remote Support adalah Pak Muhammad Idam Rafiqi.",
  "🏢|Ruangan VP SOC merupakan ruangan VP yang paling dekat dengan pintu masuk.|0|Ruangan VP Internal Support yang paling dekat dengan pintu masuk.",
  "🛡️|Ruangan VP SOC berada di antara VP Infrastructure Solution dan VP Internal Support.|0|VP Infrastructure Solution yang berada di antara VP SOC dan VP Internal Support.",
  "🖥️|Ruangan VP Infrastructure Solution terletak di antara VP SOC dan VP Internal Support.|1|VP Infrastructure Solution berada di antara kedua ruangan tersebut.",

  // C. RUANGAN DAN NOMOR VOIP
  "📞|Nomor VoIP CEO Room adalah 11.|1|CEO Room menggunakan nomor VoIP 11.",
  "📞|Nomor VoIP CFO Room adalah 13.|0|CFO Room menggunakan nomor VoIP 12.",
  "📞|Nomor VoIP 13 digunakan oleh Finance.|1|Finance menggunakan nomor VoIP 13.",
  "📞|Nomor VoIP 14 digunakan oleh VP Infrastructure Solution.|1|Nomor VoIP 14 digunakan oleh VP Infrastructure Solution.",
  "📞|Nomor VoIP 15 digunakan oleh VP SOC.|1|VP SOC menggunakan nomor VoIP 15.",
  "📞|Nomor VoIP 16 digunakan oleh Solution.|1|Solution menggunakan nomor VoIP 16.",
  "📞|Nomor VoIP 17 digunakan oleh Internal Support.|1|Internal Support menggunakan nomor VoIP 17.",
  "📞|Nomor VoIP 18 digunakan oleh SOC.|0|Nomor VoIP 18 digunakan oleh L2 x PM.",
  "📞|Nomor VoIP 19 digunakan oleh AM.|1|AM menggunakan nomor VoIP 19.",
  "📞|Nomor VoIP 20 digunakan oleh SOC.|1|SOC menggunakan nomor VoIP 20.",
  "📞|Nomor VoIP 21 digunakan oleh Ruang Meeting Kecil.|1|Ruang Meeting Kecil menggunakan nomor VoIP 21.",
  "📞|Nomor VoIP 22 digunakan oleh Ruang Telepon.|1|Ruang Telepon menggunakan nomor VoIP 22.",
  "📞|Nomor VoIP 99 digunakan oleh VP Internal Support.|1|VP Internal Support menggunakan nomor VoIP 99.",
  "☎️|Total perangkat VoIP di kantor adalah 15 unit.|0|Jumlah perangkat VoIP adalah 13 unit.",
  "🚪|Ruangan Server tidak memiliki perangkat VoIP.|1|Ruangan Server termasuk ruangan tanpa VoIP.",
  "🚪|Ruang Meeting Besar memiliki VoIP tanpa nomor VoIP.|1|Ruang Meeting Besar merupakan satu-satunya ruangan dengan kondisi tersebut.",
  "📞|Nomor VoIP VP SOC adalah 99.|0|Nomor VoIP VP SOC adalah 15.",

  // D. FASILITAS KANTOR
  "🔥|Jumlah APAR di kantor adalah 2 unit.|1|Maxplus memiliki 2 APAR.",
  "☎️|Jumlah perangkat VoIP di kantor adalah 13 unit.|1|Terdapat 13 perangkat VoIP.",
  "💧|Jumlah dispenser di kantor adalah 2 unit.|1|Maxplus memiliki 2 dispenser.",
  "🌬️|Jumlah pengatur AC kantor adalah 2 unit.|1|Terdapat 2 pengatur AC kantor.",
  
  // E. POSISI DAN KARAKTERISTIK RUANGAN
  "🚫|AM merupakan satu-satunya divisi yang tidak memiliki pintu.|1|AM adalah satu-satunya divisi tanpa pintu.",
  "🏃|Ruangan SOC merupakan ruangan yang paling dekat dengan pintu masuk kantor.|1|SOC adalah ruangan terdekat dengan pintu masuk kantor.",
  "🧭|Ruang Meeting Besar merupakan ruang meeting yang paling dekat dengan pintu masuk kantor.|1|Ruang Meeting Besar paling dekat dengan pintu masuk kantor.",
  "🪧|Ruang Meeting Kecil merupakan satu-satunya ruangan tanpa plan tarik/dorong.|1|Kondisi tersebut hanya dimiliki Ruang Meeting Kecil.",
  "➡️|Ruangan Internal Support berada di sebelah ruangan Server.|1|Internal Support berada di antara Server dan SOC.",
  "⬆️|Ruangan L2 & PM terletak di depan ruangan Internal Support.|1|L2 & PM berada di depan Internal Support.",
  "🧑‍🔧|Di sebelah kanan ruangan L2 & PM terdapat ruangan Support.|1|Ruangan Support berada di sebelah kanan L2 & PM.",


  "💦|Jumlah dispenser dan APAR adalah 5 unit.|0|2 dispenser ditambah 2 APAR menghasilkan 4.",

  // G. PERTANYAAN JEBakan DAN KETELITIAN
  "🔎|Ruang Telepon adalah satu-satunya ruangan yang memiliki kursi tanpa pemilik ruangan.|1|Kondisi tersebut hanya dimiliki Ruang Telepon.",
  "🖥️|Ruangan Server memiliki perangkat VoIP sendiri.|0|Ruangan Server termasuk ruangan tanpa VoIP.",
  "👥|Maxplus memiliki lebih dari 100 karyawan.|1|Jumlah karyawan Maxplus adalah 108 orang.",
  "🔝|Nomor VoIP tertinggi yang tercantum adalah 99.|1|VP Internal Support menggunakan nomor VoIP 99.",
  "📉|Jumlah APAR lebih sedikit daripada jumlah CCTV.|1|APAR berjumlah 2, sedangkan CCTV berjumlah 6.",
  "📈|Jumlah perangkat VoIP lebih banyak daripada jumlah CCTV.|1|VoIP berjumlah 13, sedangkan CCTV 6.",
  "🧾|Kantor Maxplus berada di Suite 202.|0|Kantor Maxplus berada di Suite 201.",

   // A. JEBakan DATA PERUSAHAAN
  "🗓️|Maxplus berdiri pada bulan Oktober.|0|Maxplus berdiri pada bulan September.",
  "👷|Jumlah karyawan Maxplus kurang dari 100 orang.|0|Jumlah karyawan Maxplus adalah 108 orang.",
  "🌐|Domain Maxplus menggunakan akhiran .com.|0|Domain resmi Maxplus adalah Maxplus.co.id.",
  "🛠️|Manager Remote Support Maxplus adalah Pak Muhammad Idam Rafiqi.|1|Pak Muhammad Idam Rafiqi merupakan Manager Remote Support.",
  "🗺️|Kantor Maxplus berada di Lantai 2 Suite 210.|0|Lokasi yang benar adalah Lantai 2 Suite 201.",

  // B. JEBakan NOMOR VOIP
  "🎤|Semua ruangan meeting memiliki perangkat VoIP |1|semua Ruang Meeting memiliki VoIP.",
  "#️⃣|Jumlah nomor VoIP yang ada adalah 13.|1|Terdapat 13 nomor VoIP yang tercatat.",

  // C. JEBakan FASILITAS
  "📡|Jumlah Access Point dan APAR jika digabungkan adalah 8.|0|4 Access Point ditambah 2 APAR menghasilkan 6.",
  "🍽️|Jumlah kursi makan lebih banyak daripada kursi tamu.|1|Kursi makan berjumlah 4, kursi tamu berjumlah 2.",
  "🚰|Jumlah dispenser lebih banyak daripada jumlah APAR.|0|Dispenser dan APAR masing-masing berjumlah 2.",
  "❄️|Jumlah pengatur AC sama dengan jumlah dispenser.|1|Keduanya berjumlah 2.",


  // D. JEBakan RUANGAN DAN POSISI
  "🏃‍♂️|Ruangan SOC adalah ruangan yang paling dekat dengan pintu masuk.|1|Ruangan SOC paling dekat dengan pintu masuk.",
  "🧭|Ruang Meeting Kecil adalah ruang meeting yang paling dekat dengan pintu masuk.|0|Ruang Meeting Besar yang paling dekat dengan pintu masuk.",
  "⬇️|Ruangan L2 & PM berada di belakang Internal Support.|0|Ruangan L2 & PM berada di depan Internal Support.",
  "☎️|Ruang Telepon merupakan satu-satunya ruangan tanpa kursi.|0|Ruang Telepon memiliki kursi.",
  "🏢|Ruang Server merupakan satu-satunya ruangan tanpa kursi.|1|Ruang Server tidak memiliki kursi.",
  "🏢|Semua ruangan di kantor Maxplus memiliki perangkat VoIP.|0|Ruang Server tidak memiliki VoIP.",
  "🔍|Semua Divisi di kantor Maxplus memiliki pintu masuk.|0|Ruangan AM menjadi satu-satunya pengecualian.",
  "👥|Remote Support Staff merupakan divisi dengan anggota paling banyak.|1|Remote Support Staff memiliki jumlah anggota terbanyak dibandingkan divisi lain.",
  "👥|Jumlah anggota Remote Support Staff lebih banyak dibandingkan divisi lainnya.|1|Remote Support Staff memiliki anggota terbanyak.",
  "👥|Divisi Finance mempunyai anggota perempuan terbanyak.|0|AM merupakan divisi dengan anggota perempuan paling banyak.",
  "👥|Divisi AM bukan divisi dengan anggota perempuan terbanyak.|0|AM merupakan divisi dengan anggota perempuan paling banyak.",
  
];