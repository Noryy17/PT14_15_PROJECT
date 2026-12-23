const pool = require('./config/db');
const app = require('./app');

async function start() {
    if (process.env.JWT_SECRET?.length < 32 || !process.env.JWT_SECRET || !process.env.REGISTRATION_CODE) {
        throw new Error('Cek JWT_SECRET (minimal 32 karakter) dan REGISTRATION_CODE di .env.');
    }
    await pool.query('SELECT a.id, k.akun_id, m.nim FROM akun a, api_key k, mahasiswa m LIMIT 0');
    const port = Number(process.env.PORT || 3000);
    app.listen(port, '127.0.0.1', () => {
        console.log('Database terhubung. Buka http://localhost:' + port + '/ui/');
        console.log('Chatbot:', process.env.OPENROUTER_API_KEY ? 'OpenRouter dengan cadangan lokal' : 'mode lokal');
    });
}

start().catch(async error => {
    console.error('Server gagal dimulai:', error.message, 'Jalankan npm run setup.');
    await pool.end();
    process.exitCode = 1;
});
