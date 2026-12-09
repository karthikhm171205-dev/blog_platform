import { BrowserRouter, Routes, Route } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Register from "./pages/Register";
import Login from "./pages/Login";
import CreatePost from "./pages/CreatePost";
import PostDetails from "./pages/PostDetails";
import Dashboard from "./pages/Dashboard";
import Bookmarks from "./pages/Bookmarks";
import AuthorProfile from "./pages/AuthorProfile";

function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <BrowserRouter>
                    <div className="app-shell">
                        <Navbar />
                        <main className="main-content">
                            <Routes>
                                <Route path="/" element={<Home />} />
                                <Route path="/login" element={<Login />} />
                                <Route path="/register" element={<Register />} />
                                <Route path="/post/:id" element={<PostDetails />} />
                                <Route path="/author/:id" element={<AuthorProfile />} />
                                <Route
                                    path="/create"
                                    element={
                                        <ProtectedRoute>
                                            <CreatePost />
                                        </ProtectedRoute>
                                    }
                                />
                                <Route
                                    path="/edit/:id"
                                    element={
                                        <ProtectedRoute>
                                            <CreatePost />
                                        </ProtectedRoute>
                                    }
                                />
                                <Route
                                    path="/dashboard"
                                    element={
                                        <ProtectedRoute>
                                            <Dashboard />
                                        </ProtectedRoute>
                                    }
                                />
                                <Route
                                    path="/bookmarks"
                                    element={
                                        <ProtectedRoute>
                                            <Bookmarks />
                                        </ProtectedRoute>
                                    }
                                />
                            </Routes>
                        </main>
                        <footer className="app-footer">
                            <span>InkFlow Blog Platform · Built with Flask, MySQL &amp; React</span>
                        </footer>
                    </div>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;
