const express = require('express');
const router = express.Router();
const { getComments, addComment, deleteComment, toggleCommentLike } = require('../controllers/commentController');
const authMiddleware = require('../middleware/authMiddleware');

const optionalAuth = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const jwt = require('jsonwebtoken');
        try {
            req.user = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
        } catch (_) {}
    }
    next();
};

// GET  /api/comments/:postId          - get all comments for a post
router.get('/:postId', optionalAuth, getComments);

// POST /api/comments/:postId          - add a comment (protected)
router.post('/:postId', authMiddleware, addComment);

// DELETE /api/comments/:commentId     - delete a comment (protected)
router.delete('/:commentId', authMiddleware, deleteComment);

// POST /api/comments/:commentId/like  - toggle comment like (protected)
router.post('/:commentId/like', authMiddleware, toggleCommentLike);

module.exports = router;