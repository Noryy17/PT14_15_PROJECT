const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const dotenv = require('dotenv');

async function setup() {
    if (!fs.existsSync('.env')) {
        fs.copyFileSync('.env.example', '.env');
        console.log('File .env dibuat. Isi DB_PASSWORD dan cek DB_NAME, lalu jalankan npm run setup lagi.');
        return;
    }
    let env = fs.readFileSync('.env', 'utf8');
    const vars = dotenv.parse(env);
    for (const [key, bytes] of [['JWT_SECRET', 32], ['REGISTRATION_CODE', 6]]) {
        if (vars[key] || process.env[key]) continue;
        const value = randomBytes(bytes).toString('base64url');
        const pattern = new RegExp('^[ \\t]*' + key + '[ \\t]*=.*$', 'm');
        env = pattern.test(env) ? env.replace(pattern, key + '=' + value) : env + '\n' + key + '=' + value + '\n';
    }
    if (env !== fs.readFileSync('.env', 'utf8')) fs.writeFileSync('.env', env);
    const db = require('../config/db');
    try {
        await db.query(fs.readFileSync('database/schema.sql', 'utf8'));
        console.log('Tabel siap. Kode registrasi lokal (jangan dibagikan):', process.env.REGISTRATION_CODE);
        console.log('Jalankan npm run dev, lalu buka http://localhost:' + (process.env.PORT || 3000) + '/ui/');
    } finally {
        await db.end();
    }
}

setup().catch(error => {
    console.error('Setup gagal. Cek database PostgreSQL dan .env.', error.message);
    process.exitCode = 1;
});
