import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/useAuth";

function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useAuth();

    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const redirectTo = location.state?.from || "/";

    const handleChange = (e) => {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSubmitting(true);

        try {
            const response = await API.post("/auth/login", formData);
            login(response.data.token, response.data.user);
            navigate(redirectTo, { replace: true });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    "Login failed. Please check your credentials."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="form-container auth-card">
            <h1>Welcome Back</h1>
            <p className="form-subtitle">
                Sign in to publish stories, save bookmarks, and join discussions.
            </p>

            <form onSubmit={handleSubmit}>
                <label className="field-label">
                    Email
                    <input
                        type="email"
                        name="email"
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={handleChange}
                        required
                    />
                </label>

                <label className="field-label">
                    Password
                    <div className="password-input-wrap">
                        <input
                            type={showPassword ? "text" : "password"}
                            name="password"
                            placeholder="Enter your password"
                            value={formData.password}
                            onChange={handleChange}
                            required
                        />
                        <button
                            type="button"
                            className="toggle-password-btn"
                            onClick={() => setShowPassword((prev) => !prev)}
                        >
                            {showPassword ? "Hide" : "Show"}
                        </button>
                    </div>
                </label>

                <button type="submit" className="btn-primary" disabled={submitting}>
                    {submitting ? "Signing in..." : "Login"}
                </button>
            </form>

            {error && <p className="feedback error">{error}</p>}

            <p className="form-footer-text">
                Don&apos;t have an account? <Link to="/register">Create one</Link>
            </p>
        </div>
    );
}

export default Login;
