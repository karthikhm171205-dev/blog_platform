# InkFlow — Full-Stack Blog Platform

A full-stack community publishing and blogging platform built with **Flask**, **SQLAlchemy**, **MySQL**, **JWT Authentication**, and **React (Vite)**.

## Features

- **JWT Authentication & Author Profiles**
  - User registration and login with hashed passwords and validation
  - Custom author bio and avatar color picker
  - Public author profile pages (`/author/:id`) displaying author stats and published stories
- **Markdown Writing Studio**
  - Write, Split-Pane, and Live Preview modes
  - Quick Markdown formatting toolbar (headings, bold, italic, quotes, inline code, fenced code blocks, lists, links)
  - Live word count and estimated reading time
  - Drafts vs. Published workflow, plus full Edit and Delete support
- **Reader Experience & Discovery**
  - Full-text search across titles, content, tags, categories, and authors
  - Category pills, clickable tag filters, and sorting (`Latest`, `Most Liked`, `Most Viewed`)
  - Reading progress bar, automatic Table of Contents for structured articles, and syntax-friendly code blocks with one-click copy
  - Light & Dark theme toggle persisted in `localStorage`
- **Engagement & Personal Studio**
  - Like / unlike articles with live counters
  - Bookmark articles to a personal Reading List (`/bookmarks`)
  - Full Comment CRUD (create, inline edit, and delete for comment authors)
  - Author Dashboard (`/dashboard`) with analytics (published count, drafts, total views, likes, bookmarks)

## Project Structure

```text
blog-platform/
├── backend/
│   ├── app.py               # Flask app factory, health & DB endpoints
│   ├── auth.py              # Register, login, profile & public author routes
│   ├── posts.py             # Posts CRUD, drafts, search, likes & bookmarks
│   ├── comments.py          # Comment CRUD endpoints
│   ├── models.py            # User, Post, Comment, PostLike, Bookmark models
│   ├── extensions.py        # SQLAlchemy and JWTManager instances
│   ├── schema_utils.py      # Safe additive schema migration helper
│   ├── requirements.txt
│   ├── .env.example
│   └── tests/
│       └── test_api.py      # API test suite (unittest)
└── frontend/
    ├── index.html
    ├── package.json
    └── src/
        ├── App.jsx
        ├── App.css
        ├── context/         # AuthContext & ThemeContext
        ├── services/api.js  # Axios client with JWT interceptors
        ├── components/      # Navbar, PostCard, MarkdownRenderer, ProtectedRoute
        ├── pages/           # Home, CreatePost, PostDetails, Dashboard, Bookmarks, AuthorProfile, Login, Register
        └── utils/           # Date & avatar formatters
```

## Getting Started

### 1. Backend Setup

```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env   # Configure DATABASE_URL and JWT_SECRET_KEY
python app.py
```

The backend runs on `http://127.0.0.1:5000`.

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173`.

### 3. Running Backend Tests

```bash
cd backend
python -m unittest discover -s tests -v
```
