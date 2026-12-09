import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import API from "../services/api";
import PostCard from "../components/PostCard";
import { formatDate, getInitials } from "../utils/formatters";

function AuthorProfile() {
    const { id } = useParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        const loadAuthor = async () => {
            setLoading(true);
            try {
                const res = await API.get(`/auth/users/${id}`);
                if (active) setData(res.data);
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message || "Author not found."
                    );
                }
            } finally {
                if (active) setLoading(false);
            }
        };
        loadAuthor();
        return () => {
            active = false;
        };
    }, [id]);

    if (loading) {
        return <div className="state-box">Loading author profile...</div>;
    }

    if (!data) {
        return (
            <div className="home-container">
                <div className="empty-state">
                    <p className="feedback error">{error}</p>
                    <Link to="/" className="btn-secondary">
                        Back to Explore
                    </Link>
                </div>
            </div>
        );
    }

    const { user, stats, posts } = data;

    return (
        <div className="home-container">
            <section className="author-hero-card">
                <span
                    className="avatar-circle xl"
                    style={{ backgroundColor: user.avatar_color || "#2563eb" }}
                >
                    {getInitials(user.name)}
                </span>
                <div>
                    <h1>{user.name}</h1>
                    <p className="author-bio">
                        {user.bio || "Community writer on InkFlow."}
                    </p>
                    <p className="muted-text">
                        Joined {formatDate(user.created_at)} ·{" "}
                        {stats.published_posts} stories · {stats.total_likes}{" "}
                        likes · {stats.total_views} views
                    </p>
                </div>
            </section>

            <h2 className="section-heading">Published Stories</h2>

            {posts.length === 0 ? (
                <div className="empty-state">
                    <p>This author hasn&apos;t published any stories yet.</p>
                </div>
            ) : (
                <div className="posts-container">
                    {posts.map((post) => (
                        <PostCard key={post.id} post={post} />
                    ))}
                </div>
            )}
        </div>
    );
}

export default AuthorProfile;
