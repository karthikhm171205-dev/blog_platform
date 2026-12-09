import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/useAuth";
import PostCard from "../components/PostCard";

const CATEGORIES = [
    "All",
    "Technology",
    "Engineering",
    "Design",
    "Tutorials",
    "Productivity",
    "Lifestyle",
    "General",
];

function Home() {
    const { isAuthenticated } = useAuth();
    const [posts, setPosts] = useState([]);
    const [popularTags, setPopularTags] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [selectedTag, setSelectedTag] = useState("");
    const [sortBy, setSortBy] = useState("latest");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedQuery(searchQuery.trim());
        }, 250);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    useEffect(() => {
        let active = true;
        API.get("/posts/categories")
            .then((res) => {
                if (active) setPopularTags(res.data.tags || []);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        let active = true;
        const params = { sort: sortBy };
        if (debouncedQuery) params.q = debouncedQuery;
        if (selectedCategory !== "All") params.category = selectedCategory;
        if (selectedTag) params.tag = selectedTag;

        API.get("/posts/", { params })
            .then((response) => {
                if (active) {
                    setPosts(response.data);
                    setError("");
                }
            })
            .catch(() => {
                if (active) {
                    setError(
                        "Unable to load blog posts. Please ensure the backend server is running."
                    );
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [debouncedQuery, selectedCategory, selectedTag, sortBy]);

    const handlePostUpdated = (updated) => {
        setPosts((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
        );
    };

    const clearFilters = () => {
        setSearchQuery("");
        setSelectedCategory("All");
        setSelectedTag("");
        setSortBy("latest");
    };

    const isFiltered =
        Boolean(debouncedQuery) ||
        selectedCategory !== "All" ||
        Boolean(selectedTag) ||
        sortBy !== "latest";

    const featuredPost = !isFiltered && posts.length > 0 ? posts[0] : null;
    const gridPosts = featuredPost ? posts.slice(1) : posts;

    return (
        <div className="home-container">
            <section className="hero-banner">
                <div className="hero-content">
                    <span className="hero-eyebrow">Community Publishing</span>
                    <h1>Ideas, tutorials &amp; engineering stories.</h1>
                    <p className="subtitle">
                        Write in Markdown, organize with tags, bookmark your favorites,
                        and discuss directly with authors.
                    </p>
                </div>
                <div className="hero-actions">
                    <Link
                        to={isAuthenticated ? "/create" : "/register"}
                        className="btn-primary"
                    >
                        {isAuthenticated ? "Write a Story" : "Start Writing"}
                    </Link>
                    {!isAuthenticated && (
                        <Link to="/login" className="btn-secondary">
                            Sign In
                        </Link>
                    )}
                </div>
            </section>

            <section className="controls-bar">
                <div className="search-box">
                    <input
                        type="search"
                        placeholder="Search articles by title, topic, tag, or author..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                <div className="sort-box">
                    <label htmlFor="sort-select">Sort:</label>
                    <select
                        id="sort-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                    >
                        <option value="latest">Latest</option>
                        <option value="most_liked">Most Liked</option>
                        <option value="popular">Most Viewed</option>
                    </select>
                </div>
            </section>

            <section className="filter-pills">
                {CATEGORIES.map((category) => (
                    <button
                        key={category}
                        type="button"
                        className={`pill-btn ${
                            selectedCategory === category ? "active" : ""
                        }`}
                        onClick={() => setSelectedCategory(category)}
                    >
                        {category}
                    </button>
                ))}
            </section>

            {(selectedTag || popularTags.length > 0) && (
                <section className="tags-strip">
                    {selectedTag && (
                        <button
                            type="button"
                            className="active-tag-clear"
                            onClick={() => setSelectedTag("")}
                        >
                            Tag: #{selectedTag} ✕
                        </button>
                    )}
                    {popularTags.slice(0, 8).map((tagItem) => (
                        <button
                            key={tagItem.name}
                            type="button"
                            className={`tag-chip ${
                                selectedTag === tagItem.name ? "active" : ""
                            }`}
                            onClick={() =>
                                setSelectedTag((prev) =>
                                    prev === tagItem.name ? "" : tagItem.name
                                )
                            }
                        >
                            #{tagItem.name} ({tagItem.count})
                        </button>
                    ))}
                </section>
            )}

            {loading && <div className="state-box">Loading articles...</div>}

            {error && <div className="feedback error">{error}</div>}

            {!loading && !error && posts.length === 0 && (
                <div className="empty-state">
                    <h3>No matching stories found</h3>
                    <p>
                        {isFiltered
                            ? "Try adjusting your search query or filters."
                            : "Be the first to publish a story on InkFlow!"}
                    </p>
                    {isFiltered ? (
                        <button
                            type="button"
                            className="btn-secondary"
                            onClick={clearFilters}
                        >
                            Reset Filters
                        </button>
                    ) : (
                        <Link to="/create" className="btn-primary">
                            Create First Post
                        </Link>
                    )}
                </div>
            )}

            {!loading && !error && featuredPost && (
                <section className="featured-section">
                    <div className="featured-badge">Latest Story</div>
                    <PostCard
                        post={featuredPost}
                        onTagClick={(tag) => setSelectedTag(tag)}
                        onUpdatePost={handlePostUpdated}
                    />
                </section>
            )}

            {!loading && !error && gridPosts.length > 0 && (
                <div className="posts-container">
                    {gridPosts.map((post) => (
                        <PostCard
                            key={post.id}
                            post={post}
                            onTagClick={(tag) => setSelectedTag(tag)}
                            onUpdatePost={handlePostUpdated}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default Home;
