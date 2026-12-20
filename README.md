# Bot WA Node.js

Bot WhatsApp berbasis Baileys dengan autentikasi pairing code, GUI web untuk `.calculator`/`.info`, kalkulator aman tanpa `eval`, dan unduhan terbatas dari tautan publik YouTube, Instagram, serta TikTok.

> Gunakan unduhan hanya untuk konten yang Anda miliki atau yang memang Anda berizin unduh. Bot tidak mendukung konten privat, melewati login, DRM, atau proteksi akses. Patuhi hak cipta dan ketentuan layanan platform. Baileys adalah library tidak resmi; penggunaan otomatisasi WhatsApp dapat berisiko terhadap akun.

## Menjalankan

Perlu Node.js 20+, Python 3, FFmpeg, dan `yt-dlp` terbaru pada host. Di Linux, instal dependensi sistem tersebut melalui package manager host.

```sh
npm install
PHONE_NUMBER=6281234567890 PUBLIC_BASE_URL=https://bot.example.com npm start
```

`PHONE_NUMBER` adalah nomor WhatsApp dengan kode negara, tanpa `+`, spasi, atau tanda baca. Masukkan kode yang muncul di log pada **WhatsApp → Perangkat tertaut → Tautkan perangkat dengan nomor telepon**. Jangan bagikan kode pairing atau folder `.baileys_auth/`; folder tersebut berisi sesi login.

Set `PUBLIC_BASE_URL` ke URL publik HTTPS server agar tautan GUI yang dikirim bot dapat dibuka dari WhatsApp. Set `PORT` bila panel memerlukan port tertentu (default `3000`). Pastikan host menyediakan penyimpanan persisten untuk `.baileys_auth/`.

## Perintah WhatsApp

- `.info` — informasi bot dan alamat GUI.
- `.calculator` — tautan GUI kalkulator.
- `.calculator (12 + 5) * 3` — hitung langsung di chat.
- `.download <URL>` — unduh satu media publik, maksimal 45 MB dan durasi 10 menit.

GUI menyediakan tombol hitung dan tidak melakukan refresh otomatis. `GET /health` menyediakan health check.

## Deploy di Kiospanel

Buat aplikasi Node.js dengan Node 20+, unggah/checkout repository ini, lalu jalankan `npm install` saat build dan `npm start` saat aplikasi berjalan. Karena unduhan memakai `yt-dlp` dan FFmpeg, gunakan image Docker dari `Dockerfile` atau pastikan kedua program tersedia pada runtime Kiospanel. Atur environment variables `PHONE_NUMBER`, `PUBLIC_BASE_URL`, `PORT` sesuai panel; gunakan volume persisten untuk `.baileys_auth/`. Setelah server hidup, ambil pairing code dari log privat panel.

Konfigurasi dan kredensial Kiospanel/MCP tidak tersedia pada sesi ini, jadi proses deploy dan pairing langsung perlu dilakukan di panel Anda.

## Pengembangan

```sh
npm test
```
