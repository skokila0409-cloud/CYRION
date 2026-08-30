"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { listStateWindows, type StateWindow } from "@/lib/api";
import { Activity, BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

export default function TrafficPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [windows, setWindows] = useState<StateWindow[]>([]);

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [user, loading, router]);

    useEffect(() => {
        if (!user) return;
        listStateWindows().then(setWindows).catch(() => { });
    }, [user]);

    if (loading || !user) return null;

    const flowRateData = windows.map(w => ({
        win: `W${w.window_index}`,
        bytes: Math.round(w.vector.mean_bytes || 0),
        packets: Math.round(w.vector.mean_packets || 0),
    }));

    const synData = windows.map(w => ({
        win: `W${w.window_index}`,
        syn: Math.round((w.vector.syn_ratio || 0) * 100),
    }));

    const labelCounts = windows.reduce((acc: Record<string, number>, w) => {
        acc[w.label] = (acc[w.label] || 0) + 1;
        return acc;
    }, {});
    const pieData = Object.entries(labelCounts).map(([name, value]) => ({ name, value }));
    const PIE_COLORS = ["#22C55E", "#EF4444", "#EAB308", "#22D3EE", "#F97316"];

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary flex items-center gap-3">
                        <Activity className="w-6 h-6 text-forecast" />
                        Traffic Overview
                    </h1>
                    <p className="text-text-secondary text-sm mt-1">{windows.length} state windows analyzed</p>
                </div>

                {windows.length === 0 && (
                    <div className="panel text-center py-10 text-text-muted">
                        <Activity className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No data yet — upload a dataset first.</p>
                    </div>
                )}

                {windows.length > 0 && (
                    <div className="space-y-6">
                        {/* Summary stats */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            {[
                                { label: "Avg Bytes/Flow", value: `${(windows.reduce((s, w) => s + (w.vector.mean_bytes || 0), 0) / windows.length).toFixed(0)}`, color: "text-forecast" },
                                { label: "Avg SYN Ratio", value: `${((windows.reduce((s, w) => s + (w.vector.syn_ratio || 0), 0) / windows.length) * 100).toFixed(1)}%`, color: "text-risk" },
                                { label: "Avg Dst Ports", value: `${(windows.reduce((s, w) => s + (w.vector.unique_dst_ports || 0), 0) / windows.length).toFixed(0)}`, color: "text-warn" },
                                { label: "Fwd/Bwd Ratio", value: `${(windows.reduce((s, w) => s + (w.vector.fwd_bwd_ratio || 1), 0) / windows.length).toFixed(2)}`, color: "text-safe" },
                            ].map(({ label, value, color }) => (
                                <div key={label} className="panel">
                                    <div className="text-xs text-text-muted mb-1">{label}</div>
                                    <div className={`text-xl font-bold font-mono ${color}`}>{value}</div>
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Flow Rate Chart */}
                            <div className="panel">
                                <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">Bytes per Window</h2>
                                <div className="h-48">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={flowRateData.slice(-12)} margin={{ left: -20, right: 5 }}>
                                            <XAxis dataKey="win" stroke="#475569" tick={{ fontSize: 10 }} />
                                            <YAxis stroke="#475569" tick={{ fontSize: 10 }} />
                                            <Tooltip contentStyle={{ backgroundColor: "#111827", border: "1px solid #1E293B", borderRadius: 8, fontSize: 11 }} />
                                            <Bar dataKey="bytes" fill="#22D3EE" radius={[2, 2, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* SYN Ratio trend */}
                            <div className="panel">
                                <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">SYN Flag Ratio % (per window)</h2>
                                <div className="h-48">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={synData.slice(-12)} margin={{ left: -20, right: 5 }}>
                                            <XAxis dataKey="win" stroke="#475569" tick={{ fontSize: 10 }} />
                                            <YAxis stroke="#475569" tick={{ fontSize: 10 }} domain={[0, 100]} tickFormatter={v => `${v}%`} />
                                            <Tooltip contentStyle={{ backgroundColor: "#111827", border: "1px solid #1E293B", borderRadius: 8, fontSize: 11 }} formatter={(v: any) => [`${v}%`, "SYN Ratio"]} />
                                            <Bar dataKey="syn" radius={[2, 2, 0, 0]}>
                                                {synData.slice(-12).map((entry, i) => (
                                                    <Cell key={i} fill={entry.syn > 50 ? "#EF4444" : entry.syn > 20 ? "#EAB308" : "#22C55E"} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>

                        {/* Window label distribution */}
                        <div className="panel">
                            <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">Traffic Label Distribution</h2>
                            <div className="flex flex-col sm:flex-row items-center gap-6">
                                <div className="h-48 w-full sm:w-48 shrink-0">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                                                {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                                            </Pie>
                                            <Tooltip contentStyle={{ backgroundColor: "#111827", border: "1px solid #1E293B", borderRadius: 8, fontSize: 11 }} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <div className="grid grid-cols-2 gap-2 w-full">
                                    {pieData.map(({ name, value }, i) => (
                                        <div key={name} className="flex items-center gap-2 text-xs">
                                            <div className="w-3 h-3 rounded" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                                            <span className="text-text-secondary capitalize">{name.replace(/_/g, " ")}</span>
                                            <span className="font-mono text-text-muted ml-auto">{value}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppShell>
    );
}
