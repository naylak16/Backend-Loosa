const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { verifyToken } = require('../middleware/auth');

// Semua endpoint keranjang butuh login
router.use(verifyToken);

// MENAMPILKAN ISI KERANJANG
router.get('/', async (req, res) => {
    try {
        const [items] = await db.query(
            `SELECT
                ci.id AS cart_item_id,
                p.id AS product_id,
                p.nama AS product_name,
                p.harga AS price,
                p.durasi_pakai_bulan,
                p.kondisi_skor,
                p.foto AS image,
                p.status,
                c.nama AS category_name,
                a.nama AS area_name,
                u.nama_lengkap AS seller_name,
                COALESCE(p.seller_phone, u.no_hp) AS seller_phone
             FROM cart_items ci
             JOIN products p ON ci.product_id = p.id
             JOIN categories c ON p.category_id = c.id
             JOIN areas a ON p.area_id = a.id
             JOIN users u ON p.seller_id = u.id
             WHERE ci.user_id = ?
             ORDER BY ci.created_at DESC`,
            [req.user.id]
        );

        const total = items.reduce((sum, item) => sum + item.price, 0);

        res.json({
            success: true,
            message: 'Data keranjang berhasil ditampilkan',
            data: { total_items: items.length, total_price: total, items }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal mengambil keranjang' });
    }
});

// MENAMBAHKAN PRODUK KE KERANJANG
router.post('/', async (req, res) => {
    try {
        const { product_id } = req.body;
        if (!product_id) {
            return res.status(400).json({ success: false, message: 'product_id wajib diisi' });
        }

        const [rows] = await db.query(
            'SELECT seller_id, status FROM products WHERE id = ?',
            [product_id]
        );
        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
        }
        if (rows[0].status === 'terjual') {
            return res.status(400).json({ success: false, message: 'Produk sudah terjual' });
        }
        if (rows[0].seller_id === req.user.id) {
            return res.status(400).json({ success: false, message: 'Tidak bisa menambahkan produk sendiri' });
        }

        // INSERT IGNORE: kalau sudah ada di keranjang, tidak error dan tidak dobel
        await db.query(
            'INSERT IGNORE INTO cart_items (user_id, product_id) VALUES (?, ?)',
            [req.user.id, product_id]
        );

        res.status(201).json({ success: true, message: 'Barang ditambahkan ke keranjang' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal menambahkan ke keranjang' });
    }
});

// MENGHAPUS PRODUK DARI KERANJANG
router.delete('/:product_id', async (req, res) => {
    try {
        const [result] = await db.query(
            'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
            [req.user.id, req.params.product_id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Barang tidak ada di keranjang' });
        }
        res.json({ success: true, message: 'Barang dihapus dari keranjang' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal menghapus dari keranjang' });
    }
});

module.exports = router;