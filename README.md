# SkyGrid

### Mobile GIS Application for UAV Photogrammetry Mission Planning and Flight Logging

Aplikasi Perencanaan Misi Fotogrametri UAV Berbasis Waypoint dan Manajemen Log Pre-Flight serta Post-Flight, Indonesia

_Dikembangkan oleh: [Nama] ([NIM] / SV / [NIU])_

---

![Project](https://img.shields.io/badge/Project-Academic%20GIS-blue)
![Platform](https://img.shields.io/badge/Platform-Mobile-brightgreen)
![Technology](https://img.shields.io/badge/Technology-React%20Native-orange)

---

## Deskripsi

**SkyGrid** adalah aplikasi Mobile GIS untuk mendukung survei pemetaan udara menggunakan drone. Pengguna dapat menggambar area survei di peta, menghasilkan jalur terbang otomatis, memeriksa kesiapan sebelum terbang, dan mendokumentasikan hasil setelah mendarat.

## Tujuan

- Merencanakan jalur terbang beserta estimasi GSD, jumlah foto, waktu, dan baterai
- Membantu keputusan **GO / NO-GO** sebelum penerbangan
- Menyimpan log pre-flight dan post-flight secara digital

## Fitur Utama

| Fitur | Keterangan |
|---|---|
| Autentikasi | Daftar dan masuk, data terpisah per akun |
| Perencanaan Misi | Gambar area, atur ketinggian, kecepatan, overlap, dan arah jalur |
| Profil Drone | DJI Mini 4 Pro, Air 3, Mavic 3 Classic, Phantom 4 Pro |
| Cuaca | Data angin, hujan, dan visibilitas dari Open-Meteo |
| Pre-Flight | Checklist regulasi, cuaca, drone, baterai, navigasi, dan misi |
| Post-Flight | Evaluasi kondisi drone, data hasil, operasional, dan tanda tangan |
| Logs | Riwayat misi dan penerbangan, dapat diedit dan dihapus |
| Ekspor | Jalur terbang ke KML dan laporan ke PDF |

## Alur Penggunaan

```mermaid
flowchart LR
  A[Login] --> B[Plan Misi] --> C[Pre-Flight] --> D[Terbang] --> E[Post-Flight] --> F[Logs & PDF]
```

## Teknologi

| Komponen | Teknologi |
|---|---|
| Framework | React Native, Expo, Expo Router |
| Bahasa | TypeScript |
| Peta | Leaflet (WebView) |
| Basemap | Esri World Imagery, Esri World Street Map, CARTO Dark |
| Backend | Firebase Authentication, Realtime Database |
| Cuaca | Open-Meteo API |

## Struktur Database

```
skygrid/users/<uid>/
├── profile    # nama, email, waktu daftar
├── settings   # pilot 1, pilot 2, drone aktif
├── missions   # rencana terbang
└── flights    # log pre-flight & post-flight + tanda tangan
```

## Struktur Proyek

```
src/
├── app/           # halaman: (auth) dan (tabs)
├── components/    # peta, UI, checklist, tanda tangan
├── constants/     # tema dan profil drone
└── lib/           # flight plan, Firebase, ekspor, laporan
```

## Cara Menjalankan

```bash
git clone <url-repository>
cd <nama-folder>
npm install
npx expo start
```

## Tampilan Aplikasi

| Login & Register | Beranda | Kru & Drone |
|:---:|:---:|:---:|
| <img src="screenshots/login-register.png" width="230"> | <img src="screenshots/tampilan-awal.png" width="230"> | <img src="screenshots/pilot-data.png" width="230"> |

| Perencanaan Misi | Pre-Flight | Post-Flight |
|:---:|:---:|:---:|
| <img src="screenshots/plan.png" width="230"> | <img src="screenshots/pre-flight.png" width="230"> | <img src="screenshots/post-flight.png" width="230"> |

| Logs | Simpan & Ekspor Data | Contoh Laporan PDF |
|:---:|:---:|:---:|
| <img src="screenshots/log-project.png" width="230"> | <img src="screenshots/save-data.png" width="230"> | <img src="screenshots/report-example.png" width="230"> |

## Catatan

Spesifikasi drone dan hasil perhitungan bersifat estimasi. Selalu ikuti regulasi penerbangan drone yang berlaku.
