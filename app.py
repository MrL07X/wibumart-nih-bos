import os
from datetime import datetime
from decimal import Decimal
from functools import wraps
from pathlib import Path

import mysql.connector
from flask import Flask, abort, jsonify, redirect, request, send_from_directory, session
from mysql.connector import Error
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

BASE_DIR = Path(__file__).resolve().parent

app = Flask(__name__, static_folder=None)
app.secret_key = os.environ.get("SECRET_KEY", "wibumart-dev-secret")

DB_CONFIG = {
    "host": os.environ.get("DB_HOST", "127.0.0.1"),
    "user": os.environ.get("DB_USER", "root"),
    "password": os.environ.get("DB_PASSWORD", ""),
    "database": os.environ.get("DB_NAME", "wibumart"),
    "connection_timeout": int(os.environ.get("DB_TIMEOUT", "5")),
    "autocommit": False,
}

UPLOAD_DIR = BASE_DIR / "assets" / "uploads"
ALLOWED_IMAGE_EXTENSIONS = {"jpg", "jpeg", "png"}
ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/png"}

PRODUCT_CATEGORIES = {
    "Poster",
    "Figure",
    "Apparel",
    "Aksesoris",
    "Manga",
    "Stationery",
    "Collectible",
    "Homeware",
}

SHIPPING_SERVICES = {
    "hemat": {
        "courier": "WibuMart Express",
        "service": "WibuMart Hemat",
        "eta": "4-6 hari",
        "fee": Decimal("10000"),
    },
    "regular": {
        "courier": "WibuMart Express",
        "service": "WibuMart Regular",
        "eta": "2-3 hari",
        "fee": Decimal("15000"),
    },
    "express": {
        "courier": "WibuMart Express",
        "service": "WibuMart Express",
        "eta": "besok sampai",
        "fee": Decimal("28000"),
    },
}

SHIPMENT_STATUSES = {
    "Menunggu diproses seller",
    "Dikemas",
    "Dikirim ke kurir",
    "Dalam perjalanan",
    "Selesai",
}

PAGES = {
    "login.html",
    "register.html",
    "loginadmin.html",
    "registeradmin.html",
    "admin.html",
    "index.html",
    "payment.html",
    "style.css",
    "script.js",
}


def get_db():
    return mysql.connector.connect(**DB_CONFIG)


def serialize_value(value):
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, datetime):
        return value.strftime("%d-%m-%Y %H:%M")
    return value


def serialize_row(row):
    return {key: serialize_value(value) for key, value in row.items()}


def public_user(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "phone": row.get("phone", ""),
        "address": row.get("address", ""),
    }


def public_admin(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "store_name": row["store_name"],
        "email": row["email"],
        "whatsapp": row["whatsapp"],
    }


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"message": "Silakan login terlebih dahulu."}), 401
        return view(*args, **kwargs)

    return wrapped


def admin_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if "admin_id" not in session:
            return jsonify({"message": "Silakan login sebagai admin terlebih dahulu."}), 401
        return view(*args, **kwargs)

    return wrapped


def normalize_whatsapp(value):
    number = "".join(ch for ch in (value or "") if ch.isdigit())
    if number.startswith("0"):
        number = "62" + number[1:]
    return number


def request_payload():
    if request.form:
        return request.form
    return request.get_json(silent=True) or {}


def truthy(value):
    return str(value).strip().lower() in {"1", "true", "on", "yes"}


def save_uploaded_product_image(file_storage):
    if not file_storage or not file_storage.filename:
        return None, None

    original_name = secure_filename(file_storage.filename)
    extension = original_name.rsplit(".", 1)[-1].lower() if "." in original_name else ""
    if extension not in ALLOWED_IMAGE_EXTENSIONS or file_storage.mimetype not in ALLOWED_IMAGE_MIMES:
        return None, "Gambar produk harus berupa file JPG atau PNG."

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    stem = Path(original_name).stem[:58] or "produk"
    filename = f"{datetime.now().strftime('%Y%m%d%H%M%S%f')}-{stem}.{extension}"
    file_storage.save(UPLOAD_DIR / filename)
    return f"assets/uploads/{filename}", None


