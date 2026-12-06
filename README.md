# Jellyfin CSS — 4 Tema

Empat tema CSS mandiri (tanpa `@import`, tanpa dependensi CDN) untuk Jellyfin Web.
Masing-masing file bisa ditempel langsung ke kolom **Custom CSS**.

| File | Nuansa | Cocok untuk |
| --- | --- | --- |
| `01-aurora-glass.css` | Gelap glassmorphism, aksen indigo→magenta, kartu melayang | Setup malam, server dengan backdrop aktif |
| `02-cinema-black.css` | Hitam letterbox, emas 35mm, tipografi kapital | Movie night, koleksi film besar |
| `03-paper-light.css` | Kertas hangat, tipografi tinta, aksen terracotta | Ruang terang, siang hari, TV di ruang keluarga |
| `04-mocha-pastel.css` | Catppuccin Mocha, pastel lembut, sudut membulat | Pemakaian lama, mata nyaman |
| `05-netflix.css` | Flat #141414, merah Netflix, baris poster, banner di belakang | Kalau maunya terasa seperti Netflix |

## Cara pasang

1. **Server-wide:** `Dashboard → Branding → Custom CSS` (di 10.10 ke bawah ada di `Dashboard → General`).
2. Tempel seluruh isi salah satu file `.css` ke kolom tersebut, lalu **Save**.
3. `Ctrl + Shift + R` (atau `Cmd + Shift + R`) untuk hard refresh.
4. **Per-user:** `Settings → Display → Custom CSS` (centang "Disable server-provided custom CSS code" bila ingin tema berbeda dari server).

Tema hanya memengaruhi klien yang memakai **Jellyfin Web** (browser, Jellyfin Media Player, Android app yang berbasis WebView). Aplikasi native seperti Swiftfin / Infuse / Findroid tidak terpengaruh.

## Menyesuaikan

Setiap file punya blok `:root` di bagian atas — cukup ubah variabel di sana:

- `--ag-accent`, `--cb-gold`, `--pl-accent`, `--cm-mauve` → warna aksen utama
- `--ag-radius`, `--cb-radius`, `--pl-radius`, `--cm-radius` → kebulatan kartu
- `--ag-bg`, `--cb-bg`, `--pl-paper`, `--cm-base` → warna latar
- `--ag-blur` → kekuatan blur header (turunkan bila perangkat lemah)

Untuk tema gelap, pastikan **Settings → Display → Theme** diset **Dark**; untuk `03-paper-light.css` set **Light**.

## Banner item & aktor

`05-netflix.css` memaksa backdrop tampil penuh di belakang konten halaman detail — termasuk halaman aktor — lalu menimpanya dengan scrim gelap supaya judul, metadata, dan biografi tetap terbaca. Supaya banner benar-benar muncul:

1. Aktifkan **Settings → Display → Backdrops** (Jellyfin tidak memuat gambar backdrop kalau opsi ini mati).
2. Pastikan item/aktor punya gambar **Backdrop** di metadata (bukan hanya Primary/Portrait).
3. Refresh dengan Ctrl+Shift+R.

Untuk halaman aktor, banner akan tampil di belakang potret dan bio; panel abu-abu bawaan dibuat transparan agar gambar tembus.

## netflix.js — billboard & Top 10 (butuh JS injector)

`netflix.js` menambahkan dua hal yang tidak bisa dikerjakan CSS:

- **Billboard berputar** di home: mengambil 5 item Movie/Series pertama, memakai backdrop asli dari API, ganti slide tiap 8 detik, dengan tombol Play + More Info dan dots.
- **Angka Top 10**: memberi nomor 1–10 pada section yang judulnya cocok (`topTenSection`, default "Recently Added").

Pasang lewat javascript injector (mis. File Transformation) supaya skrip ikut dimuat di jellyfin-web. Konfigurasi ada di objek `CFG` paling atas:

```js
var CFG = {
  billboard: true,
  rotateMs: 8000,          // jeda antar slide
  maxSlides: 5,
  topTen: true,
  topTenSection: 'Recently Added',
  topTenCount: 10
};
```

Catatan:
- Selector mengikuti jellyfin-web 10.10/10.11 (`.homeSectionsContainer`, `.section`, `.cardBox`). Kalau markup versi kamu beda, sesuaikan selector di `buildBillboard()` / `markTopTen()`.
- Tombol Play memakai `window.playbackManager` bila tersedia; kalau tidak, membuka halaman detail item.
- Angka Top 10 ditempel di dalam poster (bukan di gutter seperti Netflix) supaya layout grid Jellyfin tidak berubah.

## Billboard berputar lewat plugin Media Bar

CSS tidak bisa memutar item sendiri. Supaya billboard di home benar-benar berganti judul otomatis, pasang **Media Bar**:

1. `Dashboard → Plugins → Repositories` → tambahkan `https://www.iamparadox.dev/jellyfin/plugins/manifest.json`
2. Install **File Transformation** lalu **Media Bar**, restart Jellyfin.
3. Atur item unggulan di pengaturan Media Bar (pilih library/collection yang mau diputar).
4. `05-netflix.css` sudah menata `#slides-container`, tombol Play/More Info, dots, dan tipografinya agar cocok dengan tema ini.

Tanpa plugin, backdrop halaman tetap diberi gerak halus (Ken Burns) lewat animasi `nf-drift`.

## Top 10 & tombol Play

