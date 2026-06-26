const db = require('../config/db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ─── MULTER SETUP (cover image uploads) ─────────────────────────────────────
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads/covers'));
    },
    filename: (req, file, cb) => {
        // e.g. cover-1720000000000-abc123.jpg
        const uniqueName = `cover-${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) cb(null, true);
    else cb(new Error('Only JPEG, PNG, or WebP images are allowed.'));
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } }); // 5MB

// ─── GET ALL POSTS (feed) ────────────────────────────────────────────────────
const getAllPosts = async (req, res) => {
    try {
        const userId = req.user ? req.user.id : null;

        const [posts] = await db.query(`
            SELECT
                p.id, p.title, p.excerpt, p.cover_image, p.created_at, p.updated_at,
                u.id AS author_id, u.name AS author_name, u.avatar_color,
                COUNT(DISTINCT pl.id) AS like_count,
                COUNT(DISTINCT c.id) AS comment_count,
                ${userId ? 'MAX(CASE WHEN pl2.user_id = ? THEN 1 ELSE 0 END)' : '0'} AS liked_by_me
            FROM posts p
            JOIN users u ON p.user_id = u.id
            LEFT JOIN post_likes pl ON pl.post_id = p.id
            LEFT JOIN comments c ON c.post_id = p.id
            ${userId ? 'LEFT JOIN post_likes pl2 ON pl2.post_id = p.id AND pl2.user_id = ?' : ''}
            GROUP BY p.id, u.id
            ORDER BY p.created_at DESC
        `, userId ? [userId, userId] : []);

        return res.json({ posts });
    } catch (err) {
        console.error('getAllPosts error:', err);
        return res.status(500).json({ error: 'Failed to fetch posts.' });
    }
};

// ─── GET SINGLE POST ─────────────────────────────────────────────────────────
const getPostById = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user ? req.user.id : null;

        const [posts] = await db.query(`
            SELECT
                p.id, p.title, p.content, p.excerpt, p.cover_image, p.created_at, p.updated_at,
                u.id AS author_id, u.name AS author_name, u.bio AS author_bio, u.avatar_color,
                COUNT(DISTINCT pl.id) AS like_count,
                ${userId ? 'MAX(CASE WHEN pl2.user_id = ? THEN 1 ELSE 0 END)' : '0'} AS liked_by_me
            FROM posts p
            JOIN users u ON p.user_id = u.id
            LEFT JOIN post_likes pl ON pl.post_id = p.id
            ${userId ? 'LEFT JOIN post_likes pl2 ON pl2.post_id = p.id AND pl2.user_id = ?' : ''}
            WHERE p.id = ?
            GROUP BY p.id, u.id
        `, userId ? [userId, userId, id] : [id]);

        if (posts.length === 0) return res.status(404).json({ error: 'Post not found.' });

        return res.json({ post: posts[0] });
    } catch (err) {
        console.error('getPostById error:', err);
        return res.status(500).json({ error: 'Failed to fetch post.' });
    }
};

// ─── CREATE POST ─────────────────────────────────────────────────────────────
const createPost = async (req, res) => {
    try {
        const { title, content, excerpt } = req.body;
        const userId = req.user.id;

        if (!title || !content) {
            return res.status(400).json({ error: 'Title and content are required.' });
        }

        const cover_image = req.file ? `/uploads/covers/${req.file.filename}` : null;

        // Auto-generate excerpt from content if not provided
        const finalExcerpt = excerpt
            ? excerpt.trim()
            : content.replace(/(<([^>]+)>)/gi, '').substring(0, 250).trim();

        const [result] = await db.query(
            'INSERT INTO posts (user_id, title, content, excerpt, cover_image) VALUES (?, ?, ?, ?, ?)',
            [userId, title.trim(), content, finalExcerpt, cover_image]
        );

        const [newPost] = await db.query(
            'SELECT p.*, u.name AS author_name, u.avatar_color FROM posts p JOIN users u ON p.user_id = u.id WHERE p.id = ?',
            [result.insertId]
        );

        return res.status(201).json({ message: 'Post created!', post: newPost[0] });
    } catch (err) {
        console.error('createPost error:', err);
        return res.status(500).json({ error: 'Failed to create post.' });
    }
};

// ─── UPDATE POST ─────────────────────────────────────────────────────────────
const updatePost = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        const { title, content, excerpt } = req.body;

        // Ownership check
        const [existing] = await db.query('SELECT user_id, cover_image FROM posts WHERE id = ?', [id]);
        if (existing.length === 0) return res.status(404).json({ error: 'Post not found.' });
        if (existing[0].user_id !== userId) return res.status(403).json({ error: 'You can only edit your own posts.' });

        let cover_image = existing[0].cover_image;
        if (req.file) {
            // Delete old image if there was one
            if (cover_image) {
                const oldPath = path.join(__dirname, '..', cover_image);
                if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
            }
            cover_image = `/uploads/covers/${req.file.filename}`;
        }

        const finalExcerpt = excerpt
            ? excerpt.trim()
            : content.replace(/(<([^>]+)>)/gi, '').substring(0, 250).trim();

        await db.query(
            'UPDATE posts SET title = ?, content = ?, excerpt = ?, cover_image = ? WHERE id = ?',
            [title.trim(), content, finalExcerpt, cover_image, id]
        );

        return res.json({ message: 'Post updated successfully.' });
    } catch (err) {
        console.error('updatePost error:', err);
        return res.status(500).json({ error: 'Failed to update post.' });
    }
};

// ─── DELETE POST ─────────────────────────────────────────────────────────────
const deletePost = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const [existing] = await db.query('SELECT user_id, cover_image FROM posts WHERE id = ?', [id]);
        if (existing.length === 0) return res.status(404).json({ error: 'Post not found.' });
        if (existing[0].user_id !== userId) return res.status(403).json({ error: 'You can only delete your own posts.' });

        // Remove cover image file from disk
        if (existing[0].cover_image) {
            const imgPath = path.join(__dirname, '..', existing[0].cover_image);
            if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
        }

        await db.query('DELETE FROM posts WHERE id = ?', [id]);
        return res.json({ message: 'Post deleted.' });
    } catch (err) {
        console.error('deletePost error:', err);
        return res.status(500).json({ error: 'Failed to delete post.' });
    }
};

// ─── TOGGLE POST LIKE ────────────────────────────────────────────────────────
const togglePostLike = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const [existing] = await db.query(
            'SELECT id FROM post_likes WHERE post_id = ? AND user_id = ?', [id, userId]
        );

        if (existing.length > 0) {
            await db.query('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?', [id, userId]);
            const [[{ count }]] = await db.query('SELECT COUNT(*) AS count FROM post_likes WHERE post_id = ?', [id]);
            return res.json({ liked: false, like_count: count });
        } else {
            await db.query('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)', [id, userId]);
            const [[{ count }]] = await db.query('SELECT COUNT(*) AS count FROM post_likes WHERE post_id = ?', [id]);
            return res.json({ liked: true, like_count: count });
        }
    } catch (err) {
        console.error('togglePostLike error:', err);
        return res.status(500).json({ error: 'Failed to toggle like.' });
    }
};

// ─── GET USER'S OWN POSTS (profile page) ─────────────────────────────────────
const getMyPosts = async (req, res) => {
    try {
        const userId = req.user.id;
        const [posts] = await db.query(`
            SELECT p.id, p.title, p.excerpt, p.cover_image, p.created_at,
                   COUNT(DISTINCT pl.id) AS like_count,
                   COUNT(DISTINCT c.id) AS comment_count
            FROM posts p
            LEFT JOIN post_likes pl ON pl.post_id = p.id
            LEFT JOIN comments c ON c.post_id = p.id
            WHERE p.user_id = ?
            GROUP BY p.id
            ORDER BY p.created_at DESC
        `, [userId]);
        return res.json({ posts });
    } catch (err) {
        console.error('getMyPosts error:', err);
        return res.status(500).json({ error: 'Failed to fetch your posts.' });
    }
};

module.exports = { upload, getAllPosts, getPostById, createPost, updatePost, deletePost, togglePostLike, getMyPosts };