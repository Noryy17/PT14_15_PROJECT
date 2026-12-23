require("dotenv").config();

const express = require("express");
const pool = require("./config/db");
const apiKeyMiddleware = require("./middleware/apiKey");
const mahasiswaRoutes = require("./routes/mahasiswa");

const app = express();

app.use(express.json());

app.use(
    "/ui",
    express.static(require("path").join(__dirname, "public"))
);

app.get("/", (req, res) => {
    res.json({
        message: "REST API Mahasiswa aktif"
    });
});

app.use(
    "/mahasiswa",
    apiKeyMiddleware,
    mahasiswaRoutes
);

app.use((err, req, res, next) => {
    console.error(err.message);

    if (err.code === "23505") {
        return res.status(409).json({
            message: "NIM sudah terdaftar"
        });
    }

    res.status(500).json({
        message: "Terjadi kesalahan server"
    });
});

const PORT = process.env.PORT || 3000;

pool.query("SELECT 1")
    .then(() => {
        console.log("Database berhasil terhubung");

        app.listen(PORT, () => {
            console.log(`Server berjalan di port ${PORT}`);
        });
    })
    .catch((error) => {
        console.error("Koneksi gagal:", error.message);
    });