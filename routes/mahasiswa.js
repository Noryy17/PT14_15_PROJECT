const express = require("express");
const pool = require("../config/db");

const router = express.Router();

// READ ALL
router.get("/", async (req, res) => {
    const result = await pool.query(
        "SELECT * FROM mahasiswa ORDER BY nim"
    );

    res.json(result.rows);
});

// RANGE
router.get("/range", async (req, res) => {
    const start = Number(req.query.start);
    const end = Number(req.query.end);

    if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 1 ||
        end < start
    ) {
        return res.status(400).json({
            message: "Range tidak valid"
        });
    }

    const limit = end - start + 1;
    const offset = start - 1;

    const result = await pool.query(
        `SELECT * FROM mahasiswa
         ORDER BY nim
         LIMIT $1 OFFSET $2`,
        [limit, offset]
    );

    res.json(result.rows);
});

// RECORD
router.get("/:nim", async (req, res) => {
    const result = await pool.query(
        "SELECT * FROM mahasiswa WHERE nim = $1",
        [req.params.nim]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            message: "Mahasiswa tidak ditemukan"
        });
    }

    res.json(result.rows[0]);
});

// CREATE
router.post("/", async (req, res) => {
    const { nim, nama, no_hp } = req.body || {};

    if (!nim || !nama || !no_hp) {
        return res.status(400).json({
            message: "Semua data wajib diisi"
        });
    }

    const result = await pool.query(
        `INSERT INTO mahasiswa (nim, nama, no_hp)
         VALUES ($1, $2, $3) RETURNING *`,
        [nim, nama, no_hp]
    );

    res.status(201).json({
        message: "Mahasiswa berhasil ditambahkan",
        data: result.rows[0]
    });
});

// EDIT
router.put("/:nim", async (req, res) => {
    const { nama, no_hp } = req.body || {};

    if (!nama || !no_hp) {
        return res.status(400).json({
            message: "Nama dan no HP wajib diisi"
        });
    }

    const result = await pool.query(
        `UPDATE mahasiswa
         SET nama = $1, no_hp = $2
         WHERE nim = $3 RETURNING *`,
        [nama, no_hp, req.params.nim]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            message: "Mahasiswa tidak ditemukan"
        });
    }

    res.json({
        message: "Mahasiswa berhasil diedit",
        data: result.rows[0]
    });
});

// DELETE
router.delete("/:nim", async (req, res) => {
    const result = await pool.query(
        "DELETE FROM mahasiswa WHERE nim = $1",
        [req.params.nim]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            message: "Mahasiswa tidak ditemukan"
        });
    }

    res.json({
        message: "Mahasiswa berhasil dihapus"
    });
});

module.exports = router;