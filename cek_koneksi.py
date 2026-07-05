import os
import mysql.connector

config = {
    "host": os.environ.get("DB_HOST", "127.0.0.1"),
    "user": os.environ.get("DB_USER", "root"),
    "password": os.environ.get("DB_PASSWORD", ""),
    "database": os.environ.get("DB_NAME", "wibumart"),
    "connection_timeout": 5,
}

try:
    conn = mysql.connector.connect(**config)
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM products")
    total = cursor.fetchone()[0]
    print("Koneksi database berhasil.")
    print(f"Jumlah produk di database: {total}")
    cursor.close()
    conn.close()
except Exception as error:
    print("Koneksi database gagal.")
    print(error)
    print("Pastikan MySQL XAMPP aktif dan database/wibumart.sql sudah di-import.")
