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

Kalau memakai carousel Home, tambahkan satu baris setelahnya:

```css
@import url("https://cdn.jsdelivr.net/gh/sidjau99/DQ@<commit>/netflix-home-billboard.css");
```

dan dua script berikut di Custom JavaScript / File Transformation:

```js
// https://cdn.jsdelivr.net/gh/sidjau99/DQ@<commit>/netflix-home-billboard.js
// https://cdn.jsdelivr.net/gh/sidjau99/DQ@<commit>/nf-detail-backdrop.js
```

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

| File | Wajib? | Keterangan |
| --- | --- | --- |
| `netflix-blackred-colors.css` | ya | palet hitam / grafit / merah. Hanya variabel `:root`, tanpa selector tambahan |
| `netflix-home-billboard.css` | opsional | hanya selector `#nfHomeBillboard`; wajib kalau memakai script carousel |
| `netflix-home-billboard.js` | opsional | carousel Home (slide backdrop, Play / More Info, dots) |
| `nf-detail-backdrop.js` | opsional | memasang backdrop halaman detail dengan `tag` benar + fallback poster blur |
| `README.md` | — | dokumen ini |

Kalau hanya ingin warna, pakai `netflix-blackred-colors.css` saja. Dua script tidak menyentuh layout: billboard hanya menambah elemen di Home, backdrop hanya melukis `#itemBackdrop`.

## Catatan

- Header transparan + blur adalah perilaku upstream; file warna hanya menyetel `--headerColor`, `--headerBackground`, `--headerColorGradient`, dan `--appBarColor`.
- Logo Jellyfin yang aslinya gradasi violet/biru akan tetap violet kalau tidak ada aturan `filter: grayscale(1)`. File palet sengaja tidak memuat aturan itu (strict palette-only). Tambahkan satu baris berikut kalau ingin monokrom:

```css
:is(.headerLogo, .headerLogoImage, .headerLogo img) { filter: grayscale(1) brightness(1.45) contrast(1.06); }
```

- jsDelivr meng-cache branch `@main` sampai ~7 hari. Untuk hasil instan pakai commit SHA seperti contoh di atas, atau purge lewat `jsdelivr.com/tools/purge`.
