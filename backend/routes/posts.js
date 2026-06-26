const express = require('express');
const router = express.Router();
const {
    upload, getAllPosts, getPostById, createPost,
    updatePost, deletePost, togglePostLike, getMyPosts
} = require('../controllers/postController');
const authMiddleware = require('../middleware/authMiddleware');

// Optional auth middleware - attaches user if token present, but doesn't block
const optionalAuth = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const jwt = require('jsonwebtoken');
        try {
            req.user = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
        } catch (_) { /* invalid token - just treat as logged-out */ }
    }
    next();
};

// GET /api/posts          - public feed (with liked_by_me if logged in)
router.get('/', optionalAuth, getAllPosts);

// GET /api/posts/mine     - my posts (protected)
router.get('/mine', authMiddleware, getMyPosts);

// GET /api/posts/:id      - single post
router.get('/:id', optionalAuth, getPostById);

// POST /api/posts         - create post (protected, with optional file upload)
router.post('/', authMiddleware, upload.single('cover_image'), createPost);

// PUT /api/posts/:id      - update post (protected)
router.put('/:id', authMiddleware, upload.single('cover_image'), updatePost);

// DELETE /api/posts/:id   - delete post (protected)
router.delete('/:id', authMiddleware, deletePost);

// POST /api/posts/:id/like - toggle like (protected)
router.post('/:id/like', authMiddleware, togglePostLike);

module.exports = router;