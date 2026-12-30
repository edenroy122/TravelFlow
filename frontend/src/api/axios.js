import axios from "axios";
import { normalizeApiBaseUrl } from "../utils/apiBaseUrl";

const API_BASE_URL = normalizeApiBaseUrl(
    import.meta.env.VITE_API_BASE_URL || "http://localhost:3001/api"
);

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json"
    }
});

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("travelflow_token");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (
            error.response?.status === 401 &&
            !error.config?.url?.includes("/auth/login")
        ) {
            localStorage.removeItem("travelflow_token");
            localStorage.removeItem("travelflow_user");
            if (window.location.pathname !== "/login") {
                window.location.href = "/login";
            }
        }
        return Promise.reject(error);
    }
);

export const getFileUrl = (relativePath) => {
    if (!relativePath) return "";
    return `${API_BASE_URL}/files/${relativePath}`;
};

export default api;
