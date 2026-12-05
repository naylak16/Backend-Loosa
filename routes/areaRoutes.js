const express = require('express');
const router = express.Router();
const { db } = require('../db');

// MENAMPILKAN SEMUA AREA COD
router.get('/', async (req, res) => {
    try {
        const [areas] = await db.query(
            'SELECT id, nama AS area_name FROM areas ORDER BY nama'
        );
        res.json({
            success: true,
            message: 'Data area berhasil ditampilkan',
            data: areas
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Gagal mengambil data area'
        });
    }
});

module.exports = router;