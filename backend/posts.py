import math
import re
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    jwt_required,
    get_jwt_identity,
    verify_jwt_in_request,
)
from sqlalchemy import or_

from extensions import db
from models import Post, User, PostLike, Bookmark, Comment

posts = Blueprint("posts", __name__)

DEFAULT_CATEGORIES = [
    "General",
    "Technology",
    "Engineering",
    "Design",
    "Tutorials",
    "Productivity",
    "Lifestyle",
]


def _optional_user_id():
    try:
        verify_jwt_in_request(optional=True)
        identity = get_jwt_identity()
        return int(identity) if identity is not None else None
    except Exception:
        return None


def _normalize_tags(raw_tags):
    if raw_tags is None:
        return ""
    if isinstance(raw_tags, list):
        items = [str(t).strip().lower() for t in raw_tags]
    else:
        items = [t.strip().lower() for t in str(raw_tags).split(",")]
    seen = []
    for item in items:
        cleaned = re.sub(r"[^a-z0-9\-_ ]", "", item).strip()
        if cleaned and cleaned not in seen:
            seen.append(cleaned)
    return ",".join(seen[:8])


def _strip_markdown(text):
    text = re.sub(r"```[\s\S]*?```", " ", text)
    text = re.sub(r"`([^`]*)`", r"\1", text)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[#>*_~-]+", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _build_excerpt(content, explicit_excerpt=None):
    if explicit_excerpt and explicit_excerpt.strip():
        return explicit_excerpt.strip()[:320]
    plain = _strip_markdown(content or "")
    if len(plain) <= 180:
        return plain
    return plain[:177].rstrip() + "..."


def _reading_stats(content):
    words = len(re.findall(r"\b\w+\b", content or ""))
    minutes = max(1, math.ceil(words / 200)) if words else 1
    return words, minutes


def serialize_post(post, current_user_id=None, include_content=True):
    word_count, reading_time = _reading_stats(post.content)
    likes_count = PostLike.query.filter_by(post_id=post.id).count()
    comments_count = Comment.query.filter_by(post_id=post.id).count()
    liked_by_user = False
    bookmarked_by_user = False

    if current_user_id is not None:
        liked_by_user = (
            PostLike.query.filter_by(post_id=post.id, user_id=current_user_id).first()
            is not None
        )
        bookmarked_by_user = (
            Bookmark.query.filter_by(post_id=post.id, user_id=current_user_id).first()
            is not None
        )

    author = post.author
    tags_list = [t for t in (post.tags or "").split(",") if t]

    payload = {
        "id": post.id,
        "title": post.title,
        "excerpt": _build_excerpt(post.content, post.excerpt),
        "category": post.category or "General",
        "tags": tags_list,
        "cover_image": post.cover_image or "",
        "is_published": bool(post.is_published),
        "views": post.views or 0,
        "word_count": word_count,
        "reading_time": reading_time,
        "likes_count": likes_count,
        "comments_count": comments_count,
        "liked_by_user": liked_by_user,
        "bookmarked_by_user": bookmarked_by_user,
        "user_id": post.user_id,
        "author": {
            "id": author.id if author else post.user_id,
            "name": author.name if author else "Unknown",
            "avatar_color": (author.avatar_color if author else None) or "#2563eb",
            "bio": (author.bio if author else "") or "",
        },
        "created_at": post.created_at.isoformat() if post.created_at else None,
        "updated_at": post.updated_at.isoformat() if post.updated_at else None,
    }
    if include_content:
        payload["content"] = post.content
    return payload


@posts.route("/", methods=["POST"])
@jwt_required()
def create_post():
    user_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}

    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    excerpt = (data.get("excerpt") or "").strip() or None
    category = (data.get("category") or "General").strip() or "General"
    tags = _normalize_tags(data.get("tags"))
    cover_image = (data.get("cover_image") or "").strip() or None
    is_published = bool(data.get("is_published", True))

    if not title or not content:
        return jsonify({
            "message": "Title and content are required"
        }), 400

    if len(title) > 200:
        return jsonify({"message": "Title must be 200 characters or fewer"}), 400

    post = Post(
        title=title,
        content=content,
        excerpt=excerpt,
        category=category[:60],
        tags=tags,
        cover_image=cover_image[:500] if cover_image else None,
        is_published=is_published,
        user_id=user_id,
    )

    db.session.add(post)
    db.session.commit()

    return jsonify({
        "message": "Post created successfully" if is_published else "Draft saved successfully",
        "post": serialize_post(post, current_user_id=user_id),
    }), 201


