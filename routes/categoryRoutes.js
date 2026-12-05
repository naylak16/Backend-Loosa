const express = require('express');
const router = express.Router();
const { db } = require('../db');

// MENAMPILKAN SEMUA KATEGORI
router.get('/', async (req, res) => {
    try {
        const [categories] = await db.query(
            'SELECT id, nama AS category_name FROM categories ORDER BY id'
        );
        res.json({
            success: true,
            message: 'Data kategori berhasil ditampilkan',
            data: categories
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Gagal mengambil data kategori'
        });
    }
});

module.exports = router;