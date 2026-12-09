import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/useAuth";
import { formatDate, getInitials } from "../utils/formatters";

const AVATAR_COLORS = [
    "#2563eb",
    "#7c3aed",
    "#059669",
    "#db2777",
    "#d97706",
    "#0891b2",
    "#4f46e5",
    "#e11d48",
];

function Dashboard() {
    const { updateUser } = useAuth();
    const [profile, setProfile] = useState(null);
    const [myPosts, setMyPosts] = useState([]);
    const [tab, setTab] = useState("all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [profileForm, setProfileForm] = useState({
        name: "",
        bio: "",
        avatar_color: "#2563eb",
    });
    const [profileMsg, setProfileMsg] = useState("");
    const [profileErr, setProfileErr] = useState("");

    const refreshDashboard = useCallback(async () => {
        try {
            const [profileRes, postsRes] = await Promise.all([
                API.get("/auth/profile"),
                API.get("/posts/mine"),
            ]);
            setProfile(profileRes.data);
            setProfileForm({
                name: profileRes.data.name || "",
                bio: profileRes.data.bio || "",
                avatar_color: profileRes.data.avatar_color || "#2563eb",
            });
            setMyPosts(postsRes.data);
        } catch {
            setError("Unable to load your dashboard.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        Promise.all([API.get("/auth/profile"), API.get("/posts/mine")])
            .then(([profileRes, postsRes]) => {
                if (!active) return;
                setProfile(profileRes.data);
                setProfileForm({
                    name: profileRes.data.name || "",
                    bio: profileRes.data.bio || "",
                    avatar_color: profileRes.data.avatar_color || "#2563eb",
                });
                setMyPosts(postsRes.data);
            })
            .catch(() => {
                if (active) setError("Unable to load your dashboard.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handleTogglePublish = async (post) => {
        try {
            const res = await API.put(`/posts/${post.id}`, {
                is_published: !post.is_published,
            });
            setMyPosts((prev) =>
                prev.map((p) => (p.id === post.id ? res.data.post : p))
            );
            refreshDashboard();
        } catch {
            setError("Unable to update publish status.");
        }
    };

    const handleDelete = async (postId) => {
        if (!window.confirm("Delete this post permanently?")) return;
        try {
            await API.delete(`/posts/${postId}`);
            setMyPosts((prev) => prev.filter((p) => p.id !== postId));
            refreshDashboard();
        } catch {
            setError("Unable to delete post.");
        }
    };

    const handleProfileSave = async (e) => {
        e.preventDefault();
        setProfileMsg("");
        setProfileErr("");
        try {
            const res = await API.put("/auth/profile", profileForm);
            updateUser(res.data.user);
            setProfile((prev) => ({ ...prev, ...res.data.user }));
            setProfileMsg(res.data.message);
        } catch (err) {
            setProfileErr(
                err.response?.data?.message || "Failed to update profile."
            );
        }
    };

    if (loading) {
        return <div className="state-box">Loading dashboard...</div>;
    }

    const filteredPosts = myPosts.filter((p) => {
        if (tab === "published") return p.is_published;
        if (tab === "drafts") return !p.is_published;
        return true;
    });

    const stats = profile?.stats || {};

    return (
        <div className="dashboard-page">
            <div className="dashboard-header">
                <div className="author-inline">
                    <span
                        className="avatar-circle lg"
                        style={{
                            backgroundColor:
                                profile?.avatar_color || "#2563eb",
                        }}
                    >
                        {getInitials(profile?.name)}
                    </span>
                    <div>
                        <h1>{profile?.name}&apos;s Studio</h1>
                        <p className="muted-text">{profile?.email}</p>
                    </div>
                </div>
                <Link to="/create" className="btn-primary">
                    + New Story
                </Link>
            </div>

            {error && <p className="feedback error">{error}</p>}

            <div className="stats-grid">
                <div className="stat-card">
                    <span className="stat-value">
                        {stats.published_posts ?? 0}
                    </span>
                    <span className="stat-label">Published</span>
                </div>
                <div className="stat-card">
                    <span className="stat-value">{stats.draft_posts ?? 0}</span>
                    <span className="stat-label">Drafts</span>
                </div>
                <div className="stat-card">
                    <span className="stat-value">{stats.total_views ?? 0}</span>
                    <span className="stat-label">Total Views</span>
                </div>
                <div className="stat-card">
                    <span className="stat-value">{stats.total_likes ?? 0}</span>
                    <span className="stat-label">Likes Received</span>
                </div>
                <div className="stat-card">
                    <span className="stat-value">
                        {stats.bookmarks_count ?? 0}
                    </span>
                    <span className="stat-label">Saved Bookmarks</span>
                </div>
            </div>

            <div className="dashboard-grid">
                <section className="dashboard-posts-section">
                    <div className="section-header-row">
                        <h2>Your Stories</h2>
                        <div className="tab-group">
                            {["all", "published", "drafts"].map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    className={`pill-btn ${tab === t ? "active" : ""}`}
                                    onClick={() => setTab(t)}
                                >
                                    {t.charAt(0).toUpperCase() + t.slice(1)}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filteredPosts.length === 0 ? (
                        <div className="empty-state">
                            <p>No stories in this view yet.</p>
                            <Link to="/create" className="btn-primary">
                                Write a Story
                            </Link>
                        </div>
                    ) : (
                        <div className="dashboard-post-list">
                            {filteredPosts.map((post) => (
                                <div className="dashboard-post-row" key={post.id}>
                                    <div className="dashboard-post-info">
                                        <div className="post-card-meta-top">
                                            <span
                                                className={
                                                    post.is_published
                                                        ? "status-pill published"
                                                        : "status-pill draft"
                                                }
                                            >
                                                {post.is_published
                                                    ? "Published"
                                                    : "Draft"}
                                            </span>
                                            <span className="category-badge">
                                                {post.category}
                                            </span>
                                            <span className="post-date">
                                                Updated{" "}
                                                {formatDate(post.updated_at)}
                                            </span>
                                        </div>
                                        <Link
                                            to={`/post/${post.id}`}
                                            className="dashboard-post-title"
                                        >
                                            {post.title}
                                        </Link>
                                        <p className="muted-text">
                                            {post.views} views ·{" "}
                                            {post.likes_count} likes ·{" "}
                                            {post.comments_count} comments
                                        </p>
                                    </div>

                                    <div className="dashboard-post-actions">
                                        <Link
                                            to={`/edit/${post.id}`}
                                            className="pill-action-btn"
                                        >
                                            Edit
                                        </Link>
                                        <button
                                            type="button"
                                            className="pill-action-btn"
                                            onClick={() =>
                                                handleTogglePublish(post)
                                            }
                                        >
                                            {post.is_published
                                                ? "Unpublish"
                                                : "Publish"}
                                        </button>
                                        <button
                                            type="button"
                                            className="pill-action-btn danger"
                                            onClick={() =>
                                                handleDelete(post.id)
                                            }
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <aside className="profile-settings-card">
                    <h2>Profile Settings</h2>
                    <form onSubmit={handleProfileSave}>
                        <label className="field-label">
                            Display Name
                            <input
                                type="text"
                                value={profileForm.name}
                                onChange={(e) =>
                                    setProfileForm((prev) => ({
                                        ...prev,
                                        name: e.target.value,
                                    }))
                                }
                                minLength={2}
                                required
                            />
                        </label>

                        <label className="field-label">
                            Bio
                            <textarea
                                rows={3}
                                placeholder="Tell readers about yourself..."
                                value={profileForm.bio}
                                onChange={(e) =>
                                    setProfileForm((prev) => ({
                                        ...prev,
                                        bio: e.target.value,
                                    }))
                                }
                                maxLength={500}
                            />
                        </label>

                        <div className="field-label">
                            Avatar Color
                            <div className="color-picker-row">
                                {AVATAR_COLORS.map((color) => (
                                    <button
                                        key={color}
                                        type="button"
                                        className={`color-swatch ${
                                            profileForm.avatar_color === color
                                                ? "selected"
                                                : ""
                                        }`}
                                        style={{ backgroundColor: color }}
                                        onClick={() =>
                                            setProfileForm((prev) => ({
                                                ...prev,
                                                avatar_color: color,
                                            }))
                                        }
                                        aria-label={`Select color ${color}`}
                                    />
                                ))}
                            </div>
                        </div>

                        <button type="submit" className="btn-primary">
                            Save Profile
                        </button>

                        {profileMsg && (
                            <p className="feedback success">{profileMsg}</p>
                        )}
                        {profileErr && (
                            <p className="feedback error">{profileErr}</p>
                        )}
                    </form>
                </aside>
            </div>
        </div>
    );
}

export default Dashboard;
