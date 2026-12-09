import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import PostCard from "../components/PostCard";

function Bookmarks() {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        API.get("/posts/bookmarks")
            .then((res) => {
                if (active) setPosts(res.data);
            })
            .catch(() => {
                if (active) setError("Unable to load your saved bookmarks.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handlePostUpdate = (updated) => {
        if (!updated.bookmarked_by_user) {
            setPosts((prev) => prev.filter((p) => p.id !== updated.id));
            return;
        }
        setPosts((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
        );
    };

    return (
        <div className="home-container">
            <div className="page-header-block">
                <h1>Reading List</h1>
                <p className="subtitle">
                    Stories you bookmarked to revisit later.
                </p>
            </div>

            {loading && <div className="state-box">Loading bookmarks...</div>}
            {error && <p className="feedback error">{error}</p>}

            {!loading && !error && posts.length === 0 && (
                <div className="empty-state">
                    <h3>Your reading list is empty</h3>
                    <p>Click the ★ button on any article to save it here.</p>
                    <Link to="/" className="btn-primary">
                        Explore Stories
                    </Link>
                </div>
            )}

            {!loading && !error && posts.length > 0 && (
                <div className="posts-container">
                    {posts.map((post) => (
                        <PostCard
                            key={post.id}
                            post={post}
                            onUpdatePost={handlePostUpdate}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default Bookmarks;
