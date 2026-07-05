CREATE DATABASE IF NOT EXISTS wibumart CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE wibumart;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS wishlists;
DROP TABLE IF EXISTS cart_items;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS admins;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL,
  address TEXT NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  store_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  whatsapp VARCHAR(30) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NULL,
  sku VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(60) NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(12,2) NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  image_url VARCHAR(255) NOT NULL,
  badge VARCHAR(60) DEFAULT NULL,
  rating DECIMAL(2,1) NOT NULL DEFAULT 4.5,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_product_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE cart_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_cart_item (user_id, product_id),
  CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE wishlists (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_wishlist_item (user_id, product_id),
  CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_wishlist_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  discount DECIMAL(12,2) NOT NULL DEFAULT 0,
  shipping_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
  total DECIMAL(12,2) NOT NULL,
  coupon_code VARCHAR(40) DEFAULT NULL,
  payment_method VARCHAR(60) NOT NULL,
  payment_status VARCHAR(40) NOT NULL DEFAULT 'Berhasil',
  shipping_address TEXT NOT NULL,
  shipping_courier VARCHAR(80) NOT NULL DEFAULT 'WibuMart Express',
  shipping_service VARCHAR(80) NOT NULL DEFAULT 'WibuMart Regular',
  shipping_eta VARCHAR(40) NOT NULL DEFAULT '2-3 hari',
  tracking_number VARCHAR(60) DEFAULT NULL,
  shipment_status VARCHAR(60) NOT NULL DEFAULT 'Menunggu diproses seller',
  notes TEXT DEFAULT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Payment Verified',
  paid_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  price_each DECIMAL(12,2) NOT NULL,
  line_total DECIMAL(12,2) NOT NULL,
  CONSTRAINT fk_order_item_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_item_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO admins (name, store_name, email, whatsapp, password_hash) VALUES
('Admin Demo', 'WibuMart Official Store', 'admin@wibumart.test', '6281234567890', 'scrypt:32768:8:1$kA1Vqn5AcfHLmq38$843bacef277438a81fe166993e56f900a5227f58616902811efd4bdd242bc80ccb29b746944a8ff7b5c80a6f5899e19f12575657c39cfad95aaf629b53c0407d');

INSERT INTO products (admin_id, sku, name, category, description, price, stock, image_url, badge, rating) VALUES
(1, 'WBM-001', 'Poster Anime Akihabara A3', 'Poster', 'Poster matte ukuran A3 dengan warna tajam untuk dekorasi kamar atau meja setup.', 45000, 34, 'assets/products/poster-akihabara.svg', 'Best Seller', 4.8),
(1, 'WBM-002', 'Mini Figure Samurai Chibi', 'Figure', 'Figure mini bergaya samurai chibi untuk display meja belajar dan koleksi.', 185000, 18, 'assets/products/figure-samurai.svg', 'Limited', 4.9),
(1, 'WBM-003', 'Hoodie Sakura Streetwear', 'Apparel', 'Hoodie cotton fleece dengan motif sakura minimalis, nyaman untuk daily outfit.', 210000, 15, 'assets/products/hoodie-sakura.svg', 'New', 4.7),
(1, 'WBM-004', 'Pin Enamel Torii Gate', 'Aksesoris', 'Pin enamel berbentuk torii untuk tas, jaket, lanyard, atau koleksi event.', 32000, 80, 'assets/products/pin-torii.svg', 'Hot', 4.6),
(1, 'WBM-005', 'Manga Bundle Starter Pack', 'Manga', 'Paket manga starter berisi beberapa volume pilihan untuk koleksi awal.', 125000, 21, 'assets/products/manga-bundle.svg', 'Bundle', 4.7),
(1, 'WBM-006', 'Keychain Daruma Lucky', 'Aksesoris', 'Gantungan kunci daruma dengan bahan akrilik tebal dan ring metal.', 28000, 100, 'assets/products/keychain-daruma.svg', 'Murah', 4.5),
(1, 'WBM-007', 'Tote Bag Matsuri Canvas', 'Apparel', 'Tote bag canvas tebal dengan desain matsuri yang cocok untuk kuliah dan event.', 69000, 42, 'assets/products/tote-matsuri.svg', 'Daily', 4.6),
(1, 'WBM-008', 'Stationery Set Matcha', 'Stationery', 'Set notebook, pen, sticky note, dan bookmark bernuansa matcha.', 57000, 58, 'assets/products/stationery-matcha.svg', 'School', 4.4),
(1, 'WBM-009', 'Acrylic Stand Idol Stage', 'Collectible', 'Acrylic stand transparan untuk pajangan meja dengan base tebal.', 85000, 30, 'assets/products/acrylic-stand.svg', 'Collect', 4.8),
(1, 'WBM-010', 'Ramen Bowl Ukiyo Set', 'Homeware', 'Mangkok ramen keramik dengan motif ukiyo dan sumpit matching.', 98000, 25, 'assets/products/ramen-bowl.svg', 'Kitchen', 4.7);
