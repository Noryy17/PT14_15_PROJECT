const pool = require("../config/db");

const apiKeyMiddleware = async (req, res, next) => {
    try {
        const apiKey = req.headers["x-api-key"];

        if (!apiKey) {
            return res.status(401).json({
                message: "API Key wajib diisi"
            });
        }

        const result = await pool.query(
            "SELECT * FROM api_key WHERE api_key = $1",
            [apiKey]
        );

        if (result.rows.length === 0) {
            return res.status(403).json({
                message: "API Key tidak valid"
            });
        }

        req.apiKey = {
            no: result.rows[0].no
        };

        next();

    } catch (error) {
        next(error);
    }
};

module.exports = apiKeyMiddleware;