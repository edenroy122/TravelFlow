import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { loginApi, logoutApi, getMyProfileApi } from "../api/authApi";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        try {
            const saved = localStorage.getItem("travelflow_user");
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });
    const [loading, setLoading] = useState(true);

    const refreshProfile = useCallback(async () => {
        const token = localStorage.getItem("travelflow_token");
        if (!token) {
            setUser(null);
            setLoading(false);
            return;
        }
        try {
            const res = await getMyProfileApi();
            setUser(res.data.user);
            localStorage.setItem("travelflow_user", JSON.stringify(res.data.user));
        } catch {
            localStorage.removeItem("travelflow_token");
            localStorage.removeItem("travelflow_user");
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refreshProfile();
    }, [refreshProfile]);

    const login = async (email, password) => {
        const res = await loginApi({ email, password });
        const { token, user: loggedUser } = res.data;
        localStorage.setItem("travelflow_token", token);
        localStorage.setItem("travelflow_user", JSON.stringify(loggedUser));
        setUser(loggedUser);
        return loggedUser;
    };

    const logout = async () => {
        try {
            await logoutApi();
        } catch {
            // ignore network error on logout
        } finally {
            localStorage.removeItem("travelflow_token");
            localStorage.removeItem("travelflow_user");
            setUser(null);
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, logout, refreshProfile }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