def calculate_discount(subtotal, coupon_code):
    coupon = (coupon_code or "").strip().upper()
    if coupon == "WELCOME10":
        return min(subtotal * Decimal("0.10"), Decimal("50000")), coupon
    if coupon == "BUNKASAI20":
        return min(subtotal * Decimal("0.20"), Decimal("100000")), coupon
    return Decimal("0"), None


def calculate_shipping_fee(subtotal, service_code):
    service = SHIPPING_SERVICES[service_code]
    if subtotal >= Decimal("250000"):
        return Decimal("0")
    return service["fee"]


def make_tracking_number(order_id, service_code):
    return f"WBM-{service_code.upper()}-{datetime.now().strftime('%Y%m%d')}-{order_id:05d}"


def order_status_for_shipment(shipment_status):
    if shipment_status == "Selesai":
        return "Completed"
    if shipment_status in {"Dikirim ke kurir", "Dalam perjalanan"}:
        return "Shipping"
    return "Processing"


def database_error_response(error):
    return jsonify({
        "message": "Database belum siap atau koneksi gagal. Pastikan MySQL XAMPP aktif dan database wibumart.sql sudah di-import.",
        "detail": str(error),
    }), 500


@app.route("/api/health")
def health():
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT DATABASE() AS database_name, NOW() AS server_time")
        row = cursor.fetchone()
        return jsonify({"status": "ok", "database": serialize_row(row)})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/")
def home():
    return redirect("/login.html")


