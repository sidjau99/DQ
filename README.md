# Jellyfin 12 — Black & Red palette

Tema Jellyfin 12 berbasis **ElegantFin + ElegantFin JF12 modern + classic-navbar + media-bar**.
Isi repo ini hanya menambahkan satu hal di atas stack tersebut: **palet warna** hitam / grafit / merah.
Tidak ada perubahan layout, ukuran, radius, posisi, maupun JavaScript.

## Yang dipakai sekarang

Custom CSS = keempat import upstream + satu blok `:root` warna:

```css
@import url("https://cdn.jsdelivr.net/gh/lscambo13/ElegantFin@main/Theme/ElegantFin-jellyfin-theme-build-latest-minified.css");
@import url("https://cdn.jsdelivr.net/gh/lscambo13/ElegantFin@main/Theme/assets/add-ons/media-bar-plugin-support-latest-min.css");
@import url("https://cdn.jsdelivr.net/gh/mihaif7/elegantfin-jf12@main/Theme/ElegantFin-jf12-modern-latest.css");
@import url("https://cdn.jsdelivr.net/gh/mihaif7/elegantfin-jf12@main/Theme/assets/add-ons/classic-navbar-latest.css");

@import url("https://cdn.jsdelivr.net/gh/sidjau99/DQ@43adb8ddbee000e42fa040f9f992737e05fd2fab/netflix-blackred-colors.css");
```

`netflix-blackred-colors.css` sudah memuat keempat import upstream, jadi bisa juga dipakai sebagai satu-satunya baris Custom CSS.

## Palet

| Variable | Nilai | Dipakai untuk |
| --- | --- | --- |
| `--nf-bg` | `#000` | latar halaman, drawer, gradient dasar |
| `--nf-panel` | `#1a1a1a` | panel, selector, kartu |
| `--nf-card` | `#171717` | isi kartu |
| `--nf-line` | `#2a2a2a` | border, divider |
| `--nf-text` | `#f2f2f2` | teks utama |
| `--nf-gray` | `#9c9c9c` | teks sekunder |
| `--nf-red` | `#e50914` | aksen (accent, progress, tombol submit) |
| `--nf-red-hi` | `#f6121d` | hover aksen |
| `--headerColor` | `rgb(0 0 0 / .34)` | tint header (translucent, blur tetap milik upstream) |

Ubah nilai di blok `:root` kalau mau nuansa lain; jangan menambah selector.

## Isi repo

| File | Status | Keterangan |
| --- | --- | --- |
| `netflix-blackred-colors.css` | **aktif** | palet hitam/merah, hanya variabel |
| `netflix-blackred-jf12.css` | legacy | versi lama yang juga mengubah header/pill/dialog — tidak dipakai lagi |
| `netflix-elegantfin-jf12.css` | legacy | tema Netflix merah versi awal (`#141414`) |
| `05-netflix.css` | legacy | tema flat Netflix untuk Jellyfin 10.x |
| `netflix-home-billboard.js` | opsional | carousel Home (`#nfHomeBillboard`), butuh CSS billboard di file legacy |
| `nf-detail-backdrop.js` | opsional | memasang backdrop halaman detail dengan `tag` yang benar + fallback poster blur |
| `netflix.js` | legacy | semua-dalam-satu (billboard + Top 10 + detail) — jangan digabung dengan dua script di atas |
| `netflix-movie-detail.js`, `actor-banner.js` | legacy | varian lama |

## Catatan

- Header transparan + blur adalah perilaku upstream; file warna hanya menyetel `--headerColor`, `--headerBackground`, `--headerColorGradient`, dan `--appBarColor`.
- Logo Jellyfin yang aslinya gradasi violet/biru akan tetap violet kalau tidak ada aturan `filter: grayscale(1)`. File palet sengaja tidak memuat aturan itu (strict palette-only). Tambahkan satu baris berikut kalau ingin monokrom:

```css
:is(.headerLogo, .headerLogoImage, .headerLogo img) { filter: grayscale(1) brightness(1.45) contrast(1.06); }
```

- jsDelivr meng-cache branch `@main` sampai ~7 hari. Untuk hasil instan pakai commit SHA seperti contoh di atas, atau purge lewat `jsdelivr.com/tools/purge`.
