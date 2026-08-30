"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Radar, Lock, User, AlertCircle, Eye, EyeOff } from "lucide-react";

export default function LoginPage() {
    const { login } = useAuth();
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPw, setShowPw] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            await login(username, password);
            router.push("/");
        } catch (err: any) {
            setError(err.message || "Login failed");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-bg grid-bg scan-overlay flex items-center justify-center p-4">
            <div className="w-full max-w-md animate-fade-in">
                {/* Logo */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-forecast/10 border border-forecast/30 mb-4 animate-glow-cyan">
                        <Radar className="w-8 h-8 text-forecast" />
                    </div>
                    <h1 className="text-3xl font-bold tracking-widest text-text-primary">CYRION</h1>
                    <p className="text-text-secondary text-sm mt-1 font-mono">Predictive Network Security Testing Console</p>
                    <p className="text-text-muted text-xs mt-2">See the attack before it happens.</p>
                </div>

                {/* Login Card */}
                <div className="panel border-border shadow-panel">
                    <h2 className="text-lg font-semibold text-text-primary mb-6">Analyst Authentication</h2>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1.5" htmlFor="username">
                                USERNAME
                            </label>
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                                <input
                                    id="username"
                                    type="text"
                                    value={username}
                                    onChange={e => setUsername(e.target.value)}
                                    placeholder="admin"
                                    required
                                    autoComplete="username"
                                    className="w-full pl-10 pr-4 py-3 bg-bg border border-border rounded-lg text-text-primary placeholder-text-muted font-mono text-sm focus:outline-none focus:border-forecast focus:ring-1 focus:ring-forecast/20 transition-colors min-h-[44px]"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1.5" htmlFor="password">
                                PASSWORD
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                                <input
                                    id="password"
                                    type={showPw ? "text" : "password"}
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    required
                                    autoComplete="current-password"
                                    className="w-full pl-10 pr-10 py-3 bg-bg border border-border rounded-lg text-text-primary placeholder-text-muted font-mono text-sm focus:outline-none focus:border-forecast focus:ring-1 focus:ring-forecast/20 transition-colors min-h-[44px]"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPw(v => !v)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary"
                                >
                                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div className="flex items-center gap-2 p-3 bg-risk/10 border border-risk/30 rounded-lg text-risk text-sm">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 bg-forecast/10 border border-forecast/40 text-forecast font-semibold rounded-lg hover:bg-forecast/20 hover:border-forecast transition-all focus:outline-none focus:ring-2 focus:ring-forecast/30 disabled:opacity-50 min-h-[44px]"
                        >
                            {loading ? "Authenticating…" : "Authenticate →"}
                        </button>
                    </form>

                    {/* Quick credentials hint */}
                    <div className="mt-4 p-3 bg-bg rounded-lg border border-border text-xs text-text-muted font-mono space-y-1">
                        <div className="text-text-secondary mb-1">Demo credentials:</div>
                        <div>admin / admin123 <span className="text-forecast">[Administrator]</span></div>
                        <div>analyst / analyst123 <span className="text-warn">[Analyst]</span></div>
                        <div>viewer / viewer123 <span className="text-text-secondary">[Viewer]</span></div>
                    </div>
                </div>

                <p className="text-center text-xs text-text-muted mt-6">
                    CYRION runs fully offline. No data leaves this machine.
                </p>
            </div>
        </div>
    );
}
