# SlidePulse Studio

Demo PWA mobile-first untuk menyusun naskah, melihat contoh preview slide, dan mengunduh paket caption untuk unggah manual.

## Menjalankan

Buka `index.html` di browser untuk mencoba fitur demo. Untuk mengaktifkan service worker dan pemasangan PWA, sajikan folder ini melalui server lokal atau HTTPS (service worker tidak aktif saat halaman dibuka sebagai `file://`).

Contoh server lokal tanpa dependensi:

```sh
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000`.

Semua fitur bersifat demo lokal. Aplikasi belum terhubung ke akun media sosial, belum memublikasikan konten, dan tidak mengunggah berkas pilihan ke server. Pratinjau kamera memerlukan izin kamera dan hanya meminta video.
