# SlidePulse Studio

PWA mobile-first untuk membantu kreator menyiapkan naskah, identitas brand, dan materi konten. Aplikasi dapat dipasang dan shell-nya tetap tersedia offline setelah kunjungan pertama melalui HTTPS atau localhost.

## Fitur

- Logo SlidePulse yang lebih jelas, menu atas sticky, dan navigasi bawah.
- Preview naskah dengan rasio dan tema, serta pilihan voice-over, subtitle, musik, volume, dan mute. Semua audio/video di halaman Preview adalah demo tampilan; video sungguhan belum dirender.
- Halaman Brand dengan pratinjau logo, pemilih warna, gaya font, dan watermark. Gambar logo (maks. 1 MB) serta pengaturan yang disimpan hanya berada di localStorage perangkat ini.
- Halaman Wallet terpisah dengan saldo Rp0, pilihan top up bank/e-wallet, riwayat kosong, dan tarik dana. Wallet sepenuhnya demo: tidak memproses uang atau menyimpan data pembayaran.
- Halaman Live dengan pilihan platform, judul, deskripsi, thumbnail lokal, penghitung dan komentar contoh, serta kontrol audio demo. Tes mikrofon hanya meminta izin saat tombol ditekan, menampilkan level audio lokal, dan tidak merekam atau mengunggah.
- Persiapan paket caption untuk dibagikan secara manual dan instalasi PWA.

## Menjalankan secara lokal

Service worker dan pemasangan PWA memerlukan HTTPS atau `localhost`; jangan mengekspos server demo ke jaringan publik. Jalankan server hanya pada loopback:

```sh
python3 -m http.server --bind 127.0.0.1 8000
```

Buka `http://127.0.0.1:8000`. Shell aplikasi dicache oleh service worker setelah halaman pertama berhasil dimuat. Membuka `index.html` langsung (`file://`) hanya mencoba UI; service worker tidak dapat berjalan pada skema tersebut.

## Batasan dan keamanan demo

SlidePulse belum terhubung ke akun sosial, belum melakukan siaran sungguhan, belum merender video, dan tidak mengunggah berkas gambar yang dipilih. Jangan masukkan stream key, kata sandi, token platform, PIN, OTP, atau data kartu. Pembayaran sungguhan nantinya harus diproses mitra berlisensi seperti Midtrans/Xendit melalui backend aman; SlidePulse tidak menyimpan dana atau data kartu. Tidak ada API key atau secret di frontend.
