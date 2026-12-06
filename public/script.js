
const API = "/api";

let token = localStorage.getItem("token");
let currentUser = JSON.parse(localStorage.getItem("user") || "null");

const $ = (id) => document.getElementById(id);

const defaultPicture = "https://placehold.co/120x120?text=User";

// HTML safety
function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// Image URL validation
function safeImage(url) {
    try {
        const parsed = new URL(url);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            return escapeHTML(url);
        }
    } catch (error) { }

    return defaultPicture;
}

// API REQUEST
async function apiRequest(endpoint, method = "GET", data = null) {
    const options = {
        method,
        headers: {}
    };

    if (token) {
        options.headers.Authorization = `Bearer ${token}`;
    }

    if (data !== null) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(data);
    }

    const response = await fetch(`${API}${endpoint}`, options);

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(result.message || "Something went wrong");
    }

    return result;
}

// MESSAGE
function showMessage(message) {
    alert(message);
}

// SECTION NAVIGATION
function showSection(sectionId) {
    const sections = [
        "authSection",
        "homeSection",
        "profileSection",
        "searchSection",
        "followersSection",
        "followingSection"
    ];

    sections.forEach(id => {
        const section = $(id);
        if (section) {
            section.classList.add("hidden");
        }
    });

    const selected = $(sectionId);
    if (selected) {
        selected.classList.remove("hidden");
    }

    if (sectionId === "profileSection") {
        loadProfile();
        loadMyPosts();
    }

    if (sectionId === "homeSection") {
        loadPosts();
    }

    if (sectionId === "followersSection") {
        loadFollowers();
    }

    if (sectionId === "followingSection") {
        loadFollowing();
    }
}

// AUTH DISPLAY
function updateAuthUI() {
    const loggedIn = Boolean(token && currentUser);

    $("authSection").classList.toggle("hidden", loggedIn);
    $("mainNav").classList.toggle("hidden", !loggedIn);

    if (loggedIn) {
        showSection("homeSection");
    } else {
        showSection("authSection");
    }
}

// REGISTER
$("registerForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
        const data = {
            name: $("registerName").value.trim(),
            email: $("registerEmail").value.trim(),
            password: $("registerPassword").value
        };

        const result = await apiRequest("/auth/register", "POST", data);

        showMessage(result.message || "Registration successful. Please login.");

        $("registerForm").reset();

    } catch (error) {
        showMessage(error.message);
    }
});

// LOGIN
$("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
        const data = {
            email: $("loginEmail").value.trim(),
            password: $("loginPassword").value
        };

        const result = await apiRequest("/auth/login", "POST", data);

        token = result.token;
        currentUser = result.user;

        localStorage.setItem("token", token);
        localStorage.setItem("user", JSON.stringify(currentUser));

        $("loginForm").reset();

        updateAuthUI();
        await loadProfile();
        await loadPosts();

        showMessage("Login successful!");

    } catch (error) {
        showMessage(error.message);
    }
});

// LOGOUT
$("logoutBtn").addEventListener("click", () => {
    token = null;
    currentUser = null;

    localStorage.removeItem("token");
    localStorage.removeItem("user");

    updateAuthUI();
    showMessage("Logged out successfully");
});

// LOAD PROFILE
async function loadProfile() {
    try {
        const user = await apiRequest("/auth/profile");

        currentUser = {
            id: user._id,
            name: user.name,
            email: user.email,
            bio: user.bio,
            profilePicture: user.profilePicture
        };

        localStorage.setItem("user", JSON.stringify(currentUser));

        $("profileName").textContent = user.name;
        $("profileEmail").textContent = user.email;
        $("profileBio").textContent = user.bio || "No bio added";

        $("profilePicture").src = safeImage(user.profilePicture);

        $("followersCount").textContent = user.followers.length;
        $("followingCount").textContent = user.following.length;

        $("editName").value = user.name;
        $("editBio").value = user.bio || "";
        $("editPicture").value = user.profilePicture || "";

    } catch (error) {
        showMessage(error.message);
    }
}

// EDIT PROFILE OPEN
$("editProfileBtn").addEventListener("click", () => {
    $("editProfileForm").classList.remove("hidden");
});

// CANCEL EDIT
$("cancelEditBtn").addEventListener("click", () => {
    $("editProfileForm").classList.add("hidden");
});

