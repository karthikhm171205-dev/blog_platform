import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../services/api";

function Register() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        bio: "",
    });
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const handleChange = (e) => {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");
        setError("");
        setSubmitting(true);

        try {
            const response = await API.post("/auth/register", formData);
            setMessage(response.data.message);
            setTimeout(() => {
                navigate("/login");
            }, 1200);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    "Registration failed. Please try again."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="form-container auth-card">
            <h1>Create Account</h1>
            <p className="form-subtitle">
                Start writing Markdown stories and building your audience.
            </p>

            <form onSubmit={handleSubmit}>
                <label className="field-label">
                    Full Name
                    <input
                        type="text"
                        name="name"
                        placeholder="Jane Doe"
                        value={formData.name}
                        onChange={handleChange}
                        minLength={2}
                        required
                    />
                </label>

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
                            placeholder="At least 6 characters"
                            value={formData.password}
                            onChange={handleChange}
                            minLength={6}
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

                <label className="field-label">
                    Short Bio (optional)
                    <input
                        type="text"
                        name="bio"
                        placeholder="Developer, writer, curious mind..."
                        value={formData.bio}
                        onChange={handleChange}
                        maxLength={240}
                    />
                </label>

                <button type="submit" className="btn-primary" disabled={submitting}>
                    {submitting ? "Creating account..." : "Create Account"}
                </button>
            </form>

            {message && <p className="feedback success">{message}</p>}
            {error && <p className="feedback error">{error}</p>}

            <p className="form-footer-text">
                Already have an account? <Link to="/login">Login</Link>
            </p>
        </div>
    );
}

export default Register;
