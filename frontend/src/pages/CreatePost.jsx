import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import API from "../services/api";
import MarkdownRenderer from "../components/MarkdownRenderer";

const CATEGORIES = [
    "General",
    "Technology",
    "Engineering",
    "Design",
    "Tutorials",
    "Productivity",
    "Lifestyle",
];

function CreatePost() {
    const { id } = useParams();
    const isEditMode = Boolean(id);
    const navigate = useNavigate();
    const textareaRef = useRef(null);

    const [formData, setFormData] = useState({
        title: "",
        category: "General",
        tags: "",
        cover_image: "",
        excerpt: "",
        content: "",
    });
    const [viewMode, setViewMode] = useState("split");
    const [loadingPost, setLoadingPost] = useState(isEditMode);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isEditMode) return;
        let active = true;
        const loadPost = async () => {
            try {
                const res = await API.get(`/posts/${id}`, {
                    params: { track_view: "0" },
                });
                if (!active) return;
                const p = res.data;
                setFormData({
                    title: p.title || "",
                    category: p.category || "General",
                    tags: (p.tags || []).join(", "),
                    cover_image: p.cover_image || "",
                    excerpt: p.excerpt || "",
                    content: p.content || "",
                });
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                            "Unable to load post for editing."
                    );
                }
            } finally {
                if (active) setLoadingPost(false);
            }
        };
        loadPost();
        return () => {
            active = false;
        };
    }, [id, isEditMode]);

    const handleChange = (e) => {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    };

    const insertSnippet = (before, after = "", placeholder = "text") => {
        const el = textareaRef.current;
        if (!el) return;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const current = formData.content;
        const selected = current.slice(start, end) || placeholder;
        const next =
            current.slice(0, start) + before + selected + after + current.slice(end);
        setFormData((prev) => ({ ...prev, content: next }));
        requestAnimationFrame(() => {
            el.focus();
            const cursorPos = start + before.length + selected.length;
            el.setSelectionRange(cursorPos, cursorPos);
        });
    };

    const wordCount = formData.content.trim()
        ? formData.content.trim().split(/\s+/).length
        : 0;
    const readingTime = Math.max(1, Math.ceil(wordCount / 200));

    const parsedTags = formData.tags
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 8);

    const submitPost = async (publish) => {
        setMessage("");
        setError("");

        if (!formData.title.trim() || !formData.content.trim()) {
            setError("Title and content are required.");
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                ...formData,
                is_published: publish,
            };
            const response = isEditMode
                ? await API.put(`/posts/${id}`, payload)
                : await API.post("/posts/", payload);

            const savedPost = response.data.post;
            setMessage(response.data.message);
            setTimeout(() => {
                if (publish) {
                    navigate(`/post/${savedPost.id}`);
                } else {
                    navigate("/dashboard");
                }
            }, 600);
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to save blog post."
            );
        } finally {
            setSubmitting(false);
        }
    };

    if (loadingPost) {
        return <div className="state-box">Loading editor...</div>;
    }

    return (
        <div className="editor-page">
            <div className="editor-header">
                <div>
                    <h1>{isEditMode ? "Edit Story" : "Write a New Story"}</h1>
                    <p className="editor-stats">
                        {wordCount} words · {readingTime} min read
                    </p>
                </div>

                <div className="editor-mode-switch">
                    {["write", "split", "preview"].map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            className={`mode-btn ${viewMode === mode ? "active" : ""}`}
                            onClick={() => setViewMode(mode)}
                        >
                            {mode.charAt(0).toUpperCase() + mode.slice(1)}
                        </button>
                    ))}
                </div>
            </div>

            <div className="editor-meta-grid">
                <label className="field-label span-2">
                    Title
                    <input
                        type="text"
                        name="title"
                        placeholder="Give your story a clear, compelling title..."
                        value={formData.title}
                        onChange={handleChange}
                        maxLength={200}
                        required
                    />
                </label>

                <label className="field-label">
                    Category
                    <select
                        name="category"
                        value={formData.category}
                        onChange={handleChange}
                    >
                        {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                                {cat}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="field-label">
                    Tags (comma-separated)
                    <input
                        type="text"
                        name="tags"
                        placeholder="react, flask, architecture"
                        value={formData.tags}
                        onChange={handleChange}
                    />
                </label>

                <label className="field-label span-2">
                    Cover Image URL (optional)
                    <input
                        type="url"
                        name="cover_image"
                        placeholder="https://images.unsplash.com/..."
                        value={formData.cover_image}
                        onChange={handleChange}
                    />
                </label>
            </div>

            {parsedTags.length > 0 && (
                <div className="tag-list editor-tags-preview">
                    {parsedTags.map((t) => (
                        <span key={t} className="tag-chip static">
                            #{t}
                        </span>
                    ))}
                </div>
            )}

            <div className="markdown-toolbar">
                <button
                    type="button"
                    onClick={() => insertSnippet("**", "**", "bold text")}
                    title="Bold"
                >
                    <strong>B</strong>
                </button>
                <button
                    type="button"
                    onClick={() => insertSnippet("*", "*", "italic text")}
                    title="Italic"
                >
                    <em>I</em>
                </button>
                <button
                    type="button"
                    onClick={() => insertSnippet("\n## ", "", "Section Heading")}
                    title="Heading"
                >
                    H2
                </button>
                <button
                    type="button"
                    onClick={() => insertSnippet("\n> ", "", "Key takeaway or quote")}
                    title="Blockquote"
                >
                    Quote
                </button>
                <button
                    type="button"
                    onClick={() => insertSnippet("`", "`", "code")}
                    title="Inline code"
                >
                    {"</>"}
                </button>
                <button
                    type="button"
                    onClick={() =>
                        insertSnippet("\n```javascript\n", "\n```\n", "// code here")
                    }
                    title="Code block"
                >
                    Code Block
                </button>
                <button
                    type="button"
                    onClick={() => insertSnippet("\n- ", "", "List item")}
                    title="Bullet list"
                >
                    • List
                </button>
                <button
                    type="button"
                    onClick={() =>
                        insertSnippet("[", "](https://example.com)", "link text")
                    }
                    title="Insert link"
                >
                    Link
                </button>
            </div>

            <div className={`editor-workspace mode-${viewMode}`}>
                {viewMode !== "preview" && (
                    <div className="editor-pane">
                        <textarea
                            ref={textareaRef}
                            name="content"
                            placeholder="Write your story in Markdown... Use # for headings, **bold**, `code`, > quotes, or ``` fenced code blocks."
                            value={formData.content}
                            onChange={handleChange}
                            rows={16}
                            required
                        />
                    </div>
                )}

                {viewMode !== "write" && (
                    <div className="preview-pane">
                        <div className="preview-pane-label">Live Preview</div>
                        {formData.cover_image && (
                            <img
                                src={formData.cover_image}
                                alt="Cover preview"
                                className="preview-cover-img"
                            />
                        )}
                        <h2 className="preview-title">
                            {formData.title || "Untitled Story"}
                        </h2>
                        <MarkdownRenderer
                            content={
                                formData.content ||
                                "*Start typing to see your formatted Markdown preview...*"
                            }
                        />
                    </div>
                )}
            </div>

            {message && <p className="feedback success">{message}</p>}
            {error && <p className="feedback error">{error}</p>}

            <div className="editor-actions-bar">
                <button
                    type="button"
                    className="btn-secondary"
                    disabled={submitting}
                    onClick={() => submitPost(false)}
                >
                    Save as Draft
                </button>
                <button
                    type="button"
                    className="btn-primary"
                    disabled={submitting}
                    onClick={() => submitPost(true)}
                >
                    {submitting
                        ? "Saving..."
                        : isEditMode
                          ? "Update & Publish"
                          : "Publish Story"}
                </button>
            </div>
        </div>
    );
}

export default CreatePost;
