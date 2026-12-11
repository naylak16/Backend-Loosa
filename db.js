const mysql = require('mysql2/promise');
require('dotenv').config();

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306,
    decimalNumbers: true
});

// Menguji koneksi database
async function testConnection() {
    try {
        const connection = await db.getConnection();
        console.log('Database Loosa berhasil terhubung!');
        connection.release();
    } catch (error) {
        console.error('Koneksi database gagal:', error.message);
    }
}

module.exports = { db, testConnection };