- **Angka besar ala Top 10** tidak punya elemen di Jellyfin standar; barisnya harus dibuat oleh plugin home-sections (mis. KefinTweaks / Home Sections). Tema ini menyiapkan badge merah TOP 10, tapi nomor peringkat besar hanya bisa muncul kalau barisnya memang ada.
- **Play memutar item berikutnya** adalah perilaku playback, bukan CSS. Untuk serial, aktifkan `Dashboard → Playback → Play next episode automatically`; film tidak punya "next" karena tidak ada urutan antrean.

## Catatan performa

`backdrop-filter: blur()` cukup berat di TV box / Raspberry Pi. Bila terasa patah-patah:

- Aurora Glass: turunkan `--ag-blur` ke `8px` atau hapus properti `backdrop-filter` di `.skinHeader`, `.dialog`, `.navDrawer`.
- Cinema Black / Paper Light: blur hanya di header, aman untuk sebagian besar perangkat.
- Mocha Pastel: blur ada di header; bisa dihapus dengan cara yang sama.

## Batasan

- Selector mengikuti markup Jellyfin Web 10.10/10.11. Bila Jellyfin merombak DOM di versi berikutnya, sebagian aturan bisa meleset (biasanya hanya kosmetik).
- Tema tidak mengubah artwork, metadata, atau perilaku server — hanya tampilan.
- Login page dan halaman admin ikut di-restyle; dialog bawaan Jellyfin tetap berfungsi.

## Jellyfin 12.x

Jellyfin 12 tetap memakai markup detail versi lama, tapi susunannya berubah:
`#itemDetailPage > #itemBackdrop` (40vh) + `.detailLogo` (absolute, 25vw × 16vh),
lalu `.detailPageWrapperContainer > .detailPagePrimaryContainer`, dengan poster
desktop `float:left; width:25vw; top:-12.96em` (sengaja ditarik menimpa backdrop).
Wrapper desktop juga punya `min-height:60vh`.

Akibatnya, item tanpa gambar Backdrop selalu menyisakan bidang hitam 40vh.
`netflix.js` mengisi `#itemBackdrop` dengan poster yang diblur
(`blur(26px) brightness(.42)`) dan menandai `#itemDetailPage.nf-fallback-backdrop`.
Kalau Jellyfin kemudian memasang backdrop asli, efek blur dilepas otomatis,
jadi item/aktor yang punya banner tetap tampil tajam.

Section 15 di CSS memakai selector 12.x: logo 22vw × 12vh, wrapper `min-height:0`,
`.detailPagePrimaryContainer` dan `.detailRibbon` transparan, plus scrim gradasi.

## Pasang lewat CDN (jsDelivr)

Repo: `https://github.com/sidjau99/DQ` (harus public).

```css
@import url("https://cdn.jsdelivr.net/gh/sidjau99/DQ@v1.1/05-netflix.css");
```

Untuk JS injector (File Transformation / plugin custom JS):

```js
// https://cdn.jsdelivr.net/gh/sidjau99/DQ@v1.1/netflix.js
```

Pakai tag versi (`@v1.1`), bukan `@main`: jsDelivr meng-cache branch sampai 7 hari,
sedangkan tag bisa di-purge kapan saja lewat `jsdelivr.com/tools/purge`.

## Changelog

- **v1.2** — halaman detail: layout dua kolom dirapikan lewat `netflix.js`
  (poster 260px, judul/tombol di kanan, tanpa `top:-12.96em`), backdrop fallback
  lebih terang (`blur(32px) brightness(.72) saturate(1.45)`), badge rating kosong
  di billboard disembunyikan.
- **v1.1** — dukungan jellyfin-web 12.x, fallback backdrop poster, dokumen CDN.

- **v1.3** — kalau item punya Backdrop asli, JS memakai gambar itu tanpa blur
  (tidak bergantung pada setting "Backdrops" di Display); poster diblur hanya
  untuk item yang benar-benar tidak punya backdrop. Lebar `.detailRibbon`
  dipaksa `flex:1 1 0%` supaya judul tidak kolaps ke lebar 0.

- **v1.4** — blur hanya menempel pada backdrop hasil fallback (`data-nf-blur`),
  backdrop asli tetap tajam; layout detail diterapkan ulang tiap refresh supaya
  tidak hilang kalau Jellyfin merender ulang blok info.

- **v1.5** — `.detailRibbon` tidak lagi `flex-basis:0` (yang membuat `.infoWrapper`
  selebar 0 dan judul ter-clip); `.infoWrapper` jadi `flex:0 0 auto` dan
  `.itemName` diizinkan wrap.

- **v1.6** — header detail dibangun sendiri oleh JS (`.nf-head`): judul, tahun,
  durasi, rating, skor, dan tombol Play dipindah ke sana; `.detailRibbon`
  bawaan disembunyikan. Ini menghindari clipping layout ribbon Jellyfin.

## Black & Red (2026-12)
`netflix-blackred-jf12.css` — same layout as `netflix-elegantfin-jf12.css`, but the palette is pure black surfaces, neutral graphite grays and a single red accent (`#e50914`). No purple or blue anywhere: the stock Jellyfin `#00a4dc` accent, the app bar tint and the violet logo gradient are all overridden. Import it instead of the older file:

```css
@import url("https://cdn.jsdelivr.net/gh/sidjau99/DQ@<commit>/netflix-blackred-jf12.css");
```

Companion script `netflix-home-billboard.js` needs no change.
