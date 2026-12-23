const express = require('express');
const path = require('node:path');
const { requireLogin } = require('./middleware/auth');
const { requireKey } = require('./middleware/apiKey');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use('/ui', express.static(path.join(__dirname, 'public')));
app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});
app.get('/', (req, res) => res.json({ message: 'REST API Mahasiswa aktif', ui: '/ui/' }));
app.use('/auth', require('./routes/auth'));
app.use('/api-key', requireLogin, require('./routes/apiKey'));
app.use('/mahasiswa', requireKey, require('./routes/mahasiswa'));
app.use('/chat', requireLogin, requireKey, require('./routes/chat'));

app.use((req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan.' }));
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'JSON tidak valid.' });
    if (err.status === 413) return res.status(413).json({ message: 'Ukuran request terlalu besar.' });
    if (err.code === '23505') return res.status(409).json({ message: 'Data sudah terdaftar.' });
    console.error('Kesalahan server:', err.code || err.name);
    res.status(500).json({ message: 'Terjadi kesalahan server. Cek terminal dan database.' });
});

module.exports = app;
