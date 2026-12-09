==========================================================
  LBM MHMTQ - SERVER LOKAL MAKTABAH PEMINJAMAN KITAB
  Petunjuk Pemasangan, Menjalankan & Autostart
==========================================================

Aplikasi ini berjalan sebagai server lokal di komputer madrasah.
Komputer dan HP lain membuka alamat server melalui WiFi/hotspot
yang sama. Seluruh data tersimpan di folder data\ pada komputer
server.

----------------------------------------------------------
1. YANG DIBUTUHKAN
----------------------------------------------------------
- Windows 10/11 (64-bit)
- Node.js LTS (versi 22 atau 24) dari https://nodejs.org
  Saat instalasi, biarkan opsi default (Add to PATH tercentang).
- Internet hanya diperlukan sekali saat "npm install" pertama.
- Port 3002 tidak dipakai program lain.

----------------------------------------------------------
2. EKSTRAK & UJI PERTAMA KALI
----------------------------------------------------------
1. Ekstrak folder proyek ke lokasi lokal, contoh: D:\LBM-MHMTQ
   (hindari folder OneDrive/Google Drive).
2. Buka folder hasil ekstrak, dobel-klik: jalankan-server.bat
   - Jika node_modules belum ada, skrip menjalankan npm install.
   - Jika dist belum ada, skrip menjalankan npm run build.
   - Server berjalan di port 3002.
3. Buka browser: http://localhost:3002
4. Login sesuai peran (Kasir, Pengurus, atau Admin).
   PIN admin bawaan 123456 - segera ganti di menu Pengaturan.
5. Tekan Ctrl+C atau tutup jendela untuk menghentikan server.

----------------------------------------------------------
3. AKSES DARI HP / KOMPUTER LAIN
----------------------------------------------------------
1. Pastikan semua perangkat terhubung ke WiFi/hotspot yang sama
   dengan komputer server.
2. Cari IP komputer server: buka Command Prompt, ketik: ipconfig
   Lihat baris "IPv4 Address", contoh: 192.168.1.10
3. Di HP/PC lain buka: http://192.168.1.10:3002
4. Sebaiknya pasang IP statis / DHCP reservation di router agar
   alamat tidak berubah (PWA yang sudah dipasang terikat ke alamat
   tersebut).

Catatan: port 3002 dibuka otomatis di Windows Firewall oleh
pasang-autostart.bat. Pada mode manual, izinkan Node.js bila
Windows meminta.

----------------------------------------------------------
4. OTOMATIS JALAN SAAT KOMPUTER MENYALA (AUTOSTART)
----------------------------------------------------------
1. Dobel-klik: pasang-autostart.bat
   Klik "Yes" pada permintaan izin Administrator.
2. Skrip akan:
   - Mendaftarkan task Windows "LBM MHMTQ Server"
   - Menjalankan server otomatis saat komputer menyala,
     tanpa perlu login ke Windows
   - Membuka port 3002 di firewall
3. Uji tanpa restart (Command Prompt):
   schtasks /Run /TN "LBM MHMTQ Server"
   lalu buka http://localhost:3002
4. Cek status task:
   schtasks /Query /TN "LBM MHMTQ Server"
5. Log server ada di: logs\server.log
   (otomatis diarsipkan ke server.log.old jika sudah besar)

Mematikan autostart:
- Dobel-klik: lepas-autostart.bat (minta izin Administrator)
- Server yang sedang berjalan hentikan lewat Task Manager
  (proses node.exe) atau restart komputer.

Catatan: hanya boleh ada SATU komputer server yang aktif. Jika
server dipindah, matikan autostart di komputer lama agar data
tidak terpecah ke dua database.

----------------------------------------------------------
5. DATA & BACKUP
----------------------------------------------------------
Folder data\ berisi:
- db.json                  = seluruh data santri, kitab,
                             peminjaman, pengaturan, dan sesi
- push-keys.json           = kunci notifikasi (jangan dihapus
                             atau diganti)
- push-subscriptions.json  = perangkat yang berlangganan notifikasi
- pwa-icons\               = ikon aplikasi (PWA)

Backup rutin: salin seluruh folder data\ ke flashdisk atau
komputer lain. Untuk memindahkan server, salin folder proyek
beserta folder data\, atau gunakan file zip distribusi.

PENTING: jangan pernah menimpa db.json dengan data kosong.

----------------------------------------------------------
6. BILA ADA MASALAH
----------------------------------------------------------
- "Node.js tidak ditemukan"
  Install Node.js LTS, lalu tutup dan buka ulang Command Prompt.

- "Port 3002 sudah dipakai"
  Kemungkinan server sudah berjalan (buka http://localhost:3002)
  atau ada program lain. Periksa dengan:
      netstat -ano | findstr :3002
  Hentikan proses tersebut bila memang bukan server maktabah.

- Halaman tidak bisa dibuka dari HP
  Pastikan satu WiFi, IP benar, dan firewall mengizinkan port 3002
  (jalankan pasang-autostart.bat).

- Perubahan kode tidak terlihat
  Jalankan: npm run build, lalu restart server.

- Melihat pesan error server
  Buka logs\server.log. Pada mode manual, pesan tampil langsung
  di jendela jalankan-server.bat.

----------------------------------------------------------
7. PERINTAH PENTING (opsional, dari folder proyek)
----------------------------------------------------------
npm install     = pasang dependensi
npm run build   = build tampilan ke folder dist
npm start       = jalankan server (port 3002)
npm run dev     = mode pengembangan
