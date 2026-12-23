const { createHash } = require('node:crypto');
const db = require('../config/db');

function digest(key) {
    return 'sha256:' + createHash('sha256').update(key).digest('hex');
}

async function requireKey(req, res, next) {
    const key = req.get('x-api-key')?.trim();
    if (!key) return res.status(401).json({ message: 'API Key wajib diisi' });
    // Kunci manual PT14 masih bisa dipakai. Kunci baru selalu disimpan sebagai hash.
    const { rows } = await db.query(
        `SELECT no, akun_id FROM api_key
         WHERE api_key = $1 OR (akun_id IS NULL AND api_key = $2 AND api_key NOT LIKE 'sha256:%')`,
        [digest(key), key]
    );
    if (!rows.length || (req.account && rows[0].akun_id != null && rows[0].akun_id !== req.account.id)) {
        return res.status(403).json({ message: 'API Key tidak valid untuk akses ini' });
    }
    req.apiKey = rows[0];
    next();
}

module.exports = { requireKey, digest };
