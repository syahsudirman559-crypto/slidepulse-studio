# SlidePulse Studio

PWA mobile-first untuk membantu kreator menyiapkan naskah, identitas brand, dan materi konten. Aplikasi dapat dipasang dan shell-nya tetap tersedia offline setelah kunjungan pertama melalui HTTPS atau localhost.

## Fitur

- Logo SlidePulse yang lebih jelas, menu atas sticky, dan navigasi bawah.
- Editor Preview lokal untuk naskah dan slide gambar/video, termasuk render halaman PDF melalui pdf.js serta ekstraksi teks dan gambar dasar dari PPTX. Berkas tidak diunggah; TXT mengisi kolom Naskah, sedangkan nama berkas media tidak pernah dimasukkan ke naskah.
- Rekam suara atau pilih satu berkas audio lokal untuk Preview dan ekspor canvas ke MP4/WebM sesuai dukungan browser. Browser menentukan suara TTS yang tersedia; suara TTS browser tidak dapat dicampurkan ke rekaman canvas, sehingga audio hasil rekam/unggah diperlukan agar video unduhan memiliki suara.
- Naskah Inggris dapat diterjemahkan hanya pada browser yang menyediakan Web Translator API. Teks terjemahan per slide dan subtitle Sunda dapat diperiksa atau diedit sendiri. Pemutaran TTS Inggris memakai voice English US yang tersedia, tetapi pemilihan suara pria tertentu bergantung pada katalog voice perangkat.
- Halaman Brand dengan pratinjau logo, pemilih warna, gaya font, dan watermark. Gambar logo (maks. 1 MB) serta pengaturan yang disimpan hanya berada di localStorage perangkat ini.
- Halaman Wallet terpisah dengan saldo Rp0, pilihan top up bank/e-wallet, riwayat kosong, dan tarik dana. Wallet sepenuhnya demo: tidak memproses uang atau menyimpan data pembayaran.
- Halaman Live memiliki Live Demo lokal dan bagian Sambungan Platform YouTube/Facebook dengan validasi URL RTMP, input key tersembunyi, status server, tombol simpan/hapus/tes, serta label TikTok/Instagram "Belum tersedia". Stream key tidak ditulis ke localStorage, console, atau analytics; UI/API contract sudah ada, tetapi backend akun dan relay belum dipasang sehingga tombol sambungan dan Live Nyata tetap nonaktif. Kamera/mikrofon melalui WHIP hanya dimulai jika API menyatakan akun, koneksi, dan relay siap. Komentar serta penonton contoh hanya milik demo dan disembunyikan saat live nyata berjalan. Thumbnail gambar/PDF dibatasi 5 MB dan tidak diunggah. Jadwal live disimpan sebagai waktu di localStorage dan menampilkan countdown per detik; pengumuman yang berisi judul, deskripsi, jadwal, dan platform pilihan dapat disalin setelah jadwal disimpan. Tes mikrofon hanya meminta izin saat tombol ditekan, menampilkan level audio lokal, dan tidak merekam atau mengunggah. Pilihan, status simulasi, durasi, dan antrean live tersimpan di localStorage perangkat.
- Panel Bagikan ke Semua dengan pilihan tujuh platform, antrean berbagi yang status dan teks paketnya tersimpan di localStorage perangkat, salin caption otomatis, dan tautan ke situs resmi. Tiap posting tetap perlu dikonfirmasi pemilik akun di aplikasi platform.
- Berbagi file video/gambar melalui panel berbagi perangkat saat Web Share API mendukungnya. Berkas tidak diunggah langsung oleh SlidePulse.
- Persiapan paket konten berisi judul, caption, tagar, dan tautan produk opsional, serta instalasi PWA.

## Menjalankan secara lokal

Service worker dan pemasangan PWA memerlukan HTTPS atau `localhost`; jangan mengekspos server demo ke jaringan publik. Jalankan server hanya pada loopback:

```sh
npm install
npm run build
python3 -m http.server --bind 127.0.0.1 8000
```

Buka `http://127.0.0.1:8000`. `npm run build` membuat bundle pdf.js dan worker lokal yang dipakai untuk pratinjau PDF. Shell aplikasi dicache oleh service worker setelah halaman pertama berhasil dimuat. Membuka `index.html` langsung (`file://`) hanya mencoba UI; service worker tidak dapat berjalan pada skema tersebut.

## PWA dan hosting publik

Manifest `manifest.json` memakai URL relatif agar instalasi bekerja di root hosting maupun GitHub Pages pada path proyek. Situs publik repo ini disajikan melalui GitHub Pages di `https://syahsudirman559-crypto.github.io/slidepulse-studio/`; pengguna dapat membuka link tersebut tanpa login. Di Chrome Android, pilih **Install Aplikasi**; jika prompt tidak tersedia, gunakan menu ⋮ → **Tambahkan ke Layar Utama** atau **Install aplikasi**. Tombol **Bagikan Aplikasi** menyediakan tautan, WhatsApp, dan QR Code.

GitHub Pages sudah aktif untuk branch `main`; perubahan yang dipush ke branch tersebut dipublikasikan otomatis setelah pemeriksaan deployment selesai.

## Batasan dan keamanan demo

