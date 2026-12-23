'use strict';

const el = id => document.getElementById(id);
const value = id => el(id).value.trim();
let token = '';
let registering = false;
let busy = false;

function status(text, error = false) {
    el('status').textContent = text;
    el('status').classList.toggle('error', error);
}

function updateSession(username) {
    el('authForm').hidden = !!token;
    el('session').hidden = !token;
    el('account').textContent = username;
    el('mode').textContent = token ? 'Login · ' + username : 'Belum login';
    el('generate').disabled = el('revoke').disabled = !token;
    el('authNote').textContent = token ? 'Sesi login aktif selama 1 jam.' : 'Daftar jika kamu belum punya akun.';
    el('keyNote').textContent = token ? 'Klik Generate atau masukkan key yang sudah ada.' : 'Masukkan key lama atau login untuk membuat key baru.';
}

function resetPrivateData() {
    if (el('tableBody').querySelector('.selected')) clearFields();
    renderTable([], 'Isi API Key lalu klik Read All untuk melihat data.');
    el('messages').replaceChildren();
    el('response').textContent = 'Belum ada permintaan.';
    el('details').open = false;
}

function setKey(key) {
    resetPrivateData();
    el('apiKey').value = key;
    el('apiKey').type = 'password';
    el('reveal').setAttribute('aria-pressed', 'false');
    el('reveal').textContent = 'Lihat';
}

function signOut() {
    token = '';
    setKey('');
    clearFields();
    el('message').value = '';
    el('authForm').reset();
    updateSession('');
}

async function run(task, report) {
    if (busy) return;
    busy = true;
    el('apiKey').readOnly = true;
    el('logout').disabled = true;
    status('Memproses…');
    try {
        await task();
    } catch (err) {
        const message = err instanceof TypeError ? 'Tidak dapat terhubung ke server.' : err.message;
        status(message, true);
        if (report) report(message);
    } finally {
        busy = false;
        el('logout').disabled = false;
        el('apiKey').readOnly = false;
    }
}

async function api(method, path, body, show = false) {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (path.startsWith('/api-key') || path === '/chat') headers.Authorization = 'Bearer ' + token;
    if ((path.startsWith('/mahasiswa') || path === '/chat') && value('apiKey')) {
        headers['x-api-key'] = value('apiKey');
    }
    const res = await fetch(path, { method, headers, body: JSON.stringify(body) });
    const data = await res.json();
    const result = method + ' ' + path + ' · HTTP ' + res.status;
    if (show) {
        el('response').textContent = result + '\n' + JSON.stringify(data, null, 2);
        el('details').open = !res.ok;
    }
    if (!res.ok) {
        if (res.status === 401 && (path.startsWith('/api-key') ||
            (path === '/chat' && data.message.includes('JWT')))) signOut();
        throw new Error('HTTP ' + res.status + ' · ' + data.message);
    }
    status(result + (data.message ? ' · ' + data.message : ''));
    return data;
}

function authMode(register) {
    registering = register;
    el('codeWrap').hidden = !register;
    el('code').required = register;
    el('signIn').textContent = register ? 'Daftar' : 'Login';
    el('switchAuth').textContent = register ? 'Kembali' : 'Daftar akun';
    el('password').autocomplete = register ? 'new-password' : 'current-password';
    el('authNote').textContent = register ? 'Gunakan password minimal 8 karakter.' : 'Daftar jika kamu belum punya akun.';
}

el('switchAuth').onclick = () => { if (!busy) authMode(!registering); };
el('authForm').onsubmit = event => {
    event.preventDefault();
    run(async () => {
        const credentials = { username: value('username'), password: el('password').value };
        if (registering) {
            await api('POST', '/auth/register', { ...credentials, code: value('code') });
            el('code').value = '';
            authMode(false);
            el('authNote').textContent = 'Registrasi berhasil. Klik Login untuk masuk.';
            return;
        }
        const result = await api('POST', '/auth/login', credentials);
        token = result.token;
        el('password').value = '';
        updateSession(result.username);
    }, message => { el('authNote').textContent = message; });
};
el('logout').onclick = () => { signOut(); status('Keluar dari sesi browser.'); };

