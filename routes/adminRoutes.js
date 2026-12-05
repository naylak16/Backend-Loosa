const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { verifyToken, authorizeRole } = require('../middleware/auth');

router.use(verifyToken, authorizeRole('admin'));

// RINGKASAN AKTIVITAS LOOSA
router.get('/stats', async (req, res) => {
    try {
        const [[ringkasan]] = await db.query(
            `SELECT
                COUNT(*) AS produk_terdaftar,
                COALESCE(SUM(status = 'tersedia'), 0) AS produk_tersedia,
                COALESCE(SUM(status = 'dinego'), 0) AS sedang_dinego,
                COALESCE(SUM(status = 'terjual'), 0) AS produk_terjual,
                COUNT(DISTINCT category_id) AS kategori_aktif
             FROM products`
        );
        const [perKategori] = await db.query(
            `SELECT c.nama AS category_name, COUNT(p.id) AS jumlah
             FROM categories c
             LEFT JOIN products p ON p.category_id = c.id
             GROUP BY c.id, c.nama
             ORDER BY c.id`
        );
        const [[pengguna]] = await db.query('SELECT COUNT(*) AS total_pengguna FROM users');

        res.json({
            success: true,
            message: 'Statistik berhasil ditampilkan',
            data: {
                produk_terdaftar: Number(ringkasan.produk_terdaftar),
                produk_tersedia: Number(ringkasan.produk_tersedia),
                sedang_dinego: Number(ringkasan.sedang_dinego),
                produk_terjual: Number(ringkasan.produk_terjual),
                kategori_aktif: Number(ringkasan.kategori_aktif),
                total_pengguna: Number(pengguna.total_pengguna),
                produk_per_kategori: perKategori.map(k => ({
                    category_name: k.category_name,
                    jumlah: Number(k.jumlah)
                }))
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal mengambil statistik' });
    }
});

module.exports = router;