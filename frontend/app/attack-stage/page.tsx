"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { listForecasts, getMitreMapping, type MitreHit } from "@/lib/api";
import { Shield } from "lucide-react";

const STAGES = [
    { key: "Reconnaissance", short: "Recon", color: "text-warn", bg: "bg-warn/10 border-warn/30" },
    { key: "Initial Access", short: "Initial", color: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/30" },
    { key: "Lateral Movement", short: "Lateral", color: "text-risk", bg: "bg-risk/10 border-risk/30" },
    { key: "Command and Control", short: "C2", color: "text-pink-400", bg: "bg-pink-500/10 border-pink-500/30" },
    { key: "Exfiltration", short: "Exfil", color: "text-red-600", bg: "bg-red-900/20 border-red-600/30" },
];

export default function AttackStagePage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [forecasts, setForecasts] = useState<any[]>([]);
    const [selected, setSelected] = useState<string>("");
    const [mitre, setMitre] = useState<MitreHit[]>([]);
    const [activeStages, setActiveStages] = useState<string[]>([]);

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [user, loading, router]);

    useEffect(() => {
        if (!user) return;
        listForecasts().then(fs => {
            setForecasts(fs);
            if (fs.length) setSelected(fs[0].forecast_id);
        });
    }, [user]);

    useEffect(() => {
        if (!selected) return;
        getMitreMapping(selected).then(m => {
            setMitre(m);
            setActiveStages(m.map(x => x.tactic));
        });
    }, [selected]);

    if (loading || !user) return null;

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary flex items-center gap-3">
                        <Shield className="w-6 h-6 text-forecast" />
                        Attack Stage
                    </h1>
                    <p className="text-text-secondary text-sm mt-1">MITRE ATT&amp;CK stage mapping for the predicted attack trajectory.</p>
                </div>

                {forecasts.length === 0 && (
                    <div className="panel text-center py-10 text-text-muted">
                        <Shield className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No forecasts yet.</p>
                        <button onClick={() => router.push("/forecast")} className="mt-3 text-xs text-forecast hover:underline">Run Forecast →</button>
                    </div>
                )}

                {forecasts.length > 0 && (
                    <>
                        <div className="panel">
                            <label className="block text-xs font-medium text-text-secondary mb-2">SELECT FORECAST</label>
                            <select
                                value={selected}
                                onChange={e => setSelected(e.target.value)}
                                className="bg-bg border border-border text-text-primary text-sm rounded-lg px-3 py-2.5 font-mono w-full min-h-[44px]"
                            >
                                {forecasts.map(f => (
                                    <option key={f.forecast_id} value={f.forecast_id}>
                                        {new Date(f.created_at).toLocaleString()} — {(f.probability * 100).toFixed(1)}%
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* MITRE Stage Rail */}
                        <div className="panel">
                            <h2 className="text-sm font-semibold text-text-secondary mb-6 uppercase tracking-wide">MITRE ATT&amp;CK Stage Rail</h2>
                            {/* Desktop: horizontal */}
                            <div className="hidden sm:flex items-center gap-0">
                                {STAGES.map((stage, i) => {
                                    const isActive = activeStages.some(s =>
                                        s.toLowerCase().includes(stage.short.toLowerCase()) ||
                                        stage.key.toLowerCase().includes(s.toLowerCase())
                                    );
                                    return (
                                        <div key={stage.key} className="flex items-center flex-1">
                                            <div className={`flex-1 flex flex-col items-center p-3 rounded-lg border text-center transition-all ${isActive ? `${stage.bg} ${stage.color} shadow-lg` : "bg-bg border-border text-text-muted"
                                                }`}>
                                                {isActive && <div className="w-2 h-2 rounded-full mb-1" style={{ backgroundColor: "currentColor" }} />}
                                                <div className="text-xs font-semibold font-mono">{stage.short}</div>
                                                <div className="text-[10px] leading-tight mt-0.5">{stage.key}</div>
                                            </div>
                                            {i < STAGES.length - 1 && (
                                                <div className={`h-0.5 w-4 shrink-0 ${isActive ? "bg-risk" : "bg-border"}`} />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Mobile: vertical */}
                            <div className="sm:hidden space-y-2">
                                {STAGES.map(stage => {
                                    const isActive = activeStages.some(s =>
                                        s.toLowerCase().includes(stage.short.toLowerCase()) ||
                                        stage.key.toLowerCase().includes(s.toLowerCase())
                                    );
                                    return (
                                        <div key={stage.key} className={`flex items-center gap-3 p-3 rounded-lg border ${isActive ? `${stage.bg} ${stage.color}` : "bg-bg border-border text-text-muted"
                                            }`}>
                                            {isActive && <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: "currentColor" }} />}
                                            {!isActive && <div className="w-2.5 h-2.5 rounded-full border border-current shrink-0 opacity-30" />}
                                            <span className="text-sm font-mono">{stage.key}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* MITRE Details */}
                        {mitre.length > 0 && (
                            <div className="panel">
                                <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">Mapped Techniques</h2>
                                <div className="space-y-3">
                                    {mitre.map((m, i) => (
                                        <div key={i} className={`rounded-lg p-4 border ${m.technique_id === "UNKNOWN" ? "bg-warn/5 border-warn/20" : "bg-risk/5 border-risk/20"}`}>
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                                                <div className="flex items-center gap-2">
                                                    <span className={`font-mono font-bold text-sm ${m.technique_id === "UNKNOWN" ? "text-warn" : "text-risk"}`}>{m.technique_id}</span>
                                                    <span className="text-text-secondary text-sm">{m.name}</span>
                                                </div>
                                                <span className="text-xs text-text-muted border border-border px-2 py-0.5 rounded font-mono">{m.tactic}</span>
                                            </div>
                                            <p className="text-xs text-text-muted">{m.evidence}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </AppShell>
    );
}
