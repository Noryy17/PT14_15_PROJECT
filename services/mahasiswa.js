const db = require('../config/db');

const validNim = nim => typeof nim === 'string' && /^\d{1,20}$/.test(nim);

function validRange(start, end) {
    return Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
        start >= 1 && end >= start && end - start < 100;
}

async function range(start, end) {
    return (await db.query(
        'SELECT nim, nama, no_hp FROM mahasiswa ORDER BY nim LIMIT $1 OFFSET $2',
        [end - start + 1, start - 1]
    )).rows;
}

async function record(nim) {
    return (await db.query('SELECT nim, nama, no_hp FROM mahasiswa WHERE nim = $1', [nim])).rows[0];
}

async function count() {
    return Number((await db.query('SELECT count(*) AS total FROM mahasiswa')).rows[0].total);
}

async function search(term) {
    return (await db.query(
        'SELECT nim, nama FROM mahasiswa WHERE strpos(lower(nama), lower($1)) > 0 ORDER BY nim LIMIT 20',
        [term]
    )).rows;
}

module.exports = { validNim, validRange, range, record, count, search };
