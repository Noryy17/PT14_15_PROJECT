const router = require('express').Router();
const { chat } = require('../services/chat');

router.post('/', async (req, res) => {
    const message = req.body?.message;
    if (typeof message !== 'string' || !message.trim() || message.length > 500) {
        return res.status(400).json({ message: 'Tulis pertanyaan sepanjang 1–500 karakter.' });
    }
    res.json(await chat(message.trim()));
});

module.exports = router;
