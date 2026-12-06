
const express = require("express");
const Post = require("../models/post");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// CREATE POST
router.post("/create", authMiddleware, async (req, res) => {
    try {
        const { content, image } = req.body;

        if (!content || !content.trim()) {
            return res.status(400).json({
                message: "Post content is required"
            });
        }

        const post = await Post.create({
            user: req.user.id,
            content: content.trim(),
            image: image || ""
        });

        const populatedPost = await Post.findById(post._id)
            .populate("user", "name email profilePicture")
            .populate("comments.user", "name profilePicture");

        res.status(201).json({
            message: "Post created successfully",
            post: populatedPost
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET ALL POSTS
router.get("/all", authMiddleware, async (req, res) => {
    try {
        const posts = await Post.find()
            .populate("user", "name email profilePicture")
            .populate("comments.user", "name profilePicture")
            .sort({ createdAt: -1 });

        res.json(posts);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET POSTS OF A PARTICULAR USER
router.get("/user/:id", authMiddleware, async (req, res) => {
    try {
        const posts = await Post.find({
            user: req.params.id
        })
            .populate("user", "name email profilePicture")
            .populate("comments.user", "name profilePicture")
            .sort({ createdAt: -1 });

        res.json(posts);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// LIKE / UNLIKE POST
router.post("/like/:id", authMiddleware, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        const alreadyLiked = post.likes.some(
            id => id.toString() === req.user.id
        );

        if (alreadyLiked) {
            post.likes.pull(req.user.id);
        } else {
            post.likes.addToSet(req.user.id);
        }

        await post.save();

        res.json({
            message: alreadyLiked ? "Post unliked" : "Post liked",
            likesCount: post.likes.length,
            liked: !alreadyLiked
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// ADD COMMENT
router.post("/comment/:id", authMiddleware, async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({
                message: "Comment cannot be empty"
            });
        }

        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        post.comments.push({
            user: req.user.id,
            text: text.trim()
        });

        await post.save();

        const updatedPost = await Post.findById(post._id)
            .populate("user", "name profilePicture")
            .populate("comments.user", "name profilePicture");

        res.json({
            message: "Comment added successfully",
            post: updatedPost
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// DELETE COMMENT
router.delete("/comment/:postId/:commentId", authMiddleware, async (req, res) => {
    try {
        const post = await Post.findById(req.params.postId);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        const comment = post.comments.id(req.params.commentId);

        if (!comment) {
            return res.status(404).json({
                message: "Comment not found"
            });
        }

        if (comment.user.toString() !== req.user.id) {
            return res.status(403).json({
                message: "You can delete only your own comment"
            });
        }

        comment.deleteOne();
        await post.save();

        res.json({
            message: "Comment deleted successfully"
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// DELETE POST
router.delete("/:id", authMiddleware, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        if (post.user.toString() !== req.user.id) {
            return res.status(403).json({
                message: "You can delete only your own posts"
            });
        }

        await post.deleteOne();

        res.json({
            message: "Post deleted successfully"
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