@posts.route("/", methods=["GET"])
def get_posts():
    current_user_id = _optional_user_id()
    q = (request.args.get("q") or "").strip()
    category = (request.args.get("category") or "").strip()
    tag = (request.args.get("tag") or "").strip().lower()
    author_id = request.args.get("author_id", type=int)
    sort = (request.args.get("sort") or "latest").strip().lower()

    query = Post.query.filter(Post.is_published.is_(True))

    if category and category.lower() != "all":
        query = query.filter(Post.category.ilike(category))

    if author_id:
        query = query.filter(Post.user_id == author_id)

    if q:
        pattern = f"%{q}%"
        query = query.join(User, Post.user_id == User.id).filter(
            or_(
                Post.title.ilike(pattern),
                Post.content.ilike(pattern),
                Post.tags.ilike(pattern),
                Post.category.ilike(pattern),
                User.name.ilike(pattern),
            )
        )

    posts_list = query.order_by(Post.created_at.desc(), Post.id.desc()).all()

    if tag:
        posts_list = [
            p for p in posts_list
            if tag in [t.strip().lower() for t in (p.tags or "").split(",") if t]
        ]

    serialized = [serialize_post(post, current_user_id=current_user_id) for post in posts_list]

    if sort == "popular":
        serialized.sort(key=lambda p: (p["views"], p["likes_count"]), reverse=True)
    elif sort == "most_liked":
        serialized.sort(key=lambda p: (p["likes_count"], p["views"]), reverse=True)

    return jsonify(serialized), 200


@posts.route("/categories", methods=["GET"])
def get_categories():
    published = Post.query.filter(Post.is_published.is_(True)).all()
    category_counts = {cat: 0 for cat in DEFAULT_CATEGORIES}
    tag_counts = {}

    for post in published:
        cat = post.category or "General"
        category_counts[cat] = category_counts.get(cat, 0) + 1
        for t in (post.tags or "").split(","):
            t = t.strip()
            if t:
                tag_counts[t] = tag_counts.get(t, 0) + 1

    top_tags = sorted(tag_counts.items(), key=lambda x: x[1], reverse=True)[:15]
    return jsonify({
        "categories": [
            {"name": name, "count": count}
            for name, count in category_counts.items()
        ],
        "tags": [{"name": name, "count": count} for name, count in top_tags],
    }), 200


@posts.route("/mine", methods=["GET"])
@jwt_required()
def get_my_posts():
    user_id = int(get_jwt_identity())
    posts_list = (
        Post.query.filter_by(user_id=user_id)
        .order_by(Post.updated_at.desc(), Post.id.desc())
        .all()
    )
    return jsonify([
        serialize_post(post, current_user_id=user_id) for post in posts_list
    ]), 200


@posts.route("/bookmarks", methods=["GET"])
@jwt_required()
def get_bookmarked_posts():
    user_id = int(get_jwt_identity())
    bookmarks = (
        Bookmark.query.filter_by(user_id=user_id)
        .order_by(Bookmark.created_at.desc())
        .all()
    )
    result = []
    for bm in bookmarks:
        if bm.post and bm.post.is_published:
            result.append(serialize_post(bm.post, current_user_id=user_id))
    return jsonify(result), 200