SlidePulse belum terhubung ke akun sosial melalui OAuth dan belum membuktikan siaran langsung ke YouTube/Facebook. UI API di bawah hanyalah kontrak; tidak ada backend akun, database kredensial, relay, atau proses forwarding di repo. Jangan memasukkan key produksi sebelum backend siap. Antrean berbagi membuka situs resmi dan membantu menyalin teks; pengguna tetap meninjau dan menekan Posting di tiap aplikasi. Berkas yang dipilih tetap lokal kecuali jika pengguna secara langsung memilih aplikasi tujuan dari panel berbagi sistem yang didukung browser. Jangan masukkan kata sandi, token platform, PIN, OTP, cookie, atau data kartu. Pembayaran sungguhan nantinya harus diproses mitra berlisensi seperti Midtrans/Xendit melalui backend aman; SlidePulse tidak menyimpan dana atau data kartu. Tidak ada API key atau secret di frontend.

## Status Live Nyata dan kontrak API

Backend login dan relay belum tersedia. Frontend memanggil API same-origin berikut; API harus menolak semua operasi mutasi tanpa sesi pengguna yang sah, pemeriksaan CSRF, dan limit permintaan. Status `Siap Live` hanya boleh dikembalikan setelah relay dan sambungan platform benar-benar lolos pemeriksaan:

- `GET /api/live/connections` mengembalikan `{ authenticated, relayAvailable, connections }`. Tiap koneksi hanya berisi `{ configured, keyLast4, status, errorCode? }`; jangan pernah mengembalikan stream key utuh.
- `PUT /api/live/connections/{youtube|facebook}` menerima `{ rtmpUrl, streamKey }`. Validasi ulang di server: URL harus `rtmp://` atau `rtmps://`, tanpa userinfo/query/hash; key jangan masuk URL, log, analytics, atau respons. Ikat record ke `userId` dari sesi terautentikasi (bukan ID dari body). Enkripsi key saat tersimpan, idealnya dengan envelope encryption/KMS, dan gunakan `userId` serta provider sebagai konteks/associated data.
- `DELETE /api/live/connections/{youtube|facebook}` dan `POST /api/live/connections/{youtube|facebook}/test` hanya boleh mengakses milik pengguna saat ini. Terapkan rate limit terpisah untuk simpan, hapus, tes, dan pembuatan sesi; batasi pesan error menjadi kode aman seperti `INVALID_RTMP_URL`, `RATE_LIMITED`, `RELAY_UNAVAILABLE`, atau `PROVIDER_REJECTED`.
- `POST /api/live/sessions` menerima judul, deskripsi, dan daftar platform terpilih; setelah memverifikasi pemilik koneksi serta relay, mengembalikan `{ sessionId, whipUrl, iceServers }`. Browser mengirim offer WebRTC/SDP ke WHIP dengan URL singkat tersebut; server meneruskan media ke RTMP YouTube/Facebook menggunakan key yang hanya tersedia di server. `DELETE /api/live/sessions/{sessionId}` menghentikan relay. Jangan mencatat URL WHIP bertoken atau SDP.
- Kontrak ini mengasumsikan cookie sesi `HttpOnly`, `Secure`, `SameSite` dan token CSRF yang disediakan di `<meta name="csrf-token">`. Semua pencarian dan perubahan credential harus dibatasi dengan `userId` sesi; jangan mempercayai ID akun dari browser.

## Menyiapkan relay (belum disediakan repo)

Gunakan HTTPS untuk aplikasi, WHIP, dan endpoint API. Di deployment backend/secret manager (bukan source code atau `.env` yang di-commit), siapkan konfigurasi sesuai implementasi relay: `APP_ORIGIN`, `DATABASE_URL`, `SESSION_COOKIE_SECRET`, `CSRF_SECRET`, `LIVE_CREDENTIAL_ENCRYPTION_KEY` (lebih baik KMS), `LIVE_RELAY_PUBLIC_URL`, `LIVE_RELAY_WHIP_URL`, `LIVE_RELAY_API_URL`, `LIVE_RELAY_API_TOKEN`, `LIVE_RELAY_TURN_URL`, `LIVE_RELAY_TURN_USERNAME`, dan `LIVE_RELAY_TURN_CREDENTIAL`. Aplikasi statis saat ini tidak membaca variabel tersebut; nama ini adalah kebutuhan konfigurasi untuk backend yang belum dibuat.

MediaMTX dapat dipakai sebagai titik awal untuk uji ingress WHIP lokal. Docker harus sudah berjalan:

```sh
docker run --rm --name slidepulse-mediamtx \
  -p 8889:8889 \
  -p 8189:8189/udp \
  bluenviron/mediamtx:1
```

Ini hanya menjalankan komponen ingest lokal; belum menghubungkan akun, mengenkripsi key, mengonfigurasi HTTPS/TURN, atau meneruskan stream ke platform. Sebelum live publik, backend perlu membuat sesi relay berumur terbatas dan worker MediaMTX/FFmpeg yang menerbitkan ke RTMP target memakai key server-side. Simpan secrets di secret manager, jangan menaruhnya di argumen proses, compose yang di-commit, log, atau contoh. Uji dengan akun/platform privat terlebih dahulu; jangan mengaktifkan tombol Live Nyata hingga ingest WHIP dan output RTMP sudah diverifikasi end-to-end.

Perkiraan kasar untuk H.264 720p30: 2–4 Mbps per output; 1080p30: 4–6 Mbps per output ditambah overhead. Satu sumber kamera memerlukan upload stabil sekitar bitrate sumber; server memerlukan egress kira-kira bitrate dikali jumlah tujuan (dua tujuan 1080p dapat memerlukan sekitar 8–12 Mbps). Remux tanpa transcode biasanya ringan; transcode software 720p30 dapat memakai sekitar 1–2 vCPU per output dan 1080p30 sekitar 2–4+ vCPU per output, bergantung codec/preset. Sediakan headroom, TURN bandwidth, penyimpanan log tanpa secret, dan biaya bandwidth cloud; ukur dengan beban nyata sebelum menetapkan kapasitas.