@app.route("/<path:filename>")
def frontend(filename):
    if filename in PAGES or filename.startswith("assets/"):
        return send_from_directory(BASE_DIR, filename)
    abort(404)


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = (data.get("phone") or "").strip()
    address = (data.get("address") or "").strip()
    password = data.get("password") or ""

    if not name or not email or not phone or not address or not password:
        return jsonify({"message": "Semua field register wajib diisi."}), 400
    if len(password) < 6:
        return jsonify({"message": "Password minimal 6 karakter."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "INSERT INTO users (name, email, phone, address, password_hash) VALUES (%s, %s, %s, %s, %s)",
            (name, email, phone, address, generate_password_hash(password)),
        )
        conn.commit()
        return jsonify({"message": "Register berhasil."}), 201
    except Error as error:
        if getattr(error, "errno", None) == 1062:
            return jsonify({"message": "Email sudah terdaftar."}), 409
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"message": "Email dan password wajib diisi."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()
        if not user or not check_password_hash(user["password_hash"], password):
            return jsonify({"message": "Email atau password salah."}), 401
        session.clear()
        session["user_id"] = user["id"]
        session["role"] = "user"
        return jsonify({"message": "Login berhasil.", "user": public_user(user)})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/admin/register", methods=["POST"])
def register_admin():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    store_name = (data.get("store_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    whatsapp = normalize_whatsapp(data.get("whatsapp"))
    password = data.get("password") or ""

    if not name or not store_name or not email or not whatsapp or not password:
        return jsonify({"message": "Semua field register admin wajib diisi."}), 400
    if len(password) < 6:
        return jsonify({"message": "Password minimal 6 karakter."}), 400
    if len(whatsapp) < 10:
        return jsonify({"message": "Nomor WhatsApp tidak valid."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            INSERT INTO admins (name, store_name, email, whatsapp, password_hash)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (name, store_name, email, whatsapp, generate_password_hash(password)),
        )
        conn.commit()
        return jsonify({"message": "Register admin berhasil."}), 201
    except Error as error:
        if getattr(error, "errno", None) == 1062:
            return jsonify({"message": "Email admin sudah terdaftar."}), 409
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/admin/login", methods=["POST"])
def login_admin():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"message": "Email dan password wajib diisi."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM admins WHERE email = %s", (email,))
        admin = cursor.fetchone()
        if not admin or not check_password_hash(admin["password_hash"], password):
            return jsonify({"message": "Email atau password admin salah."}), 401
        session.clear()
        session["admin_id"] = admin["id"]
        session["role"] = "admin"
        return jsonify({"message": "Login admin berhasil.", "admin": public_admin(admin)})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logout berhasil."})


@app.route("/api/me")
@login_required
def me():
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, name, email, phone, address FROM users WHERE id = %s", (session["user_id"],))
        user = cursor.fetchone()
        if not user:
            session.clear()
            return jsonify({"message": "Sesi tidak valid."}), 401
        return jsonify({"user": public_user(user)})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/admin/me")
@admin_required
def admin_me():
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, name, store_name, email, whatsapp FROM admins WHERE id = %s",
            (session["admin_id"],),
        )
        admin = cursor.fetchone()
        if not admin:
            session.clear()
            return jsonify({"message": "Sesi admin tidak valid."}), 401
        return jsonify({"admin": public_admin(admin)})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/products")
def products():
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT p.id, p.sku, p.name, p.category, p.description, p.price, p.stock,
                   p.image_url, p.badge, p.rating, a.store_name, a.whatsapp AS admin_whatsapp
            FROM products p
            LEFT JOIN admins a ON a.id = p.admin_id
            WHERE p.is_active = 1
            ORDER BY p.id
            """
        )
        rows = cursor.fetchall()
        return jsonify({"products": [serialize_row(row) for row in rows]})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


def validate_product_payload(data, uploaded_image_url=None):
    name = (data.get("name") or "").strip()
    category = (data.get("category") or "").strip()
    description = (data.get("description") or "").strip()
    image_url = uploaded_image_url or (data.get("image_url") or "").strip()
    badge = (data.get("badge") or "").strip() or None
    sku = (data.get("sku") or "").strip().upper()

    try:
        price = Decimal(str(data.get("price") or "0"))
        stock = int(data.get("stock") or 0)
    except (ValueError, ArithmeticError):
        return None, "Harga dan stok harus berupa angka."

    if not name or not category or not description or not image_url:
        return None, "Nama, kategori, deskripsi, dan gambar wajib diisi."
    if category not in PRODUCT_CATEGORIES:
        return None, "Kategori produk tidak valid."
    if image_url.startswith(("http://", "https://")):
        return None, "Gambar produk harus di-upload dari file JPG/PNG, bukan URL."
    if not image_url.startswith("assets/"):
        return None, "Path gambar tidak valid."
    if price <= 0:
        return None, "Harga harus lebih dari 0."
    if stock < 0:
        return None, "Stok tidak boleh negatif."
    if not sku:
        sku = "ADM-" + datetime.now().strftime("%Y%m%d%H%M%S%f")

    return {
        "sku": sku,
        "name": name,
        "category": category,
        "description": description,
        "price": price,
        "stock": stock,
        "image_url": image_url,
        "badge": badge,
    }, None


@app.route("/api/admin/products")
@admin_required
def admin_products():
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT id, sku, name, category, description, price, stock, image_url, badge, rating, is_active
            FROM products
            WHERE admin_id = %s
            ORDER BY id DESC
            """,
            (session["admin_id"],),
        )
        return jsonify({"products": [serialize_row(row) for row in cursor.fetchall()]})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/admin/products", methods=["POST"])
@admin_required
def create_admin_product():
    image_url, upload_message = save_uploaded_product_image(request.files.get("image_file"))
    if upload_message:
        return jsonify({"message": upload_message}), 400

    payload, message = validate_product_payload(request_payload(), image_url)
    if message:
        return jsonify({"message": message}), 400

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            INSERT INTO products (admin_id, sku, name, category, description, price, stock, image_url, badge)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                session["admin_id"],
                payload["sku"],
                payload["name"],
                payload["category"],
                payload["description"],
                payload["price"],
                payload["stock"],
                payload["image_url"],
                payload["badge"],
            ),
        )
        conn.commit()
        return jsonify({"message": "Produk berhasil diposting.", "product_id": cursor.lastrowid}), 201
    except Error as error:
        if getattr(error, "errno", None) == 1062:
            return jsonify({"message": "SKU sudah dipakai. Gunakan SKU lain."}), 409
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/admin/products/<int:product_id>", methods=["PUT"])
@admin_required
def update_admin_product(product_id):
    data = request_payload()
    image_url, upload_message = save_uploaded_product_image(request.files.get("image_file"))
    if upload_message:
        return jsonify({"message": upload_message}), 400

    payload, message = validate_product_payload(data, image_url)
    if message:
        return jsonify({"message": message}), 400
    is_active = 1 if truthy(data.get("is_active", True)) else 0

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            UPDATE products
            SET sku = %s, name = %s, category = %s, description = %s, price = %s,
                stock = %s, image_url = %s, badge = %s, is_active = %s
            WHERE id = %s AND admin_id = %s
            """,
            (
                payload["sku"],
                payload["name"],
                payload["category"],
                payload["description"],
                payload["price"],
                payload["stock"],
                payload["image_url"],
                payload["badge"],
                is_active,
                product_id,
                session["admin_id"],
            ),
        )
        if cursor.rowcount == 0:
            conn.rollback()
            return jsonify({"message": "Produk tidak ditemukan atau bukan milik admin ini."}), 404
        conn.commit()
        return jsonify({"message": "Produk berhasil diperbarui."})
    except Error as error:
        if conn:
            conn.rollback()
        if getattr(error, "errno", None) == 1062:
            return jsonify({"message": "SKU sudah dipakai. Gunakan SKU lain."}), 409
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/admin/products/<int:product_id>", methods=["DELETE"])
@admin_required
def delete_admin_product(product_id):
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "DELETE FROM products WHERE id = %s AND admin_id = %s",
            (product_id, session["admin_id"]),
        )
        if cursor.rowcount == 0:
            conn.rollback()
            return jsonify({"message": "Produk tidak ditemukan atau bukan milik admin ini."}), 404
        conn.commit()
        return jsonify({"message": "Produk berhasil dihapus."})
    except Error as error:
        if conn:
            conn.rollback()
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/cart")
@login_required
def get_cart():
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT ci.product_id, ci.quantity, p.name, p.price, p.stock, p.image_url
            FROM cart_items ci
            JOIN products p ON p.id = ci.product_id
            WHERE ci.user_id = %s
            ORDER BY ci.updated_at DESC
            """,
            (session["user_id"],),
        )
        items = [serialize_row(row) for row in cursor.fetchall()]
        return jsonify({"items": items})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/cart", methods=["POST"])