@posts.route("/<int:post_id>", methods=["GET"])
def get_post(post_id):
    current_user_id = _optional_user_id()
    post = db.session.get(Post, post_id)

    if post is None:
        return jsonify({"message": "Post not found"}), 404

    if not post.is_published and post.user_id != current_user_id:
        return jsonify({"message": "Post not found"}), 404

    track_view = request.args.get("track_view", "1") != "0"
    if post.is_published and track_view:
        post.views = (post.views or 0) + 1
        db.session.commit()

    return jsonify(serialize_post(post, current_user_id=current_user_id)), 200


@posts.route("/<int:post_id>", methods=["PUT"])
@jwt_required()
def update_post(post_id):
    user_id = int(get_jwt_identity())
    post = db.session.get(Post, post_id)

    if post is None:
        return jsonify({"message": "Post not found"}), 404

    if post.user_id != user_id:
        return jsonify({"message": "Unauthorized"}), 403

    data = request.get_json(silent=True) or {}

    if "title" in data:
        title = (data.get("title") or "").strip()
        if not title:
            return jsonify({"message": "Title cannot be empty"}), 400
        if len(title) > 200:
            return jsonify({"message": "Title must be 200 characters or fewer"}), 400
        post.title = title

    if "content" in data:
        content = (data.get("content") or "").strip()
        if not content:
            return jsonify({"message": "Content cannot be empty"}), 400
        post.content = content

    if "excerpt" in data:
        post.excerpt = (data.get("excerpt") or "").strip()[:320] or None

    if "category" in data:
        category = (data.get("category") or "General").strip() or "General"
        post.category = category[:60]

    if "tags" in data:
        post.tags = _normalize_tags(data.get("tags"))

    if "cover_image" in data:
        cover_image = (data.get("cover_image") or "").strip()
        post.cover_image = cover_image[:500] if cover_image else None

    if "is_published" in data:
        post.is_published = bool(data.get("is_published"))

    db.session.commit()

    return jsonify({
        "message": "Post updated successfully",
        "post": serialize_post(post, current_user_id=user_id),
    }), 200


@posts.route("/<int:post_id>", methods=["DELETE"])
@jwt_required()
def delete_post(post_id):
    user_id = int(get_jwt_identity())
    post = db.session.get(Post, post_id)

    if post is None:
        return jsonify({"message": "Post not found"}), 404

    if post.user_id != user_id:
        return jsonify({"message": "Unauthorized"}), 403

    db.session.delete(post)
    db.session.commit()

    return jsonify({"message": "Post deleted successfully"}), 200


@posts.route("/<int:post_id>/like", methods=["POST"])
@jwt_required()
def toggle_like(post_id):
    user_id = int(get_jwt_identity())
    post = db.session.get(Post, post_id)

    if post is None or not post.is_published:
        return jsonify({"message": "Post not found"}), 404

    existing = PostLike.query.filter_by(post_id=post_id, user_id=user_id).first()
    if existing:
        db.session.delete(existing)
        liked = False
    else:
        db.session.add(PostLike(post_id=post_id, user_id=user_id))
        liked = True

    db.session.commit()
    likes_count = PostLike.query.filter_by(post_id=post_id).count()

    return jsonify({
        "liked": liked,
        "likes_count": likes_count,
    }), 200


@posts.route("/<int:post_id>/bookmark", methods=["POST"])
@jwt_required()
def toggle_bookmark(post_id):
    user_id = int(get_jwt_identity())
    post = db.session.get(Post, post_id)

    if post is None or not post.is_published:
        return jsonify({"message": "Post not found"}), 404

    existing = Bookmark.query.filter_by(post_id=post_id, user_id=user_id).first()
    if existing:
        db.session.delete(existing)
        bookmarked = False
    else:
        db.session.add(Bookmark(post_id=post_id, user_id=user_id))
        bookmarked = True

    db.session.commit()

    return jsonify({
        "bookmarked": bookmarked,
    }), 200
