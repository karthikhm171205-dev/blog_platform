import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/useAuth";
import MarkdownRenderer from "../components/MarkdownRenderer";
import { extractHeadings } from "../utils/markdown";
import { formatDate, formatRelativeTime, getInitials } from "../utils/formatters";

function PostDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { isAuthenticated, user } = useAuth();

    const [post, setPost] = useState(null);
    const [comments, setComments] = useState([]);
    const [content, setContent] = useState("");
    const [editingCommentId, setEditingCommentId] = useState(null);
    const [editingContent, setEditingContent] = useState("");
    const [readingProgress, setReadingProgress] = useState(0);
    const [copiedLink, setCopiedLink] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [commentError, setCommentError] = useState("");

    useEffect(() => {
        let active = true;
        Promise.all([API.get(`/posts/${id}`), API.get(`/comments/${id}`)])
            .then(([postRes, commentsRes]) => {
                if (!active) return;
                setPost(postRes.data);
                setComments(commentsRes.data);
                setError("");
            })
            .catch((err) => {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                            "Unable to load blog post."
                    );
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [id]);

    useEffect(() => {
        const handleScroll = () => {
            const total =
                document.documentElement.scrollHeight - window.innerHeight;
            if (total <= 0) {
                setReadingProgress(0);
                return;
            }
            const pct = Math.min(100, Math.max(0, (window.scrollY / total) * 100));
            setReadingProgress(pct);
        };
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    const headings = useMemo(
        () => extractHeadings(post?.content || ""),
        [post?.content]
    );

    const isOwner = Boolean(user && post && user.id === post.user_id);

    const handleLike = async () => {
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }
        try {
            const res = await API.post(`/posts/${id}/like`);
            setPost((prev) =>
                prev
                    ? {
                          ...prev,
                          liked_by_user: res.data.liked,
                          likes_count: res.data.likes_count,
                      }
                    : prev
            );
        } catch {
            // Ignore transient error
        }
    };

    const handleBookmark = async () => {
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }
        try {
            const res = await API.post(`/posts/${id}/bookmark`);
            setPost((prev) =>
                prev
                    ? { ...prev, bookmarked_by_user: res.data.bookmarked }
                    : prev
            );
        } catch {
            // Ignore transient error
        }
    };

    const handleCopyShareLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2000);
        } catch {
            // Clipboard unavailable
        }
    };

    const handleDeletePost = async () => {
        if (!window.confirm("Delete this post permanently? This cannot be undone.")) {
            return;
        }
        try {
            await API.delete(`/posts/${id}`);
            navigate("/dashboard");
        } catch (err) {
            setError(err.response?.data?.message || "Unable to delete post.");
        }
    };

    const handleAddComment = async (e) => {
        e.preventDefault();
        setCommentError("");

        if (!isAuthenticated) {
            navigate("/login");
            return;
        }

        try {
            const res = await API.post(`/comments/${id}`, { content });
            setContent("");
            setComments((prev) => [res.data.comment, ...prev]);
        } catch (err) {
            setCommentError(
                err.response?.data?.message || "Unable to add comment."
            );
        }
    };

    const startEditComment = (comment) => {
        setEditingCommentId(comment.id);
        setEditingContent(comment.content);
        setCommentError("");
    };

    const handleUpdateComment = async (commentId) => {
        try {
            const res = await API.put(`/comments/comment/${commentId}`, {
                content: editingContent,
            });
            setComments((prev) =>
                prev.map((c) => (c.id === commentId ? res.data.comment : c))
            );
            setEditingCommentId(null);
            setEditingContent("");
        } catch (err) {
            setCommentError(
                err.response?.data?.message || "Unable to update comment."
            );
        }
    };

    const handleDeleteComment = async (commentId) => {
        try {
            await API.delete(`/comments/comment/${commentId}`);
            setComments((prev) => prev.filter((c) => c.id !== commentId));
        } catch (err) {
            setCommentError(
                err.response?.data?.message || "Unable to delete comment."
            );
        }
    };

    if (loading) {
        return <div className="state-box">Loading blog post...</div>;
    }

    if (!post) {
        return (
            <div className="details-container">
                <div className="empty-state">
                    <p className="feedback error">{error || "Post not found."}</p>
                    <Link to="/" className="btn-secondary">
                        Back to Home
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <>
            <div
                className="reading-progress-bar"
                style={{ width: `${readingProgress}%` }}
                aria-hidden="true"
            />

            <div className="details-container">
                <Link to="/" className="back-link">
                    ← Back to Explore
                </Link>

                <article className="blog-details">
                    <div className="post-card-meta-top">
                        <span className="category-badge">{post.category}</span>
                        {!post.is_published && (
                            <span className="draft-badge">Draft</span>
                        )}
                        <span className="reading-time">
                            {post.reading_time} min read · {post.word_count} words ·{" "}
                            {post.views} views
                        </span>
                    </div>

                    <h1>{post.title}</h1>

                    <div className="article-author-bar">
                        <Link
                            to={`/author/${post.author?.id || post.user_id}`}
                            className="author-inline"
                        >
                            <span
                                className="avatar-circle md"
                                style={{
                                    backgroundColor:
                                        post.author?.avatar_color || "#2563eb",
                                }}
                            >
                                {getInitials(post.author?.name)}
                            </span>
                            <div>
                                <span className="author-name">
                                    {post.author?.name}
                                </span>
                                <span className="post-date">
                                    Published {formatDate(post.created_at)}
                                </span>
                            </div>
                        </Link>

                        <div className="article-toolbar">
                            <button
                                type="button"
                                className={`pill-action-btn ${
                                    post.liked_by_user ? "active-like" : ""
                                }`}
                                onClick={handleLike}
                            >
                                {post.liked_by_user ? "♥" : "♡"} {post.likes_count}
                            </button>

                            <button
                                type="button"
                                className={`pill-action-btn ${
                                    post.bookmarked_by_user ? "active-bookmark" : ""
                                }`}
                                onClick={handleBookmark}
                            >
                                {post.bookmarked_by_user ? "★ Saved" : "☆ Save"}
                            </button>

                            <button
                                type="button"
                                className="pill-action-btn"
                                onClick={handleCopyShareLink}
                            >
                                {copiedLink ? "✓ Link Copied" : "Share"}
                            </button>

                            {isOwner && (
                                <>
                                    <Link
                                        to={`/edit/${post.id}`}
                                        className="pill-action-btn"
                                    >
                                        Edit
                                    </Link>
                                    <button
                                        type="button"
                                        className="pill-action-btn danger"
                                        onClick={handleDeletePost}
                                    >
                                        Delete
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {post.cover_image && (
                        <img
                            src={post.cover_image}
                            alt={post.title}
                            className="article-cover-img"
                        />
                    )}

                    {headings.length >= 2 && (
                        <aside className="toc-box">
                            <h3>Table of Contents</h3>
                            <ul>
                                {headings.map((h, idx) => (
                                    <li
                                        key={`${h.id}-${idx}`}
                                        className={`toc-level-${h.level}`}
                                    >
                                        <a href={`#${h.id}`}>{h.text}</a>
                                    </li>
                                ))}
                            </ul>
                        </aside>
                    )}

                    <MarkdownRenderer content={post.content} />

                    {post.tags?.length > 0 && (
                        <div className="tag-list article-tags">
                            {post.tags.map((tag) => (
                                <span key={tag} className="tag-chip static">
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    )}
                </article>

                <section className="comments-section">
                    <h2>Discussion ({comments.length})</h2>

                    {isAuthenticated ? (
                        <form onSubmit={handleAddComment} className="comment-form">
                            <textarea
                                placeholder="Share your thoughts on this story..."
                                value={content}
                                onChange={(e) => setContent(e.target.value)}
                                rows={3}
                                required
                            />
                            <div className="comment-form-footer">
                                <button type="submit" className="btn-primary">
                                    Post Comment
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="login-prompt-box">
                            <p>
                                <Link to="/login">Sign in</Link> to join the
                                discussion.
                            </p>
                        </div>
                    )}

                    {commentError && (
                        <p className="feedback error">{commentError}</p>
                    )}

                    <div className="comments-list">
                        {comments.map((comment) => {
                            const canModify =
                                user && user.id === comment.user_id;
                            const isEditing = editingCommentId === comment.id;

                            return (
                                <div className="comment-card" key={comment.id}>
                                    <div className="comment-header">
                                        <div className="author-inline">
                                            <span
                                                className="avatar-circle sm"
                                                style={{
                                                    backgroundColor:
                                                        comment.user_avatar_color ||
                                                        "#2563eb",
                                                }}
                                            >
                                                {getInitials(comment.user_name)}
                                            </span>
                                            <div>
                                                <span className="author-name">
                                                    {comment.user_name}
                                                </span>
                                                <span className="post-date">
                                                    {formatRelativeTime(
                                                        comment.created_at
                                                    )}
                                                </span>
                                            </div>
                                        </div>

                                        {canModify && !isEditing && (
                                            <div className="comment-actions">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        startEditComment(comment)
                                                    }
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    className="danger-text"
                                                    onClick={() =>
                                                        handleDeleteComment(
                                                            comment.id
                                                        )
                                                    }
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {isEditing ? (
                                        <div className="comment-edit-box">
                                            <textarea
                                                value={editingContent}
                                                onChange={(e) =>
                                                    setEditingContent(
                                                        e.target.value
                                                    )
                                                }
                                                rows={3}
                                            />
                                            <div className="comment-edit-actions">
                                                <button
                                                    type="button"
                                                    className="btn-secondary"
                                                    onClick={() =>
                                                        setEditingCommentId(null)
                                                    }
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn-primary"
                                                    onClick={() =>
                                                        handleUpdateComment(
                                                            comment.id
                                                        )
                                                    }
                                                >
                                                    Save
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="comment-body">
                                            {comment.content}
                                        </p>
                                    )}
                                </div>
                            );
                        })}

                        {comments.length === 0 && (
                            <p className="muted-text">
                                No comments yet. Start the conversation!
                            </p>
                        )}
                    </div>
                </section>
            </div>
        </>
    );
}

export default PostDetails;
