import re
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity
)
from werkzeug.security import generate_password_hash, check_password_hash

from extensions import db
from models import User, Post, PostLike, Bookmark

auth = Blueprint("auth", __name__)

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
AVATAR_PALETTE = [
    "#2563eb",
    "#7c3aed",
    "#059669",
    "#db2777",
    "#d97706",
    "#0891b2",
    "#4f46e5",
    "#e11d48",
]


def serialize_user(user):
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "bio": user.bio or "",
        "avatar_color": user.avatar_color or "#2563eb",
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@auth.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    bio = (data.get("bio") or "").strip()

    if not name or not email or not password:
        return jsonify({"message": "All fields are required"}), 400

    if len(name) < 2 or len(name) > 100:
        return jsonify({"message": "Name must be between 2 and 100 characters"}), 400

    if not EMAIL_REGEX.match(email):
        return jsonify({"message": "Please enter a valid email address"}), 400

    if len(password) < 6:
        return jsonify({"message": "Password must be at least 6 characters"}), 400

    existing_user = User.query.filter_by(email=email).first()
    if existing_user:
        return jsonify({"message": "User already exists"}), 409

    hashed_password = generate_password_hash(password)
    color = AVATAR_PALETTE[sum(ord(ch) for ch in email) % len(AVATAR_PALETTE)]

    user = User(
        name=name,
        email=email,
        password=hashed_password,
        bio=bio,
        avatar_color=color,
    )

    db.session.add(user)
    db.session.commit()

    return jsonify({
        "message": "User registered successfully",
        "user": serialize_user(user),
    }), 201


@auth.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"message": "Email and password are required"}), 400

    user = User.query.filter_by(email=email).first()

    if not user or not check_password_hash(user.password, password):
        return jsonify({
            "message": "Invalid email or password"
        }), 401

    token = create_access_token(identity=str(user.id))

    return jsonify({
        "message": "Login successful",
        "token": token,
        "user": serialize_user(user),
    }), 200


@auth.route("/profile", methods=["GET"])
@jwt_required()
def profile():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user:
        return jsonify({"message": "User not found"}), 404

    user_posts = Post.query.filter_by(user_id=user.id).all()
    published_count = sum(1 for p in user_posts if p.is_published)
    drafts_count = sum(1 for p in user_posts if not p.is_published)
    total_views = sum(p.views or 0 for p in user_posts)
    total_likes = (
        db.session.query(PostLike)
        .join(Post, PostLike.post_id == Post.id)
        .filter(Post.user_id == user.id)
        .count()
    )
    bookmarks_count = Bookmark.query.filter_by(user_id=user.id).count()

    data = serialize_user(user)
    data["stats"] = {
        "published_posts": published_count,
        "draft_posts": drafts_count,
        "total_views": total_views,
        "total_likes": total_likes,
        "bookmarks_count": bookmarks_count,
    }
    return jsonify(data), 200


@auth.route("/profile", methods=["PUT"])
@jwt_required()
def update_profile():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user:
        return jsonify({"message": "User not found"}), 404

    data = request.get_json(silent=True) or {}

    if "name" in data:
        name = (data.get("name") or "").strip()
        if len(name) < 2 or len(name) > 100:
            return jsonify({"message": "Name must be between 2 and 100 characters"}), 400
        user.name = name

    if "bio" in data:
        user.bio = (data.get("bio") or "").strip()[:500]

    if "avatar_color" in data:
        color = (data.get("avatar_color") or "").strip()
        if re.match(r"^#[0-9a-fA-F]{6}$", color):
            user.avatar_color = color

    db.session.commit()

    return jsonify({
        "message": "Profile updated successfully",
        "user": serialize_user(user),
    }), 200


@auth.route("/users/<int:user_id>", methods=["GET"])
def public_profile(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"message": "Author not found"}), 404

    published_posts = (
        Post.query.filter_by(user_id=user.id, is_published=True)
        .order_by(Post.created_at.desc(), Post.id.desc())
        .all()
    )
    total_likes = (
        db.session.query(PostLike)
        .join(Post, PostLike.post_id == Post.id)
        .filter(Post.user_id == user.id, Post.is_published.is_(True))
        .count()
    )

    from posts import serialize_post

    return jsonify({
        "user": {
            "id": user.id,
            "name": user.name,
            "bio": user.bio or "",
            "avatar_color": user.avatar_color or "#2563eb",
            "created_at": user.created_at.isoformat() if user.created_at else None,
        },
        "stats": {
            "published_posts": len(published_posts),
            "total_likes": total_likes,
            "total_views": sum(p.views or 0 for p in published_posts),
        },
        "posts": [serialize_post(p) for p in published_posts],
    }), 200