el('apiKey').oninput = () => {
    resetPrivateData();
    el('keyNote').textContent = 'Klik Read All untuk menguji key.';
};
el('reveal').onclick = () => {
    const visible = el('apiKey').type === 'password';
    el('apiKey').type = visible ? 'text' : 'password';
    el('reveal').textContent = visible ? 'Tutup' : 'Lihat';
    el('reveal').setAttribute('aria-pressed', String(visible));
};
el('copy').onclick = async () => {
    if (!value('apiKey')) return status('Belum ada API Key.', true);
    try {
        await navigator.clipboard.writeText(value('apiKey'));
        status('API Key disalin.');
    } catch {
        status('Klik Lihat dan salin key secara manual.', true);
    }
};
el('generate').onclick = () => {
    if (!confirm('Buat key 8 karakter? Key yang pernah dibuat untuk akun ini akan dinonaktifkan.')) return;
    run(async () => {
        const data = await api('POST', '/api-key/generate');
        setKey(data.api_key);
        el('keyNote').textContent = 'Key siap dipakai. Salin untuk Postman sebelum menutup halaman.';
    });
};
el('revoke').onclick = () => {
    if (!confirm('Cabut key hasil Generate milik akun ini?')) return;
    run(async () => {
        await api('DELETE', '/api-key/me');
        setKey('');
        el('keyNote').textContent = 'Key dicabut. Klik Generate untuk membuat key baru.';
    });
};

function showChat(chat) {
    el('studentsTab').setAttribute('aria-pressed', String(!chat));
    el('chatTab').setAttribute('aria-pressed', String(chat));
    el('students').hidden = chat;
    el('chat').hidden = !chat;
}
el('studentsTab').onclick = () => showChat(false);
el('chatTab').onclick = () => showChat(true);

function clearFields() {
    for (const id of ['nim', 'nama', 'no_hp']) el(id).value = '';
    el('tableBody').querySelector('.selected')?.classList.remove('selected');
}
el('clear').onclick = clearFields;

function renderTable(rows, empty = 'Tidak ada data.') {
    const tbody = el('tableBody');
    tbody.replaceChildren();
    el('empty').hidden = rows.length > 0;
    el('empty').textContent = empty;
    el('count').textContent = rows.length + ' baris';
    for (const student of rows) {
        const row = tbody.insertRow();
        const button = document.createElement('button');
        button.textContent = student.nim;
        row.insertCell().append(button);
        row.insertCell().textContent = student.nama;
        row.insertCell().textContent = student.no_hp;
        row.onclick = () => {
            clearFields();
            row.classList.add('selected');
            for (const id of ['nim', 'nama', 'no_hp']) el(id).value = student[id];
        };
    }
}

async function execute(action) {
    const nim = value('nim');
    const data = { nama: value('nama'), no_hp: value('no_hp') };
    const detail = ['record', 'edit', 'delete'].includes(action);
    if (detail && !/^\d{1,20}$/.test(nim)) throw new Error('Isi NIM dengan angka atau pilih NIM pada tabel.');
    const method = { create: 'POST', edit: 'PUT', delete: 'DELETE' }[action] || 'GET';
    let path = '/mahasiswa';
    if (detail) path += '/' + nim;
    if (action === 'range') path += '/range?' + new URLSearchParams({ start: value('start'), end: value('end') });
    const body = action === 'create' ? { nim, ...data } : action === 'edit' ? data : undefined;
    const result = await api(method, path, body, true);
    if (method === 'GET') return renderTable(detail ? [result] : result);
    const success = el('status').textContent;
    if (action === 'delete') clearFields();
    renderTable(await api('GET', '/mahasiswa'));
    status(success);
}
for (const button of document.querySelectorAll('[data-action]')) {
    button.onclick = () => {
        const action = button.dataset.action;
        if (action === 'delete' && value('nim') && !confirm('Hapus mahasiswa dengan NIM ' + value('nim') + '?')) return;
        run(() => execute(action), message => {
            if (/HTTP (401|403|404)/.test(message)) renderTable([], message);
        });
    };
}

function addMessage(author, text) {
    const log = el('messages');
    const title = document.createElement('b');
    const content = document.createElement('p');
    title.textContent = author;
    content.textContent = text;
    log.append(title, content);
    log.scrollTop = log.scrollHeight;
}
for (const example of el('examples').querySelectorAll('button')) {
    example.onclick = () => { el('message').value = example.textContent; el('ask').requestSubmit(); };
}
el('ask').onsubmit = event => {
    event.preventDefault();
    if (busy) return;
    if (!token || !value('apiKey')) return status('Login dan isi API Key untuk memakai chatbot.', true);
    const message = value('message');
    if (!message) return;
    el('message').value = '';
    addMessage('Kamu', message);
    run(async () => {
        el('send').disabled = true;
        try {
            const data = await api('POST', '/chat', { message });
            addMessage('Chatbot · ' + data.source, data.answer);
        } finally {
            el('send').disabled = false;
        }
    }, error => addMessage('Server', error));
};
