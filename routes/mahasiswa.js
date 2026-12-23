const router = require('express').Router();
const db = require('../config/db');
const students = require('../services/mahasiswa');

function validBody(req, res, next) {
    const { nama, no_hp } = req.body || {};
    if (typeof nama !== 'string' || !/^[\p{L}][\p{L}\p{M} .’'\-]{0,99}$/u.test(nama.trim())) {
        return res.status(400).json({ message: 'Nama wajib diisi, maksimal 100 karakter tanpa angka.' });
    }
    if (typeof no_hp !== 'string' || !/^\+?\d{8,15}$/.test(no_hp.trim())) {
        return res.status(400).json({ message: 'No. HP harus berupa teks berisi 8–15 digit, boleh diawali +.' });
    }
    req.body.nama = nama.trim();
    req.body.no_hp = no_hp.trim();
    next();
}

function checkNim(req, res, next) {
    const nim = req.method === 'POST' ? req.body?.nim : req.params.nim;
    if (!students.validNim(nim)) {
        return res.status(400).json({ message: 'NIM harus berupa teks berisi 1–20 digit.' });
    }
    next();
}

const missing = res => res.status(404).json({ message: 'Mahasiswa tidak ditemukan.' });

router.get('/', async (req, res) => {
    res.json((await db.query('SELECT nim, nama, no_hp FROM mahasiswa ORDER BY nim')).rows);
});

router.get('/range', async (req, res) => {
    const { start, end } = req.query;
    const integer = v => typeof v === 'string' && /^\d+$/.test(v);
    if (!integer(start) || !integer(end) || !students.validRange(Number(start), Number(end))) {
        return res.status(400).json({ message: 'Rentang mulai dari 1, maksimal 100 baris dan end tidak kurang dari start.' });
    }
    res.json(await students.range(Number(start), Number(end)));
});

router.get('/:nim', checkNim, async (req, res) => {
    const row = await students.record(req.params.nim);
    if (!row) return missing(res);
    res.json(row);
});

router.post('/', checkNim, validBody, async (req, res) => {
    const { nim, nama, no_hp } = req.body;
    const result = await db.query(
        'INSERT INTO mahasiswa(nim, nama, no_hp) VALUES ($1, $2, $3) ON CONFLICT (nim) DO NOTHING RETURNING *',
        [nim, nama, no_hp]
    );
    if (!result.rowCount) return res.status(409).json({ message: 'NIM sudah terdaftar.' });
    res.status(201).json({ message: 'Mahasiswa berhasil ditambahkan.', data: result.rows[0] });
});

router.put('/:nim', checkNim, validBody, async (req, res) => {
    const { nama, no_hp } = req.body;
    const result = await db.query(
        'UPDATE mahasiswa SET nama = $1, no_hp = $2 WHERE nim = $3 RETURNING *',
        [nama, no_hp, req.params.nim]
    );
    if (!result.rowCount) return missing(res);
    res.json({ message: 'Mahasiswa berhasil diubah.', data: result.rows[0] });
});

router.delete('/:nim', checkNim, async (req, res) => {
    const result = await db.query('DELETE FROM mahasiswa WHERE nim = $1', [req.params.nim]);
    if (!result.rowCount) return missing(res);
    res.json({ message: 'Mahasiswa berhasil dihapus.' });
});

module.exports = router;
