import axios from "axios";

const API = axios.create({
    baseURL:
        import.meta.env.VITE_API_URL ||
        (import.meta.env.PROD ? "/api" : "http://127.0.0.1:5000/api"),
});

API.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

API.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        if ((status === 401 || status === 422) && localStorage.getItem("token")) {
            const url = error.config?.url || "";
            if (!url.includes("/auth/login") && !url.includes("/auth/register")) {
                window.dispatchEvent(new CustomEvent("auth:expired"));
            }
        }
        return Promise.reject(error);
    }
);

export default API;
