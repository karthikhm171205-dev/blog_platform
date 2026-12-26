from flask import Flask, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
import os

from extensions import db, jwt
from schema_utils import ensure_schema_columns


def _resolve_database_url():
    url = os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL")
    if url:
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql://", 1)
        return url
    if os.getenv("VERCEL"):
        return "sqlite:////tmp/blog_platform.db"
    return "sqlite:///blog_platform.db"


def create_app(test_config=None):
    load_dotenv()

    flask_app = Flask(__name__)

    flask_app.config["SQLALCHEMY_DATABASE_URI"] = _resolve_database_url()
    flask_app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    if not flask_app.config["SQLALCHEMY_DATABASE_URI"].startswith("sqlite"):
        flask_app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {
            "pool_pre_ping": True,
            "pool_recycle": 300,
        }
    flask_app.config["JWT_SECRET_KEY"] = os.getenv(
        "JWT_SECRET_KEY",
        "dev-secret-key-change-in-production",
    )

    if test_config:
        flask_app.config.update(test_config)

    db.init_app(flask_app)
    jwt.init_app(flask_app)
    CORS(flask_app)

    @flask_app.route("/")
    def home():
        return "Blog Platform Backend is Running!"

    @flask_app.route("/api/health")
    def health():
        return jsonify({"status": "ok"}), 200

    @flask_app.route("/api/test-db")
    def test_db():
        try:
            db.session.execute(db.text("SELECT 1"))
            return {"message": "Database Connected Successfully!"}
        except Exception as e:
            return {"error": str(e)}, 500

    from auth import auth
    from posts import posts
    from comments import comments

    flask_app.register_blueprint(auth, url_prefix="/api/auth")
    flask_app.register_blueprint(posts, url_prefix="/api/posts")
    flask_app.register_blueprint(comments, url_prefix="/api/comments")

    with flask_app.app_context():
        db.create_all()
        ensure_schema_columns(db)

    return flask_app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True, port=5000)
