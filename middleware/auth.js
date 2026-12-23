const jwt = require('jsonwebtoken');

const jwtOptions = { issuer: 'pt14', audience: 'mahasiswa' };

function issueToken(account) {
    return jwt.sign({ username: account.username }, process.env.JWT_SECRET, {
        ...jwtOptions, algorithm: 'HS256', subject: String(account.id), expiresIn: '1h'
    });
}

function requireLogin(req, res, next) {
    const token = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '')?.[1];
    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET, {
            ...jwtOptions, algorithms: ['HS256']
        });
        req.account = { id: Number(payload.sub), username: payload.username };
        next();
    } catch {
        res.status(401).json({ message: 'Silakan login lagi. JWT tidak ada, salah, atau kedaluwarsa.' });
    }
}

module.exports = { issueToken, requireLogin };