@login_required
def add_cart():
    data = request.get_json(silent=True) or {}
    product_id = int(data.get("product_id") or 0)
    quantity = max(1, int(data.get("quantity") or 1))

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, stock FROM products WHERE id = %s AND is_active = 1", (product_id,))
        product = cursor.fetchone()
        if not product:
            return jsonify({"message": "Produk tidak ditemukan."}), 404

        cursor.execute(
            "SELECT quantity FROM cart_items WHERE user_id = %s AND product_id = %s",
            (session["user_id"], product_id),
        )
        existing = cursor.fetchone()
        new_quantity = quantity + (existing["quantity"] if existing else 0)
        if new_quantity > product["stock"]:
            return jsonify({"message": "Jumlah melebihi stok produk."}), 400

        cursor.execute(
            """
            INSERT INTO cart_items (user_id, product_id, quantity)
            VALUES (%s, %s, %s)
            ON DUPLICATE KEY UPDATE quantity = VALUES(quantity), updated_at = CURRENT_TIMESTAMP
            """,
            (session["user_id"], product_id, new_quantity),
        )
        conn.commit()
        return jsonify({"message": "Produk masuk keranjang."})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/cart/<int:product_id>", methods=["PUT"])
@login_required
def update_cart(product_id):
    data = request.get_json(silent=True) or {}
    quantity = max(1, int(data.get("quantity") or 1))

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT stock FROM products WHERE id = %s AND is_active = 1", (product_id,))
        product = cursor.fetchone()
        if not product:
            return jsonify({"message": "Produk tidak ditemukan."}), 404
        if quantity > product["stock"]:
            return jsonify({"message": "Jumlah melebihi stok produk."}), 400
        cursor.execute(
            "UPDATE cart_items SET quantity = %s, updated_at = CURRENT_TIMESTAMP WHERE user_id = %s AND product_id = %s",
            (quantity, session["user_id"], product_id),
        )
        conn.commit()
        return jsonify({"message": "Keranjang diperbarui."})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/cart/<int:product_id>", methods=["DELETE"])
