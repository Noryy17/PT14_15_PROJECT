const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { issueToken } = require('../middleware/auth');

function credentials(body) {
    if (typeof body?.username !== 'string' || typeof body.password !== 'string') return null;
    const username = body.username.trim().toLowerCase();
    const password = body.password;
    if (!/^[a-z0-9_.-]{3,32}$/.test(username) || password.trim().length < 8 ||
        Buffer.byteLength(password) > 72) return null;
    return { username, password };
}

router.post('/register', async (req, res) => {
    const input = credentials(req.body);
    if (!input) return res.status(400).json({
        message: 'Username 3–32 karakter (huruf, angka, titik, - atau _). Password minimal 8 karakter, maksimal 72 byte.'
    });
    // Akun terdaftar dapat menerbitkan kunci CRUD. Batasi pendaftaran ke pemegang kode lokal.
    if (!process.env.REGISTRATION_CODE || req.body.code !== process.env.REGISTRATION_CODE) {
        return res.status(403).json({ message: 'Kode registrasi salah. Cek terminal saat setup.' });
    }
    const hash = await bcrypt.hash(input.password, 12);
    const { rows } = await db.query(
        'INSERT INTO akun(username, password_hash) VALUES($1, $2) ON CONFLICT DO NOTHING RETURNING id, username',
        [input.username, hash]
    );
    if (!rows.length) return res.status(409).json({ message: 'Username sudah terdaftar. Silakan login.' });
    res.status(201).json({ message: 'Registrasi berhasil. Silakan login.', user: rows[0] });
});

router.post('/login', async (req, res) => {
    const input = credentials(req.body);
    const account = input && (await db.query(
        'SELECT id, username, password_hash FROM akun WHERE username = $1', [input.username]
    )).rows[0];
    if (!account || !await bcrypt.compare(input.password, account.password_hash)) {
        return res.status(401).json({ message: 'Username atau password salah.' });
    }
    res.json({ username: account.username, token: issueToken(account), expiresIn: 3600 });
});

module.exports = router;