// SAVE PROFILE
$("saveProfileBtn").addEventListener("click", async () => {
    try {
        const name = $("editName").value.trim();
        const bio = $("editBio").value.trim();
        const profilePicture = $("editPicture").value.trim();

        if (!name) {
            return showMessage("Name is required");
        }

        if (profilePicture && !/^https?:\/\//i.test(profilePicture)) {
            return showMessage("Enter a valid image URL");
        }

        await apiRequest("/auth/profile", "PUT", {
            name,
            bio,
            profilePicture
        });

        $("editProfileForm").classList.add("hidden");

        await loadProfile();

        showMessage("Profile updated successfully");

    } catch (error) {
        showMessage(error.message);
    }
});

// CREATE POST
$("postForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
        const content = $("postContent").value.trim();
        const image = $("postImage").value.trim();

        if (!content) {
            return showMessage("Write something before posting");
        }

        if (image && !/^https?:\/\//i.test(image)) {
            return showMessage("Enter a valid image URL");
        }

        await apiRequest("/posts/create", "POST", {
            content,
            image
        });

        $("postForm").reset();

        await loadPosts();

        showMessage("Post published successfully!");

    } catch (error) {
        showMessage(error.message);
    }
});

// FORMAT DATE
function formatDate(date) {
    return new Date(date).toLocaleString();
}

// RENDER SINGLE POST
function createPostHTML(post) {
    const postUser = post.user || {};
    const userId = postUser._id || "";
    const postId = post._id;

    const isOwner = currentUser &&
        userId.toString() === currentUser.id.toString();

    const isLiked = currentUser && post.likes.some(
        id => (id._id || id).toString() === currentUser.id.toString()
    );

    const comments = (post.comments || []).map(comment => {
        const commentUser = comment.user || {};
        const commentOwner = currentUser &&
            commentUser._id?.toString() === currentUser.id.toString();

        return `
            <div class="comment-item">
                <img src="${safeImage(commentUser.profilePicture)}"
                     alt="User">

                <div>
                    <strong>${escapeHTML(commentUser.name || "User")}</strong>
                    <p>${escapeHTML(comment.text)}</p>

                    ${commentOwner ? `
                        <button class="delete-btn"
                            data-action="delete-comment"
                            data-post-id="${postId}"
                            data-comment-id="${comment._id}">
                            Delete
                        </button>
                    ` : ""}
                </div>
            </div>
        `;
    }).join("");

    return `
        <article class="post-card">

            <div class="post-header">
                <img src="${safeImage(postUser.profilePicture)}"
                     alt="Profile">

                <div>
                    <strong>${escapeHTML(postUser.name || "User")}</strong>
                    <p>${formatDate(post.createdAt)}</p>
                </div>
            </div>

            <div class="post-content">
                ${escapeHTML(post.content)}
            </div>

            ${post.image ? `
                <img class="post-image"
                     src="${safeImage(post.image)}"
                     alt="Post image">
            ` : ""}

            <div class="post-actions">

                <button class="like-btn"
                    data-action="like"
                    data-id="${postId}">
                    ${isLiked ? "❤️ Liked" : "🤍 Like"}
                    (${post.likes.length})
                </button>

                ${isOwner ? `
                    <button class="delete-btn"
                        data-action="delete-post"
                        data-id="${postId}">
                        Delete Post
                    </button>
                ` : ""}

            </div>

            <div class="comments-section">

                <h4>Comments (${post.comments.length})</h4>

                ${comments}

                <form class="comment-input"
                    data-post-id="${postId}">

                    <input type="text"
                        name="comment"
                        placeholder="Write a comment..."
                        required>

                    <button type="submit">Comment</button>

                </form>

            </div>

        </article>
    `;
}

// LOAD ALL POSTS
async function loadPosts() {
    try {
        const posts = await apiRequest("/posts/all");

        $("postsContainer").innerHTML = posts.length
            ? posts.map(createPostHTML).join("")
            : "<p>No posts available. Create the first post!</p>";

    } catch (error) {
        showMessage(error.message);
    }
}

// LOAD MY POSTS
async function loadMyPosts() {
    try {
        const posts = await apiRequest("/posts/user/" + currentUser.id);

        $("myPostsContainer").innerHTML = posts.length
            ? posts.map(createPostHTML).join("")
            : "<p>You have not created any posts yet.</p>";

    } catch (error) {
        showMessage(error.message);
    }
}

