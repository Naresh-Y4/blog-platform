const jwt = require('jsonwebtoken');
require('dotenv').config();

// This middleware runs before any protected route handler.
// It reads the Authorization header, verifies the JWT, and
// attaches the decoded user info to req.user so route handlers
// know who is making the request.

const authMiddleware = (req, res, next) => {
    // Expected header format: "Authorization: Bearer <token>"
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded; // { id, name, email }
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token. Please log in again.' });
    }
};

module.exports = authMiddleware;