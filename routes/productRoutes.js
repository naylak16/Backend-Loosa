
const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { verifyToken, authorizeRole } = require('../middleware/auth');

const SELECT_PRODUK = `
    SELECT
        p.id,
        p.nama AS product_name,
        p.harga AS price,
        p.durasi_pakai_bulan,
        p.kondisi_skor,
        p.catatan_minus,
        p.foto AS image,
        p.status,
        p.jumlah_dilihat,
        p.category_id,
        c.nama AS category_name,
        p.area_id,
        a.nama AS area_name,
        u.nama_lengkap AS seller_name,
        COALESCE(p.seller_phone, u.no_hp) AS seller_phone
    FROM products p
    JOIN users u ON p.seller_id = u.id
    JOIN categories c ON p.category_id = c.id
    JOIN areas a ON p.area_id = a.id`;

// Pastikan yang mengubah/menghapus adalah pemilik produk atau admin
async function cekPemilik(req, res) {
    const [rows] = await db.query('SELECT seller_id FROM products WHERE id = ?', [req.params.id]);
    if (!rows.length) {
        res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
        return false;
    }
    if (req.user.role !== 'admin' && rows[0].seller_id !== req.user.id) {
        res.status(403).json({ success: false, message: 'Bukan produk milikmu' });
        return false;
    }
    return true;
}

// MENAMPILKAN PRODUK (filter: search, category, area, min_kondisi, page, limit)
router.get('/', async (req, res) => {
    try {
        const { search, category, area, min_kondisi } = req.query;
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);

        const where = ["p.status <> 'terjual'"];
        const params = [];
        if (search) { where.push('p.nama LIKE ?'); params.push(`%${search}%`); }
        if (category) { where.push('p.category_id = ?'); params.push(category); }
        if (area) { where.push('p.area_id = ?'); params.push(area); }
        if (min_kondisi) { where.push('p.kondisi_skor >= ?'); params.push(min_kondisi); }

        const [products] = await db.query(
            `${SELECT_PRODUK}
             WHERE ${where.join(' AND ')}
             ORDER BY p.created_at DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, (page - 1) * limit]
        );

        res.json({
            success: true,
            message: 'Data produk berhasil ditampilkan',
            data: products
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal mengambil data produk' });
    }
});

// DETAIL PRODUK
router.get('/:id', async (req, res) => {
    try {
        const [rows] = await db.query(`${SELECT_PRODUK} WHERE p.id = ?`, [req.params.id]);
        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
        }
        await db.query('UPDATE products SET jumlah_dilihat = jumlah_dilihat + 1 WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Detail produk berhasil ditampilkan', data: rows[0] });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal mengambil detail produk' });
    }
});

// MENAMBAHKAN PRODUK BARU (penjual / admin)
router.post('/', verifyToken, authorizeRole('penjual', 'admin'), async (req, res) => {
    try {
        const {
            category_id, area_id, product_name, price,
            durasi_pakai_bulan, kondisi_skor, catatan_minus,
            seller_phone, image, status
        } = req.body;

        if (!category_id || !area_id || !product_name || !price ||
            durasi_pakai_bulan == null || kondisi_skor == null) {
            return res.status(400).json({
                success: false,
                message: 'Kategori, area, nama, harga, durasi pemakaian, dan kondisi wajib diisi'
            });
        }

        const [result] = await db.query(
            `INSERT INTO products
             (seller_id, category_id, area_id, nama, harga, durasi_pakai_bulan,
              kondisi_skor, catatan_minus, seller_phone, foto, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                req.user.id,            // diambil dari token, bukan dari body
                category_id, area_id, product_name, price,
                durasi_pakai_bulan, kondisi_skor,
                catatan_minus || null, seller_phone || null,
                image || null, status || 'tersedia'
            ]
        );

        res.status(201).json({
            success: true,
            message: 'Produk berhasil ditambahkan',
            product_id: result.insertId
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal menambahkan produk' });
    }
});

// MENGUBAH DATA PRODUK (pemilik / admin); field yang tidak dikirim tidak berubah
router.put('/:id', verifyToken, authorizeRole('penjual', 'admin'), async (req, res) => {
    try {
        if (!(await cekPemilik(req, res))) return;

        const {
            product_name, category_id, area_id, price,
            durasi_pakai_bulan, kondisi_skor, catatan_minus,
            seller_phone, image, status
        } = req.body;

        await db.query(
            `UPDATE products SET
                nama = COALESCE(?, nama),
                category_id = COALESCE(?, category_id),
                area_id = COALESCE(?, area_id),
                harga = COALESCE(?, harga),
                durasi_pakai_bulan = COALESCE(?, durasi_pakai_bulan),
                kondisi_skor = COALESCE(?, kondisi_skor),
                catatan_minus = COALESCE(?, catatan_minus),
                seller_phone = COALESCE(?, seller_phone),
                foto = COALESCE(?, foto),
                status = COALESCE(?, status)
             WHERE id = ?`,
            [
                product_name ?? null, category_id ?? null, area_id ?? null, price ?? null,
                durasi_pakai_bulan ?? null, kondisi_skor ?? null, catatan_minus ?? null,
                seller_phone ?? null, image ?? null, status ?? null,
                req.params.id
            ]
        );

        res.json({ success: true, message: 'Produk berhasil diperbarui' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal memperbarui produk' });
    }
});

// MENGHAPUS PRODUK (pemilik / admin)
router.delete('/:id', verifyToken, authorizeRole('penjual', 'admin'), async (req, res) => {
    try {
        if (!(await cekPemilik(req, res))) return;
        await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Produk berhasil dihapus' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal menghapus produk' });
    }
});

module.exports = router;