// POST AND COMMENT BUTTON EVENTS
document.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const action = button.dataset.action;

    try {
        if (action === "like") {
            await apiRequest(
                `/posts/like/${button.dataset.id}`,
                "POST"
            );

            await loadPosts();

            if (!$("profileSection").classList.contains("hidden")) {
                await loadMyPosts();
            }
        }

        if (action === "delete-post") {
            const confirmDelete = confirm(
                "Are you sure you want to delete this post?"
            );

            if (!confirmDelete) return;

            await apiRequest(
                `/posts/${button.dataset.id}`,
                "DELETE"
            );

            await loadPosts();
            await loadMyPosts();

            showMessage("Post deleted successfully");
        }

        if (action === "delete-comment") {
            const confirmDelete = confirm(
                "Delete this comment?"
            );

            if (!confirmDelete) return;

            await apiRequest(
                `/posts/comment/${button.dataset.postId}/${button.dataset.commentId}`,
                "DELETE"
            );

            await loadPosts();
            await loadMyPosts();

            showMessage("Comment deleted successfully");
        }

    } catch (error) {
        showMessage(error.message);
    }
});

// ADD COMMENT
document.addEventListener("submit", async (event) => {
    const form = event.target.closest(".comment-input");

    if (!form) return;

    event.preventDefault();

    try {
        const input = form.querySelector('[name="comment"]');
        const text = input.value.trim();

        if (!text) return;

        await apiRequest(
            `/posts/comment/${form.dataset.postId}`,
            "POST",
            { text }
        );

        await loadPosts();

        if (!$("profileSection").classList.contains("hidden")) {
            await loadMyPosts();
        }

    } catch (error) {
        showMessage(error.message);
    }
});

// SEARCH USERS
$("searchForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
        const query = $("userSearchInput").value.trim();

        if (!query) {
            return showMessage("Enter a user name to search");
        }

        const users = await apiRequest(
            `/auth/search?q=${encodeURIComponent(query)}`
        );

        $("searchResults").innerHTML = users.length
            ? users.map(createUserHTML).join("")
            : "<p>No users found</p>";

    } catch (error) {
        showMessage(error.message);
    }
});

// USER CARD
function createUserHTML(user) {
    const isFollowing = currentUser &&
        user.followers.some(
            id => (id._id || id).toString() === currentUser.id.toString()
        );

    return `
        <div class="user-card">

            <img src="${safeImage(user.profilePicture)}"
                 alt="User">

            <div>
                <strong>${escapeHTML(user.name)}</strong>
                <p>${escapeHTML(user.bio || "No bio available")}</p>
            </div>

            <button class="${isFollowing ? "unfollow-btn" : "follow-btn"}"
                data-action="follow"
                data-id="${user._id}">
                ${isFollowing ? "Unfollow" : "Follow"}
            </button>

        </div>
    `;
}

// FOLLOW / UNFOLLOW
document.addEventListener("click", async (event) => {
    const button = event.target.closest(
        'button[data-action="follow"]'
    );

    if (!button) return;

    try {
        await apiRequest(
            `/auth/follow/${button.dataset.id}`,
            "POST"
        );

        const query = $("userSearchInput").value.trim();

        if (query) {
            const users = await apiRequest(
                `/auth/search?q=${encodeURIComponent(query)}`
            );

            $("searchResults").innerHTML = users.length
                ? users.map(createUserHTML).join("")
                : "<p>No users found</p>";
        }

        await loadProfile();

    } catch (error) {
        showMessage(error.message);
    }
});

// LOAD FOLLOWERS
async function loadFollowers() {
    try {
        const users = await apiRequest("/auth/followers");

        $("followersList").innerHTML = users.length
            ? users.map(user => `
                <div class="user-card">
                    <img src="${safeImage(user.profilePicture)}"
                         alt="User">
                    <div>
                        <strong>${escapeHTML(user.name)}</strong>
                        <p>${escapeHTML(user.bio || "")}</p>
                    </div>
                </div>
            `).join("")
            : "<p>You don't have any followers yet.</p>";

    } catch (error) {
        showMessage(error.message);
    }
}

// LOAD FOLLOWING
async function loadFollowing() {
    try {
        const users = await apiRequest("/auth/following");

        $("followingList").innerHTML = users.length
            ? users.map(user => `
                <div class="user-card">
                    <img src="${safeImage(user.profilePicture)}"
                         alt="User">
                    <div>
                        <strong>${escapeHTML(user.name)}</strong>
                        <p>${escapeHTML(user.bio || "")}</p>
                    </div>
                </div>
            `).join("")
            : "<p>You are not following anyone yet.</p>";

    } catch (error) {
        showMessage(error.message);
    }
}

// APPLICATION START
async function startApplication() {
    if (token && currentUser) {
        try {
            await loadProfile();
            updateAuthUI();
            await loadPosts();
        } catch (error) {
            token = null;
            currentUser = null;

            localStorage.removeItem("token");
            localStorage.removeItem("user");

            updateAuthUI();
        }
    } else {
        updateAuthUI();
    }
}

startApplication();
