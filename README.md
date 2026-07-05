# WibuMart

WibuMart adalah marketplace sederhana untuk penjualan barang budaya Jepang seperti merchandise, poster anime, figure, apparel, dan pernak-pernik koleksi.
Revisi ini membuat tampilan lebih kuat untuk target pembeli wibu dengan nuansa Akihabara, showcase produk anime, kartu katalog lebih hidup, serta halaman login user/seller yang tidak lagi berisi teks fitur kaku.

## Isi folder

- login.html - halaman awal untuk login.
- register.html - halaman pendaftaran akun.
- loginadmin.html - halaman login admin/seller.
- registeradmin.html - halaman pendaftaran admin/seller.
- admin.html - dashboard admin untuk CRUD produk.
- index.html - halaman utama katalog produk.
- payment.html - halaman pembayaran.
- style.css - seluruh tampilan website.
- script.js - logika frontend, keranjang, pencarian, wishlist, dan checkout.
- app.py - backend Flask untuk login user, login admin, register, produk, keranjang, wishlist, pesanan, upload gambar, payment, shipping, dan CRUD produk admin.
- koneksi.php - contoh koneksi database MySQL versi PHP.
- database/wibumart.sql - database siap import ke XAMPP MySQL.
- requirements.txt - kebutuhan package Python.

## Cara menjalankan

1. Buka XAMPP, lalu aktifkan MySQL.
2. Buka http://localhost/phpmyadmin.
3. Pilih tab Import, lalu pilih file database/wibumart.sql.
4. Klik Go sampai database wibumart berhasil dibuat.
5. Buka terminal di folder wibumart.
6. Jalankan perintah berikut:

~~~powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
~~~

7. Buka website di browser:

~~~text
http://127.0.0.1:5000/login.html
~~~

8. Daftar akun baru melalui halaman register, lalu login memakai akun tersebut.

## Fitur admin/seller

1. Buka halaman:

~~~text
http://127.0.0.1:5000/loginadmin.html
~~~

2. Jika belum punya akun admin, klik Daftar admin.
3. Isi nama pemilik, nama toko, email, nomor WhatsApp toko, dan password.
4. Setelah register berhasil, login melalui loginadmin.html.
5. Admin akan masuk ke admin.html.
6. Di admin.html, admin bisa:
   - menambahkan produk baru,
   - mengubah SKU, nama, kategori, harga, stok, gambar, badge, deskripsi, dan status posting,
   - upload gambar produk langsung dari file JPG/PNG dengan klik atau drag dari file manager,
   - memilih kategori dari daftar yang sama dengan katalog user,
   - menghapus produk,
   - mem-posting produk agar tampil di katalog user,
   - melihat pesanan masuk yang berisi produk tokonya,
   - mengubah status pengiriman dari Menunggu diproses seller sampai Selesai.
7. Nomor WhatsApp admin tetap tersimpan di tabel admins sebagai data toko. Tombol beli utama sekarang memakai checkout internal WibuMart agar payment dan pengiriman tercatat di sistem.
8. Gambar produk wajib berasal dari upload file JPG/PNG. URL gambar dari luar ditolak oleh backend.
9. Kategori produk dipilih dari dropdown yang sama dengan kategori katalog user: Poster, Figure, Apparel, Aksesoris, Manga, Stationery, Collectible, dan Homeware.

## Sistem payment dan pengiriman

1. User memilih produk dari katalog lalu menekan Beli sekarang atau memasukkan produk ke keranjang.
2. User masuk ke payment.html, mengisi alamat, metode pembayaran, voucher, dan memilih layanan:
   - WibuMart Hemat - 4-6 hari,
   - WibuMart Regular - 2-3 hari,
   - WibuMart Express - besok sampai.
3. Sistem menghitung subtotal, diskon, ongkir, dan total. Belanja minimal Rp250.000 mendapat gratis ongkir.
4. Saat user menekan Bayar sekarang, backend membuat order, mengurangi stok, mengosongkan keranjang jika checkout dari cart, membuat nomor resi otomatis, dan menyimpan status payment Berhasil.
5. User bisa membuka Riwayat untuk melihat order, total, layanan pengiriman, nomor resi, dan status pengiriman.
6. Seller/admin melihat pesanan masuk di admin.html dan memperbarui status pengiriman. Status ini ikut terlihat di riwayat user.

## Alur kerja website

1. User membuka login.html, masuk atau daftar, lalu diarahkan ke index.html.
2. index.html mengambil produk aktif dari backend, menampilkan kategori, pencarian, sorting, wishlist, keranjang, dan modal detail produk.
3. Jika user menekan Beli sekarang, sistem membuat checkout langsung. Jika user memakai keranjang, semua isi cart dipakai sebagai checkout.
4. payment.html menghitung subtotal, voucher, ongkir, dan total sebelum order dikirim ke backend.
5. Backend membuat order, menyimpan item order, mengurangi stok produk, membuat nomor resi, dan menyimpan status payment Berhasil.
6. Seller login melalui loginadmin.html, masuk ke admin.html, lalu mengelola produk dan status pengiriman order yang berisi produk tokonya.
7. User dapat membuka Riwayat untuk melihat status payment, layanan pengiriman, nomor resi, dan perkembangan pengiriman.

## Akun admin demo

File database/wibumart.sql menyediakan akun admin demo:

~~~text
Email: admin@wibumart.test
Password: admin123
~~~

Gunakan akun ini hanya untuk uji coba lokal.

## Struktur database penting

- users - data pembeli.
- admins - data admin/seller, termasuk nomor WhatsApp.
- products - data produk, terhubung ke admins melalui kolom admin_id.
- cart_items dan wishlists - aktivitas belanja user.
- orders - data payment, ongkir, layanan pengiriman, resi, status payment, dan status pengiriman.
- order_items - isi produk di setiap order.

Jika sebelumnya database sudah pernah di-import, import ulang database/wibumart.sql terbaru agar kolom payment/shipping/resi ikut dibuat.

## Jika password MySQL berbeda

Default koneksi memakai:

- Host: localhost
- User: root
- Password: kosong
- Database: wibumart

Jika MySQL kamu memakai password, atur dulu sebelum menjalankan python app.py:

~~~powershell
$env:DB_PASSWORD="password_mysql_kamu"
python app.py
~~~

Jika port 5000 sedang dipakai:

~~~powershell
$env:PORT="5050"
python app.py
~~~

## Kalau Chrome loading terus

1. Tutup server Python dengan Ctrl+C.
2. Pastikan XAMPP MySQL menyala.
3. Jalankan cek database:

~~~powershell
python cek_koneksi.py
~~~

4. Kalau koneksi berhasil, jalankan ulang server:

~~~powershell
python app.py
~~~

5. Buka http://127.0.0.1:5000/api/health. Jika muncul status ok, buka http://127.0.0.1:5000/login.html.

Jangan buka file login.html langsung dari folder dengan alamat file:// karena fitur login/register harus lewat server Flask.
