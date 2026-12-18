# Portal GCSF2013 · Human Structure & Function

Portal ulang kaji kendiri untuk kursus **GCSF 2013**. Pelayan dibina dengan Google Apps Script dan menggunakan Google Sheets sebagai pangkalan data. Paparan boleh dibuka dalam dua cara:

1. **Aplikasi PWA** di GitHub Pages (`https://NAMA-ANDA.github.io/gcsf-2013-portal/`). Boleh dipasang pada telefon seperti aplikasi, kekal log masuk, dan masih terbuka tanpa internet.
2. **Pautan `/exec` Apps Script** seperti sebelum ini, sebagai sandaran.

Kedua-duanya menggunakan fail `index.html` yang sama dan data yang sama.

## Ciri utama

**Pelajar** (log masuk: no. matriks + 4 digit akhir no. KP)
- 13 unit pembelajaran dengan slaid, nota dan pautan
- Penanda "selesai" bagi setiap bahan dan jejak kemajuan
- Latihan boleh diulang, dengan jawapan betul dan skema MEQ selepas hantar
- Ujian dalam talian (satu penghantaran sahaja): MCQ dimarkah automatik, MEQ disemak pensyarah

**Pentadbir / pensyarah**
- Muat naik bahan ke Google Drive (maks 8 MB) atau guna pautan, simpan sebagai draf, kemudian terbitkan
- Bina ujian dan latihan dengan menampal soalan MCQ + MEQ sekaligus
- Daftar pelajar secara pukal (tampal terus dari Google Sheet, 100 baris sekali)
- Semak dan markah jawapan MEQ
- Pemantauan: log masuk, kemajuan bahan, skor, pelajar senyap, salin jadual
- Urus berbilang pentadbir

**Aplikasi (PWA)**
- Butang "Pasang aplikasi Portal GCSF2013" (Android / Chrome / Edge)
- Panduan "Add to Home Screen" automatik di iPhone / iPad
- Kekal log masuk selepas aplikasi ditutup, sehingga log keluar atau sesi tamat (2 jam)
- Dibuka tanpa internet dengan notis "Tiada sambungan internet"; portal dibuka sendiri apabila sambungan pulih
- Data pelajar **tidak** disimpan pada peranti; hanya fail paparan dan token sesi

## Struktur repositori

```
.
├── src/                     # Projek Apps Script
│   ├── Code.gs              # Logik pelayan: API, doPost (untuk PWA), pengesahan, Sheets/Drive
│   ├── Index.html           # Paparan portal (dwi-mod: /exec dan PWA)
│   ├── Setup.html           # Dialog persediaan dari menu Google Sheet
│   └── appsscript.json      # Manifest Apps Script
├── docs/                    # GitHub Pages (aplikasi PWA)
│   ├── index.html           # Salinan src/Index.html
│   ├── config.js            # ← Tampal pautan /exec di sini
│   ├── manifest.webmanifest
│   ├── sw.js                # Service worker
│   ├── icons/
│   └── .nojekyll
├── .clasp.json.example
├── package.json
└── README.md
```

> `docs/index.html` mesti sama dengan `src/Index.html`. Selepas menyunting `src/Index.html`, salin ke `docs/index.html` (atau jalankan `npm run sync`).

## Pemasangan

### 1. Apps Script (pelayan)

1. Buka Google Sheet sasaran → **Extensions → Apps Script**.
2. Cipta fail `Code.gs`, `Index.html` dan `Setup.html`, kemudian salin kandungan dari folder `src/`.
3. Di **Project Settings**, tandakan *Show "appsscript.json" manifest file* dan salin `src/appsscript.json`.
4. Pastikan `SPREADSHEET_ID` di baris pertama `Code.gs` ialah ID Google Sheet anda (bahagian URL antara `/d/` dan `/edit`).
5. Muat semula Google Sheet → menu **GCSF 2013 → Buka persediaan portal** → cipta akaun pentadbir pertama.
6. **Deploy → New deployment → Web app** (atau, jika sudah ada: **Manage deployments → ✏️ → Version: New version**):
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
7. Salin **Web app URL** (berakhir dengan `/exec`).

### 2. Sambungkan PWA

Buka `docs/config.js` dan gantikan `TAMPAL_PAUTAN_EXEC_DI_SINI` dengan pautan `/exec` tadi:

```js
window.GCSF_CONFIG = {
  apiUrl: 'https://script.google.com/macros/s/AKfy.../exec'
};
```

### 3. GitHub Pages

1. Muat naik repositori ini ke GitHub sebagai **Public** (GitHub Pages percuma memerlukan repositori awam).
2. **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Branch: **main**, folder: **/docs** → **Save**.
4. Selepas 1 hingga 3 minit, portal aktif di `https://NAMA-ANDA.github.io/NAMA-REPO/`.

### 4. Uji dan edarkan

- Buka pautan GitHub Pages di telefon dan log masuk sebagai pentadbir untuk memastikan data keluar.
- Android (Chrome): butang **Pasang aplikasi Portal GCSF2013** muncul di bawah borang log masuk.
- iPhone (Safari): panduan **Add to Home Screen** muncul di bawah borang log masuk.
- Edarkan pautan GitHub Pages kepada pelajar. Pautan `/exec` masih berfungsi sebagai sandaran.

## Kemas kini pada masa depan

| Perubahan | Tindakan |
|---|---|
| Logik pelayan (`Code.gs`) | Tampal dalam Apps Script → **Manage deployments → ✏️ → New version**. Pautan `/exec` kekal sama, `config.js` tidak perlu diubah. |
| Paparan (`Index.html`) | Kemas kini `src/Index.html` **dan** `docs/index.html`, kemudian commit. Untuk pautan `/exec`, tampal juga dalam Apps Script dan deploy New version. |
| Ikon atau senarai fail dalam `sw.js` | Naikkan `VERSION` dalam `docs/sw.js` (contoh `v1` → `v2`). |

Service worker mengambil fail terbaharu dari rangkaian setiap kali aplikasi dibuka, jadi perubahan paparan sampai ke telefon pelajar pada pembukaan seterusnya tanpa perlu menaikkan `VERSION`.

## Menggunakan clasp (pilihan)

```bash
npm install
npx clasp login
cp .clasp.json.example .clasp.json   # isi scriptId (Project Settings → Script ID)
npm run push                          # salin Index.html ke docs/ dan hantar src/ ke Apps Script
```

## Keselamatan

- Kata laluan disimpan sebagai HMAC-SHA256 dengan *salt* per pengguna dan *pepper* dalam Script Properties.
- Sesi disimpan dalam `CacheService` (2 jam) dan tamat automatik apabila kata laluan ditukar.
- Had 8 percubaan log masuk gagal setiap 15 minit bagi setiap ID.
- PWA menghantar token dalam badan permintaan POST, bukan dalam URL.
- Repositori awam mendedahkan kod dan `SPREADSHEET_ID`, tetapi ID itu tidak memberi akses kepada Sheet; hanya akaun yang dikongsi boleh membukanya. **Jangan kongsi Google Sheet secara awam** dan jangan komit data pelajar, Script Properties atau `.clasprc.json`.
