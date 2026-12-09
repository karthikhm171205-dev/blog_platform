import os
import sys
import unittest

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test-jwt-secret-key-with-plenty-of-length-32"

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app  # noqa: E402
from extensions import db  # noqa: E402


class BlogPlatformAPITestCase(unittest.TestCase):
    def setUp(self):
        self.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
                "JWT_SECRET_KEY": "test-jwt-secret-key-with-plenty-of-length-32",
            }
        )
        self.client = self.app.test_client()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()

    def _register_and_login(self, name, email, password="password123", bio=""):
        reg_res = self.client.post(
            "/api/auth/register",
            json={"name": name, "email": email, "password": password, "bio": bio},
        )
        self.assertEqual(reg_res.status_code, 201)

        login_res = self.client.post(
            "/api/auth/login",
            json={"email": email, "password": password},
        )
        self.assertEqual(login_res.status_code, 200)
        data = login_res.get_json()
        return data["token"], data["user"]

    def _auth_header(self, token):
        return {"Authorization": f"Bearer {token}"}

    def test_health_and_auth_validation(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["status"], "ok")

        bad_email = self.client.post(
            "/api/auth/register",
            json={"name": "Alice", "email": "not-an-email", "password": "password123"},
        )
        self.assertEqual(bad_email.status_code, 400)

        short_pw = self.client.post(
            "/api/auth/register",
            json={"name": "Alice", "email": "alice@example.com", "password": "123"},
        )
        self.assertEqual(short_pw.status_code, 400)

        token, user = self._register_and_login("Alice", "alice@example.com", bio="Tech writer")
        self.assertEqual(user["email"], "alice@example.com")

        dup = self.client.post(
            "/api/auth/register",
            json={"name": "Alice 2", "email": "ALICE@example.com", "password": "password123"},
        )
        self.assertEqual(dup.status_code, 409)

        prof = self.client.get("/api/auth/profile", headers=self._auth_header(token))
        self.assertEqual(prof.status_code, 200)
        self.assertEqual(prof.get_json()["bio"], "Tech writer")

        upd = self.client.put(
            "/api/auth/profile",
            headers=self._auth_header(token),
            json={"name": "Alice Updated", "bio": "Updated bio", "avatar_color": "#059669"},
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.get_json()["user"]["name"], "Alice Updated")
        self.assertEqual(upd.get_json()["user"]["avatar_color"], "#059669")

    def test_post_crud_drafts_search_and_permissions(self):
        alice_token, alice = self._register_and_login("Alice", "alice@example.com")
        bob_token, _ = self._register_and_login("Bob", "bob@example.com")

        # Create published post
        pub_res = self.client.post(
            "/api/posts/",
            headers=self._auth_header(alice_token),
            json={
                "title": "Building with Flask and React",
                "content": "# Heading\nThis is **Markdown** content with Python.",
                "category": "Engineering",
                "tags": ["flask", "react", "python"],
                "is_published": True,
            },
        )
        self.assertEqual(pub_res.status_code, 201)
        pub_post = pub_res.get_json()["post"]
        self.assertEqual(pub_post["category"], "Engineering")
        self.assertEqual(pub_post["tags"], ["flask", "react", "python"])
        self.assertEqual(pub_post["author"]["name"], "Alice")

        # Create draft post (should NOT appear in public feed)
        draft_res = self.client.post(
            "/api/posts/",
            headers=self._auth_header(alice_token),
            json={
                "title": "Secret Draft Post",
                "content": "Work in progress...",
                "is_published": False,
            },
        )
        self.assertEqual(draft_res.status_code, 201)
        draft_id = draft_res.get_json()["post"]["id"]

        # Public feed lists only published post
        feed = self.client.get("/api/posts/").get_json()
        self.assertEqual(len(feed), 1)
        self.assertEqual(feed[0]["id"], pub_post["id"])

        # Search and category filters
        search_hit = self.client.get("/api/posts/?q=Markdown&category=Engineering").get_json()
        self.assertEqual(len(search_hit), 1)
        search_miss = self.client.get("/api/posts/?q=NonExistentTopic").get_json()
        self.assertEqual(len(search_miss), 0)

        # Draft hidden from Bob, visible in Alice's /mine
        bob_draft = self.client.get(f"/api/posts/{draft_id}", headers=self._auth_header(bob_token))
        self.assertEqual(bob_draft.status_code, 404)

        mine = self.client.get("/api/posts/mine", headers=self._auth_header(alice_token)).get_json()
        self.assertEqual(len(mine), 2)

        # Bob cannot edit or delete Alice's post
        forbid_put = self.client.put(
            f"/api/posts/{pub_post['id']}",
            headers=self._auth_header(bob_token),
            json={"title": "Hacked"},
        )
        self.assertEqual(forbid_put.status_code, 403)

        forbid_del = self.client.delete(
            f"/api/posts/{pub_post['id']}",
            headers=self._auth_header(bob_token),
        )
        self.assertEqual(forbid_del.status_code, 403)

        # Alice can update and delete
        ok_put = self.client.put(
            f"/api/posts/{pub_post['id']}",
            headers=self._auth_header(alice_token),
            json={"title": "Building with Flask & React 19"},
        )
        self.assertEqual(ok_put.status_code, 200)
        self.assertEqual(ok_put.get_json()["post"]["title"], "Building with Flask & React 19")

        # Public author profile
        author_res = self.client.get(f"/api/auth/users/{alice['id']}")
        self.assertEqual(author_res.status_code, 200)
        self.assertEqual(len(author_res.get_json()["posts"]), 1)

        ok_del = self.client.delete(
            f"/api/posts/{draft_id}",
            headers=self._auth_header(alice_token),
        )
        self.assertEqual(ok_del.status_code, 200)

    def test_likes_bookmarks_and_comments_crud(self):
        alice_token, _ = self._register_and_login("Alice", "alice@example.com")
        bob_token, _ = self._register_and_login("Bob", "bob@example.com")

        post_id = self.client.post(
            "/api/posts/",
            headers=self._auth_header(alice_token),
            json={"title": "Interactive Features", "content": "Like, bookmark, comment!"},
        ).get_json()["post"]["id"]

        # Like toggle
        like_on = self.client.post(f"/api/posts/{post_id}/like", headers=self._auth_header(bob_token))
        self.assertEqual(like_on.status_code, 200)
        self.assertTrue(like_on.get_json()["liked"])
        self.assertEqual(like_on.get_json()["likes_count"], 1)

        like_off = self.client.post(f"/api/posts/{post_id}/like", headers=self._auth_header(bob_token))
        self.assertFalse(like_off.get_json()["liked"])
        self.assertEqual(like_off.get_json()["likes_count"], 0)

        # Bookmark toggle + listing
        bm_on = self.client.post(f"/api/posts/{post_id}/bookmark", headers=self._auth_header(bob_token))
        self.assertTrue(bm_on.get_json()["bookmarked"])

        bms = self.client.get("/api/posts/bookmarks", headers=self._auth_header(bob_token)).get_json()
        self.assertEqual(len(bms), 1)
        self.assertEqual(bms[0]["id"], post_id)

        # Comments CRUD
        c_res = self.client.post(
            f"/api/comments/{post_id}",
            headers=self._auth_header(bob_token),
            json={"content": "Great read!"},
        )
        self.assertEqual(c_res.status_code, 201)
        comment_id = c_res.get_json()["comment"]["id"]

        # Alice cannot edit Bob's comment
        forbid_c = self.client.put(
            f"/api/comments/comment/{comment_id}",
            headers=self._auth_header(alice_token),
            json={"content": "Tampered"},
        )
        self.assertEqual(forbid_c.status_code, 403)

        # Bob edits and deletes his comment
        edit_c = self.client.put(
            f"/api/comments/comment/{comment_id}",
            headers=self._auth_header(bob_token),
            json={"content": "Updated thoughtful comment!"},
        )
        self.assertEqual(edit_c.status_code, 200)
        self.assertEqual(edit_c.get_json()["comment"]["content"], "Updated thoughtful comment!")

        del_c = self.client.delete(
            f"/api/comments/comment/{comment_id}",
            headers=self._auth_header(bob_token),
        )
        self.assertEqual(del_c.status_code, 200)

        comments_list = self.client.get(f"/api/comments/{post_id}").get_json()
        self.assertEqual(comments_list, [])

    def test_legacy_schema_migration(self):
        import sqlite3
        import tempfile

        fd, db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        conn = sqlite3.connect(db_path)
        conn.execute(
            "CREATE TABLE users (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, email VARCHAR(120) NOT NULL UNIQUE, password VARCHAR(255) NOT NULL)"
        )
        conn.execute(
            "CREATE TABLE posts (id INTEGER PRIMARY KEY, title VARCHAR(200) NOT NULL, content TEXT NOT NULL, user_id INTEGER NOT NULL)"
        )
        conn.execute(
            "CREATE TABLE comments (id INTEGER PRIMARY KEY, content TEXT NOT NULL, user_id INTEGER NOT NULL, post_id INTEGER NOT NULL)"
        )
        conn.commit()
        conn.close()

        migrated_app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_path}",
                "JWT_SECRET_KEY": "test-jwt-secret-key-with-plenty-of-length-32",
            }
        )
        try:
            client = migrated_app.test_client()
            res = client.get("/api/posts/")
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.get_json(), [])
        finally:
            with migrated_app.app_context():
                db.session.remove()
                db.engine.dispose()
            if os.path.exists(db_path):
                os.remove(db_path)


if __name__ == "__main__":
    unittest.main()
