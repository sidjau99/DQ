# Tema Jellyfin 12 — Hitam, Grafit & Merah

Tema Jellyfin Web berbasis ElegantFin dan ElegantFin JF12 Modern. Tema ini memakai palet hitam, grafit, dan merah, serta merapikan jarak logo film ke metadata pada tampilan desktop.

## Pemasangan

1. Buka **Dashboard → Branding → Custom CSS code**. Salin konfigurasi lama sebagai cadangan.
2. Tempel satu baris berikut, lalu klik **Save**. File ini sudah mengimpor empat stylesheet ElegantFin yang diperlukan. Jangan tambahkan impor yang sama lagi. Jika mempertahankan aturan CSS lain, letakkan semua `@import` di atas aturan tersebut.

   ```css
   @import url("https://cdn.jsdelivr.net/gh/sidjau99/DQ@27b09a5dc0b583839053545eefab9d75d143c31c/netflix-blackred-colors.css");
   ```

3. Di Jellyfin Web pada komputer, buka **Preferences → Display**. Pilih **Display mode: Desktop**, bukan **Desktop (Legacy)**, dan gunakan **Theme: Dark**. Pastikan **Disable server-provided custom CSS code** tidak dicentang.
4. Kembali ke Home dan muat ulang halaman (`Ctrl+R`). Jika tema tampil default di browser lain, cek pengaturan **Display** di browser itu juga. Tidak perlu mengubah konfigurasi jaringan atau me-restart server.

URL di atas menunjuk ke commit tertentu agar versi file tema DQ tidak berubah karena pembaruan atau cache cabang `main`. File tersebut masih memuat stylesheet ElegantFin dari cabang `main` upstream, jadi pemasangan tema tetap memerlukan akses ke jsDelivr.

## Carousel Home (opsional)

Tambahkan impor berikut di bawah impor tema utama, sebelum aturan CSS lain:

```css
@import url("https://cdn.jsdelivr.net/gh/sidjau99/DQ@27b09a5dc0b583839053545eefab9d75d143c31c/netflix-home-billboard.css");
```

**URL langsung JavaScript — Home Carousel**

<https://raw.githubusercontent.com/sidjau99/DQ/main/netflix-home-billboard.js>

1. Buka URL di atas dan salin **seluruh isi file**. Versi ini memperbaiki carousel yang hilang saat menu profil dibuka. Jika sebelumnya sudah menempel kode lama, ganti seluruh isinya dengan versi baru.
2. Buka **Dashboard → Plugins → JavaScript Injector**. Edit entri Home Billboard yang sudah ada, atau buat satu jika belum ada. Tempel kode ke kolom **JavaScript code**, bukan URL atau tag `<script>`. Pastikan entri aktif, lalu **Save**.
3. Kembali ke **Home** dan muat ulang biasa (`Ctrl+R`). CSS carousel saja tidak membuat carousel muncul.

## Backdrop halaman detail (opsional)

[nf-detail-backdrop.js](https://cdn.jsdelivr.net/gh/sidjau99/DQ@27b09a5dc0b583839053545eefab9d75d143c31c/nf-detail-backdrop.js) bisa diaktifkan terpisah melalui JavaScript Injector. Tema utama tidak membutuhkan kedua skrip ini.

Jangan impor `detail-logo-spacing.css` bersamaan dengan tema utama. Penyesuaian logo dan metadata film di desktop sudah ada di file utama.

## Jika tampilan kembali ke default

1. **Cek mode tampilan dulu.** Jika berubah ke **Desktop (Legacy)**, pilih kembali **Desktop**, lalu muat ulang.
2. **Cek isi yang disajikan server.** Buka `/Branding/Css` pada alamat Jellyfin yang sama (sertakan Base URL jika ada). Jika isinya satu baris `@import`, itu normal: endpoint ini menyajikan konfigurasi yang disimpan, bukan isi file CDN. Jika kosong, simpan ulang Custom CSS di Branding.
3. **Cek unduhan di browser yang bermasalah.** Buka **DevTools → Network**, muat ulang, lalu cari `netflix-blackred-colors.css` dan file ElegantFin. Respons dari `/Branding/Css` tidak menjamin browser berhasil mengunduh file CDN. Jika unduhan gagal, cek pesan error di Network.
4. **Jika yang hilang hanya carousel**, periksa `window.__nfElegantFinHomeBillboard === true` di Console pada tab Home. Jika `false`, periksa entri injektor dan pastikan kode skrip tersimpan. Jika `true` tetapi carousel tidak tampil, cek apakah Media Bar atau billboard lama sudah tampil: skrip ini menghindari dua banner aktif sekaligus.

## Palet utama

| Bagian | Warna |
| --- | --- |
| Latar | `#000` |
| Panel dan kartu | `#1a1a1a` / `#171717` |
| Garis pemisah | `#2a2a2a` |
| Teks utama dan sekunder | `#f2f2f2` / `#9c9c9c` |
| Aksen dan hover | `#e50914` / `#f6121d` |

Logo Jellyfin bawaan bisa tetap berwarna ungu/biru. Untuk membuatnya monokrom, tambahkan aturan berikut **setelah** semua impor CSS:

```css
:is(.headerLogo, .headerLogoImage, .headerLogo img) { filter: grayscale(1) brightness(1.45) contrast(1.06); }
```

Untuk mengembalikan tampilan sebelumnya, pulihkan salinan Custom CSS lama dan nonaktifkan add-on yang baru ditambahkan.
