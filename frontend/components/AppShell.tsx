"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    LayoutDashboard, Upload, Activity, Network, Brain, TrendingUp,
    Shield, Lightbulb, CheckSquare, ScrollText, LogOut, Radar
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const NAV_ITEMS = [
    { href: "/", label: "Command Center", icon: LayoutDashboard },
    { href: "/ingest", label: "Data Ingestion", icon: Upload },
    { href: "/traffic", label: "Traffic Overview", icon: Activity },
    { href: "/state", label: "Network State", icon: Network },
    { href: "/simulation", label: "Simulation", icon: Brain },
    { href: "/forecast", label: "Forecast", icon: TrendingUp },
    { href: "/attack-stage", label: "Attack Stage", icon: Shield },
    { href: "/explain", label: "Explainability", icon: Lightbulb },
    { href: "/decisions", label: "Decision Support", icon: CheckSquare },
    { href: "/audit", label: "Audit Log", icon: ScrollText },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { user, logout } = useAuth();

    return (
        <div className="flex flex-col lg:flex-row min-h-screen">
            {/* Desktop: Left Nav Rail */}
            <aside className="hidden lg:flex flex-col w-64 xl:w-72 bg-bg-panel border-r border-border shrink-0">
                {/* Logo */}
                <div className="flex items-center gap-3 px-5 py-5 border-b border-border">
                    <Radar className="w-7 h-7 text-forecast shrink-0" />
                    <div>
                        <div className="text-lg font-bold tracking-wider text-text-primary">CYRION</div>
                        <div className="text-xs text-text-muted font-mono">v1.0.0 · OFFLINE</div>
                    </div>
                </div>

                {/* Nav Items */}
                <nav className="flex-1 py-4 space-y-0.5 overflow-y-auto px-2">
                    {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                        const active = pathname === href;
                        return (
                            <Link
                                key={href}
                                href={href}
                                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all min-h-[44px] ${active
                                        ? "bg-forecast/10 text-forecast border border-forecast/20"
                                        : "text-text-secondary hover:bg-bg-elevated hover:text-text-primary"
                                    }`}
                            >
                                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-forecast" : ""}`} />
                                <span>{label}</span>
                                {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-forecast" />}
                            </Link>
                        );
                    })}
                </nav>

                {/* User section */}
                {user && (
                    <div className="border-t border-border p-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="text-sm font-medium text-text-primary">{user.username}</div>
                                <div className="text-xs text-text-muted font-mono">{user.role}</div>
                            </div>
                            <button
                                onClick={logout}
                                title="Logout"
                                className="p-2 rounded-lg text-text-muted hover:text-risk hover:bg-risk/10 transition-colors"
                            >
                                <LogOut className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                )}
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-h-screen lg:min-h-0 overflow-hidden">
                {/* Mobile Header */}
                <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-bg-panel border-b border-border">
                    <div className="flex items-center gap-2">
                        <Radar className="w-5 h-5 text-forecast" />
                        <span className="font-bold text-text-primary tracking-wider">CYRION</span>
                    </div>
                    {user && (
                        <button
                            onClick={logout}
                            className="px-3 py-1.5 text-xs text-text-muted border border-border rounded-lg"
                        >
                            Logout
                        </button>
                    )}
                </header>

                {/* Page content */}
                <main className="flex-1 overflow-y-auto p-4 lg:p-6 pb-20 lg:pb-6">
                    {children}
                </main>
            </div>

            {/* Mobile: Bottom Tab Bar */}
            <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-bg-panel border-t border-border z-50">
                <div className="flex overflow-x-auto">
                    {NAV_ITEMS.slice(0, 6).map(({ href, label, icon: Icon }) => {
                        const active = pathname === href;
                        return (
                            <Link
                                key={href}
                                href={href}
                                className={`flex flex-col items-center gap-0.5 flex-1 min-w-[60px] py-2 px-1 text-xs font-medium transition-colors min-h-[56px] justify-center ${active ? "text-forecast" : "text-text-muted"
                                    }`}
                            >
                                <Icon className="w-5 h-5" />
                                <span className="text-[10px] leading-tight text-center truncate">{label}</span>
                            </Link>
                        );
                    })}
                </div>
            </nav>
        </div>
    );
}
