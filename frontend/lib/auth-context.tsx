"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import { login as apiLogin, logout as apiLogout, getMe } from "@/lib/api";

interface User { user_id: string; username: string; role: string; }
interface AuthCtx {
    user: User | null;
    loading: boolean;
    login: (username: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx>({
    user: null, loading: true,
    login: async () => { }, logout: async () => { },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const token = localStorage.getItem("cyrion_token");
        if (token) {
            getMe().then(setUser).catch(() => {
                localStorage.removeItem("cyrion_token");
            }).finally(() => setLoading(false));
        } else {
            setLoading(false);
        }
    }, []);

    async function login(username: string, password: string) {
        const data = await apiLogin(username, password);
        localStorage.setItem("cyrion_token", data.access_token);
        setUser({ user_id: data.user_id, username: data.username, role: data.role });
    }

    async function logout() {
        try { await apiLogout(); } catch { }
        localStorage.removeItem("cyrion_token");
        setUser(null);
        window.location.href = "/login";
    }

    return (
        <AuthContext.Provider value={{ user, loading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() { return useContext(AuthContext); }
