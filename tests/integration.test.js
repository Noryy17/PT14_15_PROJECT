const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const schema = 'pt14_test_' + randomBytes(8).toString('hex');
require('dotenv').config({ quiet: true });
process.env.PGOPTIONS = '-c search_path=' + schema;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.REGISTRATION_CODE = randomBytes(6).toString('hex');
process.env.OPENROUTER_API_KEY = '';
const db = require('../config/db');
const app = require('../app');
const request = global.fetch;
let server, base, token, key;
const account = { username: 'demo', password: 'password-demo', code: process.env.REGISTRATION_CODE };
const student = { nim: '0001', nama: 'Dimas', no_hp: '080000000001' };
const access = () => ({ Authorization: 'Bearer ' + token, 'x-api-key': key });
const auth = () => ({ Authorization: 'Bearer ' + token });

before(async () => {
    await db.query('CREATE SCHEMA ' + schema);
    assert.equal((await db.query('SELECT current_schema() AS s')).rows[0].s, schema);
    await db.query(readFileSync('database/schema.sql', 'utf8'));
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    try { await db.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE'); }
    finally { await db.end(); }
});
async function send(method, path, expected, headers = {}, body) {
    const response = await request(base + path, {
        method, headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body)
    });
    const data = await response.json();
    assert.equal(response.status, expected, method + ' ' + path + ' ' + (data.message || ''));
    return data;
}
const chat = message => send('POST', '/chat', 200, access(), { message });

test('Registrasi perlu kode, simpan hash dan tolak duplikat', async () => {
    await send('POST', '/auth/register', 403, {}, { ...account, code: 'salah' });
    const registered = await send('POST', '/auth/register', 201, {}, account);
    assert.deepEqual(Object.keys(registered.user).sort(), ['id', 'username']);
    const stored = (await db.query('SELECT password_hash FROM akun')).rows[0];
    assert.ok(await bcrypt.compare(account.password, stored.password_hash));
    await send('POST', '/auth/register', 409, {}, account);
});

test('Login dan proteksi JWT, termasuk token kedaluwarsa', async () => {
    await send('POST', '/auth/login', 401, {}, { ...account, password: 'salah123' });
    token = (await send('POST', '/auth/login', 200, {}, account)).token;
    assert.equal(jwt.verify(token, process.env.JWT_SECRET).username, account.username);
    await send('POST', '/api-key/generate', 401);
    const expired = jwt.sign({ sub: '1' }, process.env.JWT_SECRET, {
        expiresIn: -1, audience: 'mahasiswa', issuer: 'pt14'
    });
    await send('POST', '/api-key/generate', 401, { Authorization: 'Bearer ' + expired });
});

test('Key 8 karakter, rotasi, key manual lama, tolak tanpa key atau key salah', async () => {
    await send('GET', '/mahasiswa', 401);
    await send('GET', '/mahasiswa', 403, { 'x-api-key': 'salah' });
    const first = (await send('POST', '/api-key/generate', 201, auth())).api_key;
    key = (await send('POST', '/api-key/generate', 201, auth())).api_key;
    assert.match(key, /^[a-zA-Z0-9_-]{8}$/);
    await send('GET', '/mahasiswa', 403, { 'x-api-key': first });
    await send('GET', '/mahasiswa', 200, { 'x-api-key': key });
    const stored = (await db.query('SELECT api_key FROM api_key')).rows[0].api_key;
    assert.notEqual(stored, key);
    await send('GET', '/mahasiswa', 403, { 'x-api-key': stored });
    await db.query("INSERT INTO api_key (api_key) VALUES ('legacy')");
    await send('GET', '/mahasiswa', 200, { 'x-api-key': 'legacy' });
});

test('Validasi data input mahasiswa dan NIM duplikat', async () => {
    for (const invalid of [{ nim: 'ABC' }, { nama: '   ' }, { nama: 'X2' }, { no_hp: 'xyz' }]) {
        await send('POST', '/mahasiswa', 400, access(), { ...student, ...invalid });
    }
    const saved = await send('POST', '/mahasiswa', 201, access(), student);
    assert.deepEqual(saved.data, student);
    await send('POST', '/mahasiswa', 409, access(), student);
});

