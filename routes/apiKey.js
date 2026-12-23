const router = require('express').Router();
const { randomBytes } = require('node:crypto');
const db = require('../config/db');
const { digest } = require('../middleware/apiKey');

router.post('/generate', async (req, res) => {
    const key = randomBytes(6).toString('base64url');
    await db.query(
        `INSERT INTO api_key(akun_id, api_key) VALUES ($1, $2)
         ON CONFLICT (akun_id) DO UPDATE SET api_key = excluded.api_key`,
        [req.account.id, digest(key)]
    );
    res.status(201).json({ api_key: key, message: 'Key aktif. Simpan sebelum menutup halaman.' });
});

router.delete('/me', async (req, res) => {
    const result = await db.query('DELETE FROM api_key WHERE akun_id = $1', [req.account.id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Belum ada key untuk akun ini.' });
    res.json({ message: 'Key akun berhasil dicabut.' });
});

module.exports = router;
