
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/user");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// REGISTER
router.post("/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must contain at least 6 characters"
            });
        }

        const existingUser = await User.findOne({
            email: email.toLowerCase()
        });

        if (existingUser) {
            return res.status(400).json({
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name,
            email: email.toLowerCase(),
            password: hashedPassword
        });

        res.status(201).json({
            message: "Registration successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// LOGIN
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({
            email: email?.toLowerCase()
        });

        if (!user) {
            return res.status(400).json({
                message: "Invalid email or password"
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(400).json({
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                bio: user.bio,
                profilePicture: user.profilePicture
            }
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET LOGGED-IN USER PROFILE
router.get("/profile", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id)
            .select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(user);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// EDIT PROFILE
router.put("/profile", authMiddleware, async (req, res) => {
    try {
        const { name, bio, profilePicture } = req.body;

        const user = await User.findByIdAndUpdate(
            req.user.id,
            {
                name,
                bio,
                profilePicture
            },
            { new: true, runValidators: true }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json({
            message: "Profile updated successfully",
            user
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// SEARCH USERS
router.get("/search", authMiddleware, async (req, res) => {
    try {
        const query = req.query.q || "";

        const users = await User.find({
            _id: { $ne: req.user.id },
            name: { $regex: query, $options: "i" }
        }).select("-password");

        res.json(users);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET USER BY ID
router.get("/user/:id", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.params.id)
            .select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(user);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// FOLLOW / UNFOLLOW USER
router.post("/follow/:id", authMiddleware, async (req, res) => {
    try {
        const currentUserId = req.user.id;
        const targetUserId = req.params.id;

        if (currentUserId === targetUserId) {
            return res.status(400).json({
                message: "You cannot follow yourself"
            });
        }

        const currentUser = await User.findById(currentUserId);
        const targetUser = await User.findById(targetUserId);

        if (!currentUser || !targetUser) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const alreadyFollowing = currentUser.following.some(
            id => id.toString() === targetUserId
        );

        if (alreadyFollowing) {
            currentUser.following.pull(targetUserId);
            targetUser.followers.pull(currentUserId);
        } else {
            currentUser.following.addToSet(targetUserId);
            targetUser.followers.addToSet(currentUserId);
        }

        await currentUser.save();
        await targetUser.save();

        res.json({
            message: alreadyFollowing
                ? "Unfollowed successfully"
                : "Followed successfully",
            following: !alreadyFollowing
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET FOLLOWERS
router.get("/followers", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id)
            .populate("followers", "name email profilePicture bio")
            .select("followers");

        res.json(user.followers);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET FOLLOWING
router.get("/following", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id)
            .populate("following", "name email profilePicture bio")
            .select("following");

        res.json(user.following);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
