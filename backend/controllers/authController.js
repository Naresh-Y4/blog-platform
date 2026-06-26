const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
require('dotenv').config();

// Helper to generate a random avatar color (used for the letter-avatar circles like Threads)
const AVATAR_COLORS = [
    '#6C63FF', '#FF6584', '#43AA8B', '#F4A261',
    '#264653', '#E76F51', '#2A9D8F', '#E9C46A'
];
const randomColor = () => AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

// ─── REGISTER ───────────────────────────────────────────────────────────────
const register = async (req, res) => {
    try {
        const { name, email, password, bio } = req.body;

        // Basic validation
        if (!name || !email || !password) {
            return res.status(400).json({ error: 'Name, email, and password are required.' });
        }
        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters.' });
        }

        // Check if email already exists
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(409).json({ error: 'An account with this email already exists.' });
        }

        // Hash the password before storing (never store plain-text passwords)
        const salt = await bcrypt.genSalt(10);
        const password_hash = await bcrypt.hash(password, salt);

        // Insert user
        const [result] = await db.query(
            'INSERT INTO users (name, email, password_hash, bio, avatar_color) VALUES (?, ?, ?, ?, ?)',
            [name.trim(), email.toLowerCase().trim(), password_hash, bio || null, randomColor()]
        );

        // Issue JWT right away so user is logged in immediately after registering
        const token = jwt.sign(
            { id: result.insertId, name: name.trim(), email: email.toLowerCase().trim() },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        return res.status(201).json({
            message: 'Account created successfully!',
            token,
            user: {
                id: result.insertId,
                name: name.trim(),
                email: email.toLowerCase().trim(),
                bio: bio || null
            }
        });

    } catch (err) {
        console.error('Register error:', err);
        return res.status(500).json({ error: 'Server error during registration.' });
    }
};

// ─── LOGIN ───────────────────────────────────────────────────────────────────
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        // Fetch user by email
        const [rows] = await db.query(
            'SELECT id, name, email, password_hash, bio, avatar_color FROM users WHERE email = ?',
            [email.toLowerCase().trim()]
        );

        if (rows.length === 0) {
            // Use a generic message so we don't leak whether the email exists
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const user = rows[0];

        // Compare submitted password against stored hash
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const token = jwt.sign(
            { id: user.id, name: user.name, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        return res.json({
            message: 'Logged in successfully!',
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                bio: user.bio,
                avatar_color: user.avatar_color
            }
        });

    } catch (err) {
        console.error('Login error:', err);
        return res.status(500).json({ error: 'Server error during login.' });
    }
};

// ─── GET CURRENT USER (for re-hydrating session on page load) ────────────────
const getMe = async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT id, name, email, bio, avatar_color, created_at FROM users WHERE id = ?',
            [req.user.id]
        );
        if (rows.length === 0) return res.status(404).json({ error: 'User not found.' });
        return res.json({ user: rows[0] });
    } catch (err) {
        console.error('GetMe error:', err);
        return res.status(500).json({ error: 'Server error.' });
    }
};

module.exports = { register, login, getMe };