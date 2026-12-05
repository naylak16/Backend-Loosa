const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../db');

// REGISTRASI PENGGUNA
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, phone, area_id } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Nama, email, dan password wajib diisi'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password minimal 8 karakter'
            });
        }

        const [existingUsers] = await db.query(
            'SELECT id FROM users WHERE email = ?',
            [email]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({
                success: false,
                message: 'Email sudah terdaftar'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        // role selalu 'pembeli' saat daftar; admin dibuat manual lewat database
        await db.query(
            `INSERT INTO users
            (nama_lengkap, email, password_hash, no_hp, area_id, role)
            VALUES (?, ?, ?, ?, ?, 'pembeli')`,
            [name, email, hashedPassword, phone || null, area_id || null]
        );

        res.status(201).json({
            success: true,
            message: 'Registrasi berhasil'
        });

    } catch (error) {
        // area_id yang dikirim tidak ada di tabel areas
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Area tidak valid'
            });
        }
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Registrasi gagal'
        });
    }
});

// LOGIN PENGGUNA
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email dan password wajib diisi'
            });
        }

        const [users] = await db.query(
            'SELECT * FROM users WHERE email = ?',
            [email]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Email atau password salah'
            });
        }

        const user = users[0];

        const isMatch = await bcrypt.compare(password, user.password_hash);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Email atau password salah'
            });
        }

        // Token memuat id dan role, dipakai oleh verifyToken di middleware
        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            success: true,
            message: 'Login berhasil',
            data: {
                token,
                id: user.id,
                name: user.nama_lengkap,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Login gagal'
        });
    }
});

module.exports = router;