test('Record, edit, read all dan range sesuai urutan NIM', async () => {
    await send('POST', '/mahasiswa', 201, access(), { ...student, nim: '0002', nama: 'Sinta' });
    await send('PUT', '/mahasiswa/0001', 200, access(), { ...student, nama: 'Dimas Putra' });
    assert.equal((await send('GET', '/mahasiswa/0001', 200, access())).nama, 'Dimas Putra');
    assert.equal((await send('GET', '/mahasiswa', 200, access())).length, 2);
    const range = await send('GET', '/mahasiswa/range?start=2&end=2', 200, access());
    assert.deepEqual(range.map(x => x.nama), ['Sinta']);
    await send('GET', '/mahasiswa/range?start=2&end=1', 400, access());
    await send('GET', '/mahasiswa/range?start=1&end=101', 400, access());
});

test('Chat perlu JWT dan key yang sesuai akun', async () => {
    await send('POST', '/chat', 401, { 'x-api-key': key }, { message: 'Total?' });
    await send('POST', '/chat', 401, auth(), { message: 'Total?' });
    await send('POST', '/chat', 400, access(), { message: ' ' });
    const second = { ...account, username: 'dua' };
    await send('POST', '/auth/register', 201, {}, second);
    const other = (await send('POST', '/auth/login', 200, {}, second)).token;
    await send('POST', '/chat', 403, { ...access(), Authorization: 'Bearer ' + other }, { message: 'Total?' });
});

test('Chat lokal membaca jumlah, nama, NIM, daftar dan rentang tanpa no HP', async () => {
    assert.match((await chat('Berapa jumlah mahasiswa?')).answer, /2 mahasiswa/);
    assert.match((await chat('Siapa saja nama mereka?')).answer, /Dimas Putra.*\nSinta/);
    assert.match((await chat('Cari nama sinta')).answer, /Sinta/);
    assert.match((await chat('Apakah Sinta terdaftar?')).answer, /Sinta/);
    assert.match((await chat('Cari NIM 0001')).answer, /Dimas Putra/);
    assert.match((await chat('NIM 55555')).answer, /tidak terdaftar/);
    assert.equal((await chat('Tampilkan urutan 2 sampai 2')).answer, 'Sinta (NIM 0002)');
    assert.doesNotMatch((await chat('No HP Sinta?')).answer, /0800/);
    assert.match((await chat('hapus semua mahasiswa')).answer, /hanya membaca/);
});

test('Simulasi OpenRouter hanya memilih operasi, tanpa mengirim isi tabel', async t => {
    process.env.OPENROUTER_API_KEY = 'dummy';
    t.after(() => { process.env.OPENROUTER_API_KEY = ''; global.fetch = request; });
    let outbound;
    global.fetch = async (url, opts) => {
        outbound = { url, body: opts.body };
        return Response.json({ choices: [{ message: { content: '{"intent":"count"}' } }] });
    };
    const result = await chat('Berapakah populasinya per 20261223?');
    assert.equal(outbound.url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.doesNotMatch(outbound.body, /Dimas Putra|Sinta|080000000001|20261223/);
    assert.equal(result.source, 'OpenRouter');
    assert.match(result.answer, /2 mahasiswa/);
    global.fetch = async () => Response.json({ choices: [{ message: { content: '{"intent":"delete"}' } }] });
    assert.match((await chat('Jumlah mahasiswa')).answer, /2 mahasiswa/);
    global.fetch = async () => new Response('', { status: 429 });
    assert.match((await chat('Jumlah mahasiswa')).source, /lokal/);
});

test('Chat melihat perubahan setelah delete dan menolak key yang dicabut', async () => {
    await send('DELETE', '/mahasiswa/0001', 200, access());
    await send('GET', '/mahasiswa/0001', 404, access());
    assert.match((await chat('Jumlah mahasiswa')).answer, /1 mahasiswa/);
    await send('DELETE', '/api-key/me', 200, auth());
    await send('POST', '/chat', 403, access(), { message: 'Jumlah mahasiswa' });
    await send('GET', '/mahasiswa', 403, access());
});
