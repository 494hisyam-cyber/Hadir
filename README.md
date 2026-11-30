# NISZAR - Presensi QR

Repo ini PRIVAT (kode). APK dan halaman pembaruan dipublikasikan otomatis ke repo PUBLIK `niszar-rilis`.

## Setup sekali saja
1. Buat repo publik `niszar-rilis` (centang "Add a README"). Settings > Pages > Source: **Deploy from a branch** > `main` / `(root)`.
2. Di repo privat ini: tab Actions > **Buat Kunci Tanda Tangan** > Run workflow. Unduh artifact `kunci-niszar` (berlaku 3 hari) dan SIMPAN cadangannya di tempat aman. Kunci hilang = aplikasi tidak bisa diperbarui di atas versi lama.
3. Settings > Secrets and variables > Actions > New repository secret, isi:
   - `KEYSTORE_BASE64` = isi file `keystore_base64.txt`
   - `KEYSTORE_PASSWORD` dan `KEY_PASSWORD` = nilai dari `info.txt`
   - `KEY_ALIAS` = `niszar`
4. Buat Fine-grained token (GitHub > Settings > Developer settings): akses HANYA repo `niszar-rilis`, izin **Contents: Read and write**. Simpan sebagai secret `RELEASE_REPO_TOKEN`.
5. Jika nama akun/repo berbeda, ganti `niszar-hadir/niszar-rilis` di `.github/workflows/build-apk.yml`, `www/version.json` (apk_url), dan `VERSION_URL` di `www/index.html`.

## Kirim pembaruan
1. Ubah `www/index.html`.
2. Naikkan versi di `www/version.json`, `package.json`, dan `APP_VERSION` di `www/index.html`.
3. Push ke `main`. APK bertanda tangan terbit di Releases `niszar-rilis`, version.json diperbarui, dan aplikasi yang terpasang akan menawarkan pembaruan.
