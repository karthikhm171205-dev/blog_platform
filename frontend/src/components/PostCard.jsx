import { Link, useNavigate } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/useAuth";
import { formatDate, getInitials } from "../utils/formatters";

function PostCard({ post, onTagClick, onUpdatePost }) {
    const navigate = useNavigate();
    const { isAuthenticated } = useAuth();

    const handleLike = async (e) => {
        e.preventDefault();
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }
        try {
            const res = await API.post(`/posts/${post.id}/like`);
            onUpdatePost?.({
                ...post,
                liked_by_user: res.data.liked,
                likes_count: res.data.likes_count,
            });
        } catch {
            // Ignore transient action failure
        }
    };

    const handleBookmark = async (e) => {
        e.preventDefault();
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }
        try {
            const res = await API.post(`/posts/${post.id}/bookmark`);
            onUpdatePost?.({
                ...post,
                bookmarked_by_user: res.data.bookmarked,
            });
        } catch {
            // Ignore transient action failure
        }
    };

    return (
        <article className="post-card">
            {post.cover_image ? (
                <Link to={`/post/${post.id}`} className="post-cover-link">
                    <img
                        src={post.cover_image}
                        alt={post.title}
                        className="post-cover-img"
                        loading="lazy"
                    />
                </Link>
            ) : null}

            <div className="post-card-body">
                <div className="post-card-meta-top">
                    <span className="category-badge">{post.category || "General"}</span>
                    <span className="reading-time">{post.reading_time || 1} min read</span>
                </div>

                <Link to={`/post/${post.id}`} className="post-title-link">
                    <h2>{post.title}</h2>
                </Link>

                <p className="post-excerpt">{post.excerpt}</p>

                {post.tags?.length > 0 && (
                    <div className="tag-list">
                        {post.tags.slice(0, 4).map((tag) => (
                            <button
                                key={tag}
                                type="button"
                                className="tag-chip"
                                onClick={() => onTagClick?.(tag)}
                            >
                                #{tag}
                            </button>
                        ))}
                    </div>
                )}

                <div className="post-card-footer">
                    <Link
                        to={`/author/${post.author?.id || post.user_id}`}
                        className="author-inline"
                    >
                        <span
                            className="avatar-circle sm"
                            style={{
                                backgroundColor:
                                    post.author?.avatar_color || "#2563eb",
                            }}
                        >
                            {getInitials(post.author?.name)}
                        </span>
                        <div>
                            <span className="author-name">
                                {post.author?.name || `Author #${post.user_id}`}
                            </span>
                            <span className="post-date">
                                {formatDate(post.created_at)}
                            </span>
                        </div>
                    </Link>

                    <div className="post-actions-inline">
                        <button
                            type="button"
                            className={`icon-action-btn ${
                                post.liked_by_user ? "active-like" : ""
                            }`}
                            onClick={handleLike}
                            title="Like post"
                        >
                            {post.liked_by_user ? "♥" : "♡"} {post.likes_count || 0}
                        </button>
                        <Link
                            to={`/post/${post.id}`}
                            className="icon-action-btn"
                            title="Comments"
                        >
                            💬 {post.comments_count || 0}
                        </Link>
                        <button
                            type="button"
                            className={`icon-action-btn ${
                                post.bookmarked_by_user ? "active-bookmark" : ""
                            }`}
                            onClick={handleBookmark}
                            title={
                                post.bookmarked_by_user
                                    ? "Remove bookmark"
                                    : "Save to bookmarks"
                            }
                        >
                            {post.bookmarked_by_user ? "★" : "☆"}
                        </button>
                    </div>
                </div>
            </div>
        </article>
    );
}

export default PostCard;
