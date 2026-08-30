"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { listStateWindows, type StateWindow } from "@/lib/api";
import { Network, ArrowRight } from "lucide-react";

export default function StatePage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [windows, setWindows] = useState<StateWindow[]>([]);
    const [selected, setSelected] = useState<StateWindow | null>(null);

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [user, loading, router]);

    useEffect(() => {
        if (!user) return;
        listStateWindows().then(ws => {
            setWindows(ws);
            setSelected(ws[ws.length - 1] || null);
        });
    }, [user]);

    if (loading || !user) return null;

    const FEATURE_LABELS: Record<string, string> = {
        mean_bytes: "Mean Bytes/Flow",
        mean_packets: "Mean Packets/Flow",
        syn_ratio: "SYN Flag Ratio",
        unique_dst_ports: "Unique Dst Ports",
        mean_duration: "Mean Duration (s)",
        mean_iat: "Mean IAT (s)",
        fwd_bwd_ratio: "Fwd/Bwd Ratio",
        window_index: "Window Index",
    };

    const MAX_VALUES: Record<string, number> = {
        mean_bytes: 10000, mean_packets: 100, syn_ratio: 1, unique_dst_ports: 100,
        mean_duration: 5, mean_iat: 1, fwd_bwd_ratio: 10, window_index: 20,
    };

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary flex items-center gap-3">
                        <Network className="w-6 h-6 text-forecast" />
                        Network State
                    </h1>
                    <p className="text-text-secondary text-sm mt-1">Normalized state vector Sₜ per time window — the AI's view of the network.</p>
                </div>

                {windows.length === 0 && (
                    <div className="panel text-center py-10 text-text-muted">
                        <Network className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No state data — upload a dataset first.</p>
                    </div>
                )}

                {windows.length > 0 && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Window selector */}
                        <div className="panel lg:col-span-1">
                            <h2 className="text-xs font-semibold text-text-secondary mb-3 uppercase">State Windows</h2>
                            <div className="space-y-1 max-h-80 overflow-y-auto pr-1">
                                {windows.map(w => (
                                    <button
                                        key={w.state_id}
                                        onClick={() => setSelected(w)}
                                        className={`w-full text-left px-3 py-2.5 rounded-lg text-xs font-mono transition-all min-h-[44px] ${selected?.state_id === w.state_id
                                                ? "bg-forecast/10 border border-forecast/30 text-forecast"
                                                : "hover:bg-bg-elevated text-text-secondary"
                                            }`}
                                    >
                                        <div>W{w.window_index} · <span className="capitalize">{w.label.replace(/_/g, " ")}</span></div>
                                        <div className="text-text-muted text-[10px] mt-0.5">{new Date(w.window_start).toLocaleTimeString()}</div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* State vector visualization */}
                        <div className="panel lg:col-span-2">
                            {selected ? (
                                <>
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <h2 className="text-sm font-semibold text-text-primary">Window {selected.window_index} — State Vector</h2>
                                            <div className={`text-xs font-mono mt-0.5 ${selected.label === "reconnaissance" ? "text-risk" :
                                                    selected.label === "lateral_movement" ? "text-warn" : "text-safe"
                                                }`}>{selected.label.replace(/_/g, " ").toUpperCase()}</div>
                                        </div>
                                        <div className="text-xs text-text-muted font-mono">{new Date(selected.window_start).toLocaleString()}</div>
                                    </div>

                                    <div className="space-y-3">
                                        {Object.entries(selected.vector).filter(([k]) => k !== "window_index").map(([key, val]) => {
                                            const max = MAX_VALUES[key] || 1;
                                            const pct = Math.min((Number(val) / max) * 100, 100);
                                            const label = FEATURE_LABELS[key] || key;
                                            const isRisky = (key === "syn_ratio" && Number(val) > 0.4) || (key === "unique_dst_ports" && Number(val) > 20);
                                            return (
                                                <div key={key}>
                                                    <div className="flex justify-between items-center mb-1">
                                                        <span className="text-xs text-text-secondary">{label}</span>
                                                        <span className={`text-xs font-mono ${isRisky ? "text-risk" : "text-text-muted"}`}>
                                                            {typeof val === "number" ? val.toFixed(3) : val}
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 bg-bg rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full transition-all duration-500 ${isRisky ? "bg-risk" : "bg-forecast"}`}
                                                            style={{ width: `${Math.max(pct, 1)}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Navigate to forecast */}
                                    <button
                                        onClick={() => router.push("/forecast")}
                                        className="mt-4 flex items-center gap-2 text-xs text-forecast hover:underline"
                                    >
                                        Run forecast from this state <ArrowRight className="w-3 h-3" />
                                    </button>
                                </>
                            ) : (
                                <div className="text-center py-10 text-text-muted">Select a window</div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </AppShell>
    );
}
