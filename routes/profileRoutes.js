const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { verifyToken } = require('../middleware/auth');

router.use(verifyToken);

// MELIHAT PROFIL
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT u.id, u.nama_lengkap AS name, u.email, u.no_hp AS phone,
                    u.role, u.area_id, a.nama AS area_name, u.notif_ringkasan
             FROM users u
             LEFT JOIN areas a ON u.area_id = a.id
             WHERE u.id = ?`,
            [req.user.id]
        );
        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan' });
        }
        res.json({ success: true, message: 'Profil berhasil ditampilkan', data: rows[0] });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal mengambil profil' });
    }
});

// MENGUBAH PROFIL (field yang tidak dikirim tidak berubah)
router.put('/', async (req, res) => {
    try {
        const { name, email, phone, area_id, notif_ringkasan } = req.body;

        if (email) {
            const [dup] = await db.query(
                'SELECT id FROM users WHERE email = ? AND id <> ?',
                [email, req.user.id]
            );
            if (dup.length) {
                return res.status(409).json({ success: false, message: 'Email sudah dipakai' });
            }
        }

        await db.query(
            `UPDATE users SET
                nama_lengkap = COALESCE(?, nama_lengkap),
                email = COALESCE(?, email),
                no_hp = COALESCE(?, no_hp),
                area_id = COALESCE(?, area_id),
                notif_ringkasan = COALESCE(?, notif_ringkasan)
             WHERE id = ?`,
            [name ?? null, email ?? null, phone ?? null, area_id ?? null,
            notif_ringkasan ?? null, req.user.id]
        );

        res.json({ success: true, message: 'Profil berhasil diperbarui' });
    } catch (error) {
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ success: false, message: 'Area tidak valid' });
        }
        console.error(error);
        res.status(500).json({ success: false, message: 'Gagal memperbarui profil' });
    }
});

module.exports = router;