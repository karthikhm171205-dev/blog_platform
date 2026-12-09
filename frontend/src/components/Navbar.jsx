import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import { getInitials } from "../utils/formatters";

function Navbar() {
    const navigate = useNavigate();
    const { isAuthenticated, user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const [menuOpen, setMenuOpen] = useState(false);

    const handleLogout = () => {
        logout();
        setMenuOpen(false);
        navigate("/login");
    };

    const closeMenu = () => setMenuOpen(false);

    return (
        <header className="navbar-wrapper">
            <nav className="navbar">
                <Link to="/" className="brand" onClick={closeMenu}>
                    <span className="brand-mark" aria-hidden="true">
                        ✍
                    </span>
                    <span className="brand-text">InkFlow</span>
                </Link>

                <button
                    type="button"
                    className="mobile-menu-btn"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    aria-label="Toggle navigation menu"
                    aria-expanded={menuOpen}
                >
                    {menuOpen ? "✕" : "☰"}
                </button>

                <div className={`nav-links ${menuOpen ? "open" : ""}`}>
                    <NavLink to="/" end onClick={closeMenu}>
                        Explore
                    </NavLink>

                    {isAuthenticated ? (
                        <>
                            <NavLink to="/create" onClick={closeMenu}>
                                Write
                            </NavLink>
                            <NavLink to="/bookmarks" onClick={closeMenu}>
                                Bookmarks
                            </NavLink>
                            <NavLink to="/dashboard" onClick={closeMenu}>
                                Dashboard
                            </NavLink>
                        </>
                    ) : null}

                    <button
                        type="button"
                        className="theme-toggle-btn"
                        onClick={toggleTheme}
                        title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                        aria-label="Toggle theme"
                    >
                        {theme === "dark" ? "☀ Light" : "🌙 Dark"}
                    </button>

                    {isAuthenticated ? (
                        <div className="nav-user-group">
                            <Link
                                to="/dashboard"
                                className="nav-avatar-pill"
                                onClick={closeMenu}
                            >
                                <span
                                    className="avatar-circle sm"
                                    style={{
                                        backgroundColor:
                                            user?.avatar_color || "#2563eb",
                                    }}
                                >
                                    {getInitials(user?.name)}
                                </span>
                                <span className="nav-user-name">
                                    {user?.name || "Account"}
                                </span>
                            </Link>
                            <button
                                type="button"
                                className="btn-logout"
                                onClick={handleLogout}
                            >
                                Logout
                            </button>
                        </div>
                    ) : (
                        <div className="nav-auth-group">
                            <Link
                                to="/login"
                                className="nav-link-secondary"
                                onClick={closeMenu}
                            >
                                Login
                            </Link>
                            <Link
                                to="/register"
                                className="nav-cta-btn"
                                onClick={closeMenu}
                            >
                                Get Started
                            </Link>
                        </div>
                    )}
                </div>
            </nav>
        </header>
    );
}

export default Navbar;
