from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from extensions import db
from models import Comment, Post

comments = Blueprint("comments", __name__)


def serialize_comment(comment):
    commenter = comment.commenter
    return {
        "id": comment.id,
        "content": comment.content,
        "user_id": comment.user_id,
        "post_id": comment.post_id,
        "user_name": commenter.name if commenter else "Unknown",
        "user_avatar_color": (commenter.avatar_color if commenter else None) or "#2563eb",
        "created_at": comment.created_at.isoformat() if comment.created_at else None,
        "updated_at": comment.updated_at.isoformat() if comment.updated_at else None,
    }


@comments.route("/<int:post_id>", methods=["POST"])
@jwt_required()
def add_comment(post_id):
    user_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}

    content = (data.get("content") or "").strip()

    if not content:
        return jsonify({"message": "Comment content is required"}), 400

    post = db.session.get(Post, post_id)

    if not post or (not post.is_published and post.user_id != user_id):
        return jsonify({"message": "Post not found"}), 404

    comment = Comment(
        content=content,
        user_id=user_id,
        post_id=post_id
    )

    db.session.add(comment)
    db.session.commit()

    return jsonify({
        "message": "Comment added successfully",
        "comment": serialize_comment(comment)
    }), 201


@comments.route("/<int:post_id>", methods=["GET"])
def get_comments(post_id):
    post = db.session.get(Post, post_id)

    if not post:
        return jsonify({"message": "Post not found"}), 404

    comments_list = Comment.query.filter_by(
        post_id=post_id
    ).order_by(Comment.created_at.desc(), Comment.id.desc()).all()

    return jsonify([serialize_comment(c) for c in comments_list]), 200


@comments.route("/comment/<int:comment_id>", methods=["PUT"])
@jwt_required()
def update_comment(comment_id):
    user_id = int(get_jwt_identity())

    comment = db.session.get(Comment, comment_id)

    if not comment:
        return jsonify({"message": "Comment not found"}), 404

    if comment.user_id != user_id:
        return jsonify({"message": "Unauthorized"}), 403

    data = request.get_json(silent=True) or {}
    content = (data.get("content") or "").strip()

    if not content:
        return jsonify({"message": "Comment content is required"}), 400

    comment.content = content
    db.session.commit()

    return jsonify({
        "message": "Comment updated successfully",
        "comment": serialize_comment(comment),
    }), 200


@comments.route("/comment/<int:comment_id>", methods=["DELETE"])
@jwt_required()
def delete_comment(comment_id):
    user_id = int(get_jwt_identity())

    comment = db.session.get(Comment, comment_id)

    if not comment:
        return jsonify({"message": "Comment not found"}), 404

    if comment.user_id != user_id:
        return jsonify({"message": "Unauthorized"}), 403

    db.session.delete(comment)
    db.session.commit()

    return jsonify({
        "message": "Comment deleted successfully"
    }), 200
