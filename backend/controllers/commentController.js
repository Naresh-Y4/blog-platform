const db = require('../config/db');

// ─── GET COMMENTS FOR A POST ─────────────────────────────────────────────────
const getComments = async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user ? req.user.id : null;

        const [comments] = await db.query(`
            SELECT
                c.id, c.content, c.created_at,
                u.id AS author_id, u.name AS author_name, u.avatar_color,
                COUNT(DISTINCT cl.id) AS like_count,
                ${userId ? 'MAX(CASE WHEN cl2.user_id = ? THEN 1 ELSE 0 END)' : '0'} AS liked_by_me
            FROM comments c
            JOIN users u ON c.user_id = u.id
            LEFT JOIN comment_likes cl ON cl.comment_id = c.id
            ${userId ? 'LEFT JOIN comment_likes cl2 ON cl2.comment_id = c.id AND cl2.user_id = ?' : ''}
            WHERE c.post_id = ?
            GROUP BY c.id, u.id
            ORDER BY c.created_at ASC
        `, userId ? [userId, userId, postId] : [postId]);

        return res.json({ comments });
    } catch (err) {
        console.error('getComments error:', err);
        return res.status(500).json({ error: 'Failed to fetch comments.' });
    }
};

// ─── ADD COMMENT ─────────────────────────────────────────────────────────────
const addComment = async (req, res) => {
    try {
        const { postId } = req.params;
        const { content } = req.body;
        const userId = req.user.id;

        if (!content || content.trim().length === 0) {
            return res.status(400).json({ error: 'Comment cannot be empty.' });
        }
        if (content.length > 1000) {
            return res.status(400).json({ error: 'Comment must be under 1000 characters.' });
        }

        // Ensure the post actually exists
        const [post] = await db.query('SELECT id FROM posts WHERE id = ?', [postId]);
        if (post.length === 0) return res.status(404).json({ error: 'Post not found.' });

        const [result] = await db.query(
            'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
            [postId, userId, content.trim()]
        );

        // Return the full comment with author info so the frontend can render it immediately
        const [newComment] = await db.query(`
            SELECT c.id, c.content, c.created_at,
                   u.id AS author_id, u.name AS author_name, u.avatar_color,
                   0 AS like_count, 0 AS liked_by_me
            FROM comments c
            JOIN users u ON c.user_id = u.id
            WHERE c.id = ?
        `, [result.insertId]);

        return res.status(201).json({ message: 'Comment added!', comment: newComment[0] });
    } catch (err) {
        console.error('addComment error:', err);
        return res.status(500).json({ error: 'Failed to add comment.' });
    }
};

// ─── DELETE COMMENT ───────────────────────────────────────────────────────────
const deleteComment = async (req, res) => {
    try {
        const { commentId } = req.params;
        const userId = req.user.id;

        const [existing] = await db.query('SELECT user_id FROM comments WHERE id = ?', [commentId]);
        if (existing.length === 0) return res.status(404).json({ error: 'Comment not found.' });
        if (existing[0].user_id !== userId) return res.status(403).json({ error: 'You can only delete your own comments.' });

        await db.query('DELETE FROM comments WHERE id = ?', [commentId]);
        return res.json({ message: 'Comment deleted.' });
    } catch (err) {
        console.error('deleteComment error:', err);
        return res.status(500).json({ error: 'Failed to delete comment.' });
    }
};

// ─── TOGGLE COMMENT LIKE ─────────────────────────────────────────────────────
const toggleCommentLike = async (req, res) => {
    try {
        const { commentId } = req.params;
        const userId = req.user.id;

        const [existing] = await db.query(
            'SELECT id FROM comment_likes WHERE comment_id = ? AND user_id = ?', [commentId, userId]
        );

        if (existing.length > 0) {
            await db.query('DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?', [commentId, userId]);
            const [[{ count }]] = await db.query('SELECT COUNT(*) AS count FROM comment_likes WHERE comment_id = ?', [commentId]);
            return res.json({ liked: false, like_count: count });
        } else {
            await db.query('INSERT INTO comment_likes (comment_id, user_id) VALUES (?, ?)', [commentId, userId]);
            const [[{ count }]] = await db.query('SELECT COUNT(*) AS count FROM comment_likes WHERE comment_id = ?', [commentId]);
            return res.json({ liked: true, like_count: count });
        }
    } catch (err) {
        console.error('toggleCommentLike error:', err);
        return res.status(500).json({ error: 'Failed to toggle like.' });
    }
};

module.exports = { getComments, addComment, deleteComment, toggleCommentLike };