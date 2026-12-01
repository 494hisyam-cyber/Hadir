# Hadir (NISZAR) - Presensi QR

Repo ini PRIVAT (kode). APK dan halaman pembaruan dipublikasikan otomatis ke repo PUBLIK `niszar-rilis`.

## Penyimpanan Cloud: Google Drive (Foto) + Google Apps Script / Spreadsheets (Teks)
- **Foto** (foto siswa, alumni, dan foto profil admin/sekolah) otomatis diunggah ke folder Google Drive (`Hadir - Foto NISZAR/Foto Siswa` & `Foto Profil`), sedangkan data base64 tetap tersimpan lokal di HP untuk mode offline.
- **Teks & Rekap** (Siswa, Alumni, Kelas, Kegiatan, Guru, Absensi, Profil, serta `fotoDriveId` & `fotoUrl`) disimpan rapi di Google Spreadsheets melalui Google Apps Script Web App (`apps-script/Code.gs`).

### Setup Google Apps Script & Google Drive (sekali saja)
1. Buka **https://script.google.com** lalu buat **Project Baru**.
2. Salin isi file `apps-script/Code.gs` (atau salin langsung dari menu **Pengaturan > Setup Google Sheets & Drive > Lihat / Salin Code.gs** di dalam aplikasi) dan tempel ke editor Apps Script.
3. Ubah nilai `SECRET` di baris atas `Code.gs` (misal `niszar-rahasia-2026`) agar sama persis dengan **Kunci Rahasia (Secret)** yang Anda isi di aplikasi.
4. Klik **Deploy > New deployment > Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
5. Izinkan akses Google Spreadsheets & Google Drive saat diminta Google, lalu salin **URL Web App** (`https://script.google.com/macros/s/.../exec`).
6. Buka APK **Hadir** -> **Pengaturan** -> **Setup Google Sheets & Drive**, masukkan **URL** dan **Secret**, lalu tekan **Simpan & Test Koneksi**.

## Setup Build APK GitHub (sekali saja)
1. Buat repo publik `niszar-rilis` (centang "Add a README"). Settings > Pages > Source: **Deploy from a branch** > `main` / `(root)`.
2. Di repo privat ini: tab Actions > **Buat Kunci Tanda Tangan** > Run workflow. Unduh artifact `kunci-niszar` (berlaku 3 hari) dan SIMPAN cadangannya di tempat aman.
3. Settings > Secrets and variables > Actions > New repository secret, isi:
   - `KEYSTORE_BASE64` = isi file `keystore_base64.txt`
   - `KEYSTORE_PASSWORD` dan `KEY_PASSWORD` = nilai dari `info.txt`
   - `KEY_ALIAS` = `niszar`
4. Buat Fine-grained token (GitHub > Settings > Developer settings): akses HANYA repo `niszar-rilis`, izin **Contents: Read and write**. Simpan sebagai secret `RELEASE_REPO_TOKEN`.
5. Jika nama akun/repo berbeda, ganti `niszar-hadir/niszar-rilis` di `.github/workflows/build-apk.yml`, `www/version.json` (`apk_url`), dan `VERSION_URL` di `www/index.html`.

## Kirim pembaruan
1. Ubah `www/index.html`.
2. Naikkan versi di `www/version.json`, `package.json`, dan `APP_VERSION` di `www/index.html`.
3. Push ke `main`. APK bertanda tangan terbit di Releases `niszar-rilis`, `version.json` diperbarui, dan aplikasi yang terpasang akan menawarkan pembaruan.
