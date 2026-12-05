const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { verifyToken } = require('../middleware/auth');

router.use(verifyToken);

// MENAMPILKAN FAVORIT
router.get('/', async (req, res) => {
    try {
        const [items] = await db.query(
            `SELECT
                p.id AS product_id,
                p.nama AS product_name,
                p.harga AS price,
                p.durasi_pakai_bulan,
                p.kondisi_skor,
                p.foto AS image,
                p.status,
                c.nama AS category_name,
                a.nama AS area_name
             FROM favorites f
             JOIN products p ON f.product_id = p.id
             JOIN categories c ON p.category_id = c.id
             JOIN areas a ON p.area_id = a.id
             WHERE f.user_id = ?
             ORDER BY f.created_at DESC`,
            [req.user.id]
        );
        res.json({ success: true, message: 'Data favorit berhasil ditampilkan', data: items });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal mengambil favorit' });
    }
});

// MENAMBAHKAN KE FAVORIT
router.post('/', async (req, res) => {
    try {
        const { product_id } = req.body;
        if (!product_id) {
            return res.status(400).json({ success: false, message: 'product_id wajib diisi' });
        }
        const [rows] = await db.query('SELECT id FROM products WHERE id = ?', [product_id]);
        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
        }
        await db.query(
            'INSERT IGNORE INTO favorites (user_id, product_id) VALUES (?, ?)',
            [req.user.id, product_id]
        );
        res.status(201).json({ success: true, message: 'Barang disimpan ke favorit' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal menyimpan favorit' });
    }
});

// MENGHAPUS DARI FAVORIT
router.delete('/:product_id', async (req, res) => {
    try {
        const [result] = await db.query(
            'DELETE FROM favorites WHERE user_id = ? AND product_id = ?',
            [req.user.id, req.params.product_id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Barang tidak ada di favorit' });
        }
        res.json({ success: true, message: 'Barang dihapus dari favorit' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal menghapus favorit' });
    }
});

module.exports = router;