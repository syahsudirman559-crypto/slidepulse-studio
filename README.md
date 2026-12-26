# SlidePulse Studio

PWA mobile-first untuk membantu kreator menyiapkan naskah, identitas brand, dan materi konten. Aplikasi dapat dipasang dan shell-nya tetap tersedia offline setelah kunjungan pertama melalui HTTPS atau localhost.

## Fitur

- Logo SlidePulse yang lebih jelas, menu atas sticky, dan navigasi bawah.
- Preview naskah dengan rasio dan tema, serta pilihan voice-over, subtitle, musik, volume, dan mute. Semua audio/video di halaman Preview adalah demo tampilan; video sungguhan belum dirender.
- Halaman Brand dengan pratinjau logo, pemilih warna, gaya font, dan watermark. Gambar logo (maks. 1 MB) serta pengaturan yang disimpan hanya berada di localStorage perangkat ini.
- Halaman Wallet terpisah dengan saldo Rp0, pilihan top up bank/e-wallet, riwayat kosong, dan tarik dana. Wallet sepenuhnya demo: tidak memproses uang atau menyimpan data pembayaran.
- Halaman Live dengan pilihan YouTube, TikTok, Facebook, dan Instagram secara bersamaan, status demo per platform, durasi bersama, antrean tautan live resmi, judul/deskripsi, thumbnail gambar atau PDF lokal (halaman pertama), penghitung dan komentar contoh, serta kontrol audio demo. Thumbnail dibatasi 5 MB dan tidak diunggah. Jadwal live disimpan sebagai waktu di localStorage dan menampilkan countdown per detik; pengumuman yang berisi judul, deskripsi, jadwal, dan platform pilihan dapat disalin setelah jadwal disimpan. Tes mikrofon hanya meminta izin saat tombol ditekan, menampilkan level audio lokal, dan tidak merekam atau mengunggah. Pilihan, status simulasi, durasi, dan antrean live tersimpan di localStorage perangkat; jangan simpan stream key, kata sandi, token, OTP, atau secret lainnya.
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

## Batasan dan keamanan demo

SlidePulse belum terhubung ke akun sosial melalui OAuth, belum melakukan siaran sungguhan, dan belum merender video. Live multistream saat ini hanya demo; multistream sungguhan memerlukan server restream dan OAuth/stream key yang disimpan aman di backend. Antrean membuka situs resmi dan membantu menyalin teks; pengguna tetap meninjau dan menekan Posting di tiap aplikasi. Unggah langsung dan publikasi otomatis penuh memerlukan OAuth resmi serta backend aman. Berkas yang dipilih tetap lokal kecuali jika pengguna secara langsung memilih aplikasi tujuan dari panel berbagi sistem yang didukung browser. Jangan masukkan stream key, kata sandi, token platform, PIN, OTP, cookie, atau data kartu. Pembayaran sungguhan nantinya harus diproses mitra berlisensi seperti Midtrans/Xendit melalui backend aman; SlidePulse tidak menyimpan dana atau data kartu. Tidak ada API key atau secret di frontend.