@login_required
def delete_cart(product_id):
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "DELETE FROM cart_items WHERE user_id = %s AND product_id = %s",
            (session["user_id"], product_id),
        )
        conn.commit()
        return jsonify({"message": "Produk dihapus dari keranjang."})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/wishlist")
@login_required
def get_wishlist():
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT product_id FROM wishlists WHERE user_id = %s", (session["user_id"],))
        return jsonify({"items": cursor.fetchall()})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/wishlist", methods=["POST"])
@login_required
def add_wishlist():
    data = request.get_json(silent=True) or {}
    product_id = int(data.get("product_id") or 0)
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("INSERT IGNORE INTO wishlists (user_id, product_id) VALUES (%s, %s)", (session["user_id"], product_id))
        conn.commit()
        return jsonify({"message": "Wishlist diperbarui."})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/wishlist/<int:product_id>", methods=["DELETE"])
@login_required
def delete_wishlist(product_id):
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("DELETE FROM wishlists WHERE user_id = %s AND product_id = %s", (session["user_id"], product_id))
        conn.commit()
        return jsonify({"message": "Wishlist diperbarui."})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/orders")
@login_required
def get_orders():
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT id, total, status, payment_status, shipping_service, shipping_eta,
                   tracking_number, shipment_status, created_at
            FROM orders
            WHERE user_id = %s
            ORDER BY created_at DESC
            """,
            (session["user_id"],),
        )
        return jsonify({"orders": [serialize_row(row) for row in cursor.fetchall()]})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/admin/orders")
@admin_required
def get_admin_orders():
    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT DISTINCT o.id, u.name AS customer_name, u.phone AS customer_phone,
                   o.total, o.payment_method, o.payment_status, o.shipping_fee,
                   o.shipping_courier, o.shipping_service, o.shipping_eta,
                   o.tracking_number, o.shipment_status, o.status,
                   o.shipping_address, o.notes, o.created_at
            FROM orders o
            JOIN users u ON u.id = o.user_id
            JOIN order_items oi ON oi.order_id = o.id
            JOIN products p ON p.id = oi.product_id
            WHERE p.admin_id = %s
            ORDER BY o.created_at DESC
            """,
            (session["admin_id"],),
        )
        orders = [serialize_row(row) for row in cursor.fetchall()]

        for order in orders:
            cursor.execute(
                """
                SELECT p.name, oi.quantity, oi.price_each, oi.line_total
                FROM order_items oi
                JOIN products p ON p.id = oi.product_id
                WHERE oi.order_id = %s AND p.admin_id = %s
                ORDER BY oi.id
                """,
                (order["id"], session["admin_id"]),
            )
            order["items"] = [serialize_row(row) for row in cursor.fetchall()]

        return jsonify({"orders": orders})
    except Error as error:
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/admin/orders/<int:order_id>/shipment", methods=["PUT"])
@admin_required
def update_admin_order_shipment(order_id):
    data = request.get_json(silent=True) or {}
    shipment_status = (data.get("shipment_status") or "").strip()
    if shipment_status not in SHIPMENT_STATUSES:
        return jsonify({"message": "Status pengiriman tidak valid."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT o.id
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            JOIN products p ON p.id = oi.product_id
            WHERE o.id = %s AND p.admin_id = %s
            LIMIT 1
            """,
            (order_id, session["admin_id"]),
        )
        if not cursor.fetchone():
            conn.rollback()
            return jsonify({"message": "Pesanan tidak ditemukan untuk toko ini."}), 404

        cursor.execute(
            "UPDATE orders SET shipment_status = %s, status = %s WHERE id = %s",
            (shipment_status, order_status_for_shipment(shipment_status), order_id),
        )
        conn.commit()
        return jsonify({"message": "Status pengiriman diperbarui."})
    except Error as error:
        if conn:
            conn.rollback()
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/api/orders", methods=["POST"])
@login_required
def create_order():
    data = request.get_json(silent=True) or {}
    mode = data.get("mode")
    payment_method = (data.get("payment_method") or "").strip()
    shipping_code = (data.get("shipping_service") or "regular").strip().lower()
    shipping_address = (data.get("shipping_address") or "").strip()
    notes = (data.get("notes") or "").strip()
    coupon_code = data.get("coupon_code") or ""

    if mode not in {"cart", "direct"}:
        return jsonify({"message": "Mode checkout tidak valid."}), 400
    if shipping_code not in SHIPPING_SERVICES:
        return jsonify({"message": "Layanan pengiriman tidak valid."}), 400
    if not payment_method or not shipping_address:
        return jsonify({"message": "Metode pembayaran dan alamat wajib diisi."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        if mode == "cart":
            cursor.execute(
                """
                SELECT p.id AS product_id, p.name, p.price, p.stock, ci.quantity
                FROM cart_items ci
                JOIN products p ON p.id = ci.product_id
                WHERE ci.user_id = %s AND p.is_active = 1
                FOR UPDATE
                """,
                (session["user_id"],),
            )
            items = cursor.fetchall()
        else:
            product_id = int(data.get("product_id") or 0)
            quantity = max(1, int(data.get("quantity") or 1))
            cursor.execute(
                "SELECT id AS product_id, name, price, stock, %s AS quantity FROM products WHERE id = %s AND is_active = 1 FOR UPDATE",
                (quantity, product_id),
            )
            product = cursor.fetchone()
            items = [product] if product else []

        if not items:
            conn.rollback()
            return jsonify({"message": "Tidak ada produk untuk checkout."}), 400

        for item in items:
            if item["quantity"] > item["stock"]:
                conn.rollback()
                return jsonify({"message": f"Stok {item['name']} tidak cukup."}), 400

        subtotal = sum(item["price"] * item["quantity"] for item in items)
        discount, normalized_coupon = calculate_discount(subtotal, coupon_code)
        shipping_service = SHIPPING_SERVICES[shipping_code]
        shipping_fee = calculate_shipping_fee(subtotal, shipping_code)
        total = subtotal - discount + shipping_fee

        cursor.execute(
            """
            INSERT INTO orders (
                user_id, subtotal, discount, shipping_fee, total, coupon_code,
                payment_method, payment_status, shipping_address, notes, shipping_courier,
                shipping_service, shipping_eta, shipment_status, status, paid_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, 'Berhasil', %s, %s, %s, %s, %s, %s, 'Payment Verified', NOW())
            """,
            (
                session["user_id"],
                subtotal,
                discount,
                shipping_fee,
                total,
                normalized_coupon,
                payment_method,
                shipping_address,
                notes,
                shipping_service["courier"],
                shipping_service["service"],
                shipping_service["eta"],
                "Menunggu diproses seller",
            ),
        )
        order_id = cursor.lastrowid
        tracking_number = make_tracking_number(order_id, shipping_code)
        cursor.execute("UPDATE orders SET tracking_number = %s WHERE id = %s", (tracking_number, order_id))

        for item in items:
            line_total = item["price"] * item["quantity"]
            cursor.execute(
                "INSERT INTO order_items (order_id, product_id, quantity, price_each, line_total) VALUES (%s, %s, %s, %s, %s)",
                (order_id, item["product_id"], item["quantity"], item["price"], line_total),
            )
            cursor.execute(
                "UPDATE products SET stock = stock - %s WHERE id = %s",
                (item["quantity"], item["product_id"]),
            )

        if mode == "cart":
            cursor.execute("DELETE FROM cart_items WHERE user_id = %s", (session["user_id"],))

        conn.commit()
        return jsonify({
            "message": "Payment berhasil.",
            "order_id": order_id,
            "total": float(total),
            "tracking_number": tracking_number,
            "shipping_eta": shipping_service["eta"],
            "shipment_status": "Menunggu diproses seller",
        }), 201
    except Error as error:
        if conn:
            conn.rollback()
        return database_error_response(error)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    debug_mode = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(debug=debug_mode, host="127.0.0.1", port=port, threaded=True)
