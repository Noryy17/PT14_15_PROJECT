# Sistem Informasi Mahasiswa · PT14–15

Aplikasi praktikum Pengembangan Web Service dengan Node.js, Express dan PostgreSQL. Data mahasiswa bisa dikelola dari browser atau Postman. Chatbot menjawab pertanyaan menggunakan data yang sama.

![Tampilan data mahasiswa dengan data fiktif](docs/main.png)

## Menjalankan di Windows

Gunakan Node.js 22 atau lebih baru dan PostgreSQL. Pastikan database `mahasiswa` sudah ada di pgAdmin. Untuk instalasi baru, buat database kosong bernama `mahasiswa` terlebih dahulu.

1. Buka terminal CMD dari folder yang berisi `package.json` dan jalankan `npm ci`.
2. Jika sudah memakai PT14, pertahankan file `.env`. Jika belum ada, jalankan `copy .env.example .env`. Sesuaikan DB_HOST, DB_PORT, DB_NAME, DB_USER dan DB_PASSWORD dengan pgAdmin.
3. Jalankan `npm run setup`. Catat kode registrasi yang muncul di terminal. Perintah ini membuat tabel jika belum ada, menambahkan akun_id pada api_key, serta mengisi JWT_SECRET dan REGISTRATION_CODE yang kosong. Data PT14 dan key manual tetap ada.
4. Jalankan `npm run dev` dan buka [http://localhost:3000/ui/](http://localhost:3000/ui/). Sesuaikan port bila PORT diubah. Server hanya mendengarkan koneksi lokal.

## Demo bertahap

| Tahap | Langkah | Hasil yang diperiksa |
|---|---|---|
| 1. Autentikasi | Klik **Daftar akun**, isi username, password minimal 8 karakter dan kode registrasi. Klik **Daftar** lalu **Login**. | Nama akun tampil. JWT aktif 1 jam. |
| 2. API key | Klik **Generate**, konfirmasi, lalu **Salin**. | Key 8 karakter sudah masuk ke kolom. Key hasil generate sebelumnya milik akun ini berhenti berlaku. |
| 3. Mahasiswa | Klik **Read All**. Tambahkan data contoh dengan NIM yang belum dipakai. | **Create** menghasilkan 201. NIM duplikat menghasilkan 409. |
| 4. Record dan range | Pilih NIM pada tabel, klik **Record**, ubah nama lalu **Edit**. Isi 1 sampai 3 dan klik **Range**. | Record menampilkan satu orang. Range memakai nomor urut mulai dari 1 setelah pengurutan NIM, maksimal 100 baris. |
| 5. Chatbot | Buka **Chatbot** dan tanyakan jumlah mahasiswa. Cari nama yang baru diedit. Hapus data contoh dari tab Mahasiswa dan ulangi pertanyaan. | Jumlah berkurang satu. Nama yang dihapus tidak muncul lagi jika tidak ada nama sama. |
| 6. Uji akses | Kosongkan key dan klik **Read All**. Coba key salah, lalu key valid. | Urutan respons 401, 403, 200. **Cabut** menonaktifkan key hasil Generate akun aktif. |

JWT dan API key yang diisi di UI hanya berada di memori halaman. Setelah refresh, login lagi dan tempel kembali key yang sudah disalin atau buat yang baru. Keluar membersihkan sesi browser. Token yang disalin tetap berlaku sampai kedaluwarsa. Jangan membagikan kode registrasi, token, key, atau file .env.

## Chatbot dan OpenRouter

![Percakapan dengan data uji di PostgreSQL](docs/chat.png)

Contoh pertanyaan yang bisa diuji secara lokal

- Berapa jumlah mahasiswa?
- Siapa saja yang terdaftar?
- Cari NIM 20240141002
- Cari nama Sinta
- Tampilkan urutan 1 sampai 3

Setiap pertanyaan berdiri sendiri. Hasil daftar dan pencarian nama dibatasi 20 mahasiswa. Chatbot hanya mengembalikan nama, NIM atau jumlah. Nomor HP dapat dilihat melalui endpoint mahasiswa dengan API key.

Untuk mengaktifkan OpenRouter, buat key di [halaman API Keys](https://openrouter.ai/keys), tambahkan dua baris berikut ke .env lokal, isi nilai key, kemudian hentikan server dengan Ctrl+C dan jalankan lagi `npm run dev`.

```env
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openrouter/free
```

Server mengirim teks pertanyaan ke [OpenRouter Chat Completions](https://openrouter.ai/docs/api/reference/overview). Angka beruntun minimal lima digit disamarkan. Nama yang diketik dalam pertanyaan bisa ikut terkirim. Gunakan data fiktif saat demo. Baris dari database tidak dikirim ke model. Model memilih jenis pertanyaan, lalu server menjalankan kueri baca yang sudah ditentukan di kode dan menyusun jawaban.

Periksa label di atas jawaban. **OpenRouter** menandai klasifikasi dari model. **Lokal** menandai penggunaan aturan di server, termasuk saat key layanan belum diisi, jawaban model tidak dikenali, atau layanan tidak tersedia. Mode lokal tidak membuktikan integrasi langsung. Untuk memeriksanya, kirim pertanyaan jumlah mahasiswa dan cek bahwa `source` bernilai `OpenRouter`.

## Endpoint

Alamat awal menggunakan `http://localhost:3000`. Kirim body sebagai JSON. JWT memakai header `Authorization: Bearer <token>`. API key mahasiswa memakai `x-api-key`.

| Method | Path | Akses | Body / fungsi |
|---|---|---|---|
| POST | /auth/register | Kode registrasi | username, password, code |
| POST | /auth/login | Akun terdaftar | username, password |
| POST | /api-key/generate | JWT | Terbitkan atau ganti key akun |
| DELETE | /api-key/me | JWT | Cabut key akun |
| GET | /mahasiswa | API key | Semua mahasiswa |
| POST | /mahasiswa | API key | nim, nama, no_hp |
| GET | /mahasiswa/:nim | API key | Satu record |
| PUT | /mahasiswa/:nim | API key | nama, no_hp |
| DELETE | /mahasiswa/:nim | API key | Hapus record |
| GET | /mahasiswa/range?start=1&end=3 | API key | Baris 1 hingga 3 |
| POST | /chat | JWT dan API key | {"message":"Berapa jumlah mahasiswa?"} |

Semua pemegang API key aktif memiliki akses CRUD yang sama. Chat menerima key hasil Generate milik akun yang sedang login atau key manual lama dari PT14. Key baru disimpan sebagai hash. Key manual tetap mengikuti format lama dan dikelola di pgAdmin. Semua nilai data mahasiswa dikirim sebagai string untuk mempertahankan angka nol di awal.

## Pengujian

- Jalankan `npm test` setelah setup. Pengujian membuat dan menghapus skema PostgreSQL khusus tes. Akun PostgreSQL perlu izin membuat skema. OpenRouter disimulasikan agar pengujian tidak memakai kuota.
- Di Postman klik **Import** dan pilih [PT14-15.postman_collection.json](docs/PT14-15.postman_collection.json). Buka **Variables**, isi nilai lokal `registrationCode` dari terminal, lalu jalankan seluruh koleksi berurutan dengan **Run**. Pastikan server aktif. Collection memakai akun demo baru setiap kali dijalankan, menyimpan JWT dan key selama pengujian, lalu menghapus mahasiswa contoh dan mencabut key. Akun demo tetap tersimpan. Jangan bagikan nilai variabel lokal.

## Struktur kode

- `index.js` memeriksa konfigurasi dan menjalankan server. `app.js` memasang routing serta penanganan error.
- `database/schema.sql` dan `scripts/setup.js` menyiapkan database dan konfigurasi.
- `middleware/` memeriksa JWT dan API key. `routes/` menerima request.
- `services/mahasiswa.js` menyediakan kueri untuk REST API dan chatbot. `services/chat.js` menangani klasifikasi serta jawaban.
- `public/` berisi tampilan, CSS dan JavaScript. `tests/` berisi tes integrasi.

Jika demo mengalami 403, pastikan API key yang dipakai berasal dari database yang dituju DB_NAME. Kode registrasi, JWT, API key mahasiswa dan key OpenRouter memiliki fungsi berbeda.
