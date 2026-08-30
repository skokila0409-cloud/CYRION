"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { getLatestState, runForecast, type ForecastResult, type StateWindow } from "@/lib/api";
import { TrendingUp, Play, Loader2, AlertTriangle, ChevronRight, Info } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart } from "recharts";

export default function ForecastPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [currentState, setCurrentState] = useState<StateWindow | null>(null);
    const [forecast, setForecast] = useState<ForecastResult | null>(null);
    const [running, setRunning] = useState(false);
    const [error, setError] = useState("");
    const [kSteps, setKSteps] = useState(5);

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [user, loading, router]);

    useEffect(() => {
        if (!user) return;
        getLatestState().then(setCurrentState).catch(() => { });
    }, [user]);

    if (loading || !user) return null;

    async function runSim() {
        if (!currentState) return;
        setRunning(true);
        setError("");
        try {
            const result = await runForecast(currentState.state_id, kSteps);
            setForecast(result);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setRunning(false);
        }
    }

    const chartData = forecast ? [
        { label: "NOW", probability: forecast.current_state.vector.syn_ratio ? Math.min(0.25, forecast.current_state.vector.syn_ratio + 0.05) : 0.1, type: "observed" },
        ...forecast.steps.map(s => ({ label: `+${s.k}W`, probability: s.probability, type: "forecast", stage: s.stage, confidence: s.confidence }))
    ] : [];

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-text-primary flex items-center gap-3">
                            <TrendingUp className="w-6 h-6 text-forecast" />
                            Threat Forecast
                        </h1>
                        <p className="text-text-secondary text-sm mt-1">K-step recursive rollout — Sₜ → Ŝₜ₊₁ → … → Ŝₜ₊ₖ</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <label className="text-xs text-text-muted">K steps:</label>
                        <select
                            value={kSteps}
                            onChange={e => setKSteps(Number(e.target.value))}
                            className="bg-bg-panel border border-border text-text-primary text-sm rounded-lg px-3 py-2 font-mono"
                        >
                            {[3, 5, 7, 10].map(k => <option key={k} value={k}>{k}</option>)}
                        </select>
                        <button
                            onClick={runSim}
                            disabled={running || !currentState}
                            className="flex items-center gap-2 px-4 py-2 bg-forecast/10 border border-forecast/40 text-forecast font-semibold rounded-lg hover:bg-forecast/20 transition-all disabled:opacity-50 min-h-[44px]"
                        >
                            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                            {running ? "Running…" : "Run Simulation"}
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="p-4 bg-risk/10 border border-risk/30 rounded-lg text-risk text-sm flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        {error}
                    </div>
                )}

                {!currentState && (
                    <div className="panel text-center py-10 text-text-muted">
                        <Info className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No state data found — upload a dataset first.</p>
                        <button onClick={() => router.push("/ingest")} className="mt-3 text-xs text-forecast hover:underline">Go to Data Ingestion →</button>
                    </div>
                )}

                {/* World State Simulator — Signature Component */}
                {(currentState || forecast) && (
                    <div className="panel">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wide">World State Simulator</h2>
                            <div className="flex items-center gap-4 text-xs font-mono">
                                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-safe/50 border border-safe/60" />OBSERVED</span>
                                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-forecast/20 border border-dashed border-forecast/60" />FORECAST</span>
                            </div>
                        </div>

                        <div className="flex gap-3 overflow-x-auto pb-2">
                            {/* Current state block — OBSERVED */}
                            {currentState && (
                                <StateBlock
                                    label="CURRENT STATE"
                                    tag="OBSERVED"
                                    tagColor="tag-observed"
                                    probability={0.12}
                                    stage={currentState.label.replace(/_/g, " ").toUpperCase()}
                                    confidence={0.95}
                                    isObserved={true}
                                />
                            )}

                            {/* Arrow */}
                            {forecast && <div className="flex items-center text-text-muted shrink-0"><ChevronRight className="w-5 h-5" /></div>}

                            {/* Forecast blocks */}
                            {forecast?.steps.map((step, i) => (
                                <div key={i} className="flex items-center gap-3 shrink-0">
                                    <StateBlock
                                        label={`+${step.k} WINDOW`}
                                        tag="FORECAST"
                                        tagColor="tag-forecast"
                                        probability={step.probability}
                                        stage={step.stage.toUpperCase()}
                                        confidence={step.confidence}
                                        isObserved={false}
                                    />
                                    {i < forecast.steps.length - 1 && <ChevronRight className="w-5 h-5 text-text-muted" />}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Probability Timeline Chart */}
                {forecast && chartData.length > 0 && (
                    <div className="panel">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wide">Infiltration Probability Timeline</h2>
                            <div className="text-xs text-text-muted font-mono">
                                Peak: <span className={`font-bold ${forecast.overall_probability > 0.7 ? "text-risk" : forecast.overall_probability > 0.4 ? "text-warn" : "text-safe"}`}>
                                    {(forecast.overall_probability * 100).toFixed(1)}%
                                </span>
                            </div>
                        </div>

                        <div className="h-48 sm:h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.3} />
                                            <stop offset="100%" stopColor="#22D3EE" stopOpacity={0.02} />
                                        </linearGradient>
                                        <linearGradient id="obsGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#22C55E" stopOpacity={0.3} />
                                            <stop offset="100%" stopColor="#22C55E" stopOpacity={0.02} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="label" stroke="#475569" tick={{ fontSize: 11, fontFamily: "JetBrains Mono" }} />
                                    <YAxis domain={[0, 1]} stroke="#475569" tickFormatter={v => `${(v * 100).toFixed(0)}%`} tick={{ fontSize: 11 }} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: "#111827", border: "1px solid #1E293B", borderRadius: 8, fontFamily: "JetBrains Mono", fontSize: 11 }}
                                        formatter={(v: any) => [`${(v * 100).toFixed(1)}%`, "Probability"]}
                                    />
                                    <ReferenceLine y={0.5} stroke="#EAB308" strokeDasharray="4 2" strokeWidth={1} label={{ value: "50%", fill: "#EAB308", fontSize: 10, fontFamily: "JetBrains Mono" }} />
                                    <ReferenceLine y={0.75} stroke="#EF4444" strokeDasharray="4 2" strokeWidth={1} label={{ value: "75%", fill: "#EF4444", fontSize: 10, fontFamily: "JetBrains Mono" }} />
                                    <Area type="monotone" dataKey="probability" stroke="#22D3EE" fill="url(#forecastGrad)" strokeWidth={2} dot={{ fill: "#22D3EE", strokeWidth: 0, r: 4 }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Legend */}
                        <div className="mt-3 p-3 bg-bg rounded-lg border border-forecast/20">
                            <p className="text-xs text-text-muted font-mono">
                                ⚠ FORECAST — not a guarantee. Confidence: <span className="text-forecast">{(forecast.overall_confidence * 100).toFixed(1)}%</span> ·
                                Model: <span className="text-text-secondary">{forecast.model_version}</span> ·
                                Dataset hash: <span className="text-text-secondary">{forecast.dataset_hash?.slice(0, 12)}…</span>
                            </p>
                        </div>
                    </div>
                )}

                {/* MITRE Mappings */}
                {forecast && forecast.mitre_mappings.length > 0 && (
                    <div className="panel">
                        <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">MITRE ATT&amp;CK Techniques</h2>
                        <div className="space-y-3">
                            {forecast.mitre_mappings.map((m, i) => (
                                <div key={i} className={`rounded-lg p-3 border ${m.technique_id === "UNKNOWN" ? "bg-warn/5 border-warn/20" : "bg-risk/5 border-risk/20"}`}>
                                    <div className="flex items-start justify-between gap-2 mb-1">
                                        <span className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${m.technique_id === "UNKNOWN" ? "text-warn" : "text-risk"}`}>
                                            {m.technique_id}
                                        </span>
                                        <span className="text-xs text-text-muted">{m.tactic}</span>
                                    </div>
                                    <p className="text-xs text-text-secondary">{m.evidence}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Quick Actions after forecast */}
                {forecast && (
                    <div className="flex flex-col sm:flex-row gap-3">
                        <button onClick={() => router.push("/explain")} className="flex-1 py-3 border border-forecast/30 text-forecast rounded-lg hover:bg-forecast/5 transition-all text-sm font-medium min-h-[44px]">
                            View Explainability →
                        </button>
                        <button onClick={() => router.push("/attack-stage")} className="flex-1 py-3 border border-warn/30 text-warn rounded-lg hover:bg-warn/5 transition-all text-sm font-medium min-h-[44px]">
                            View Attack Stage →
                        </button>
                    </div>
                )}
            </div>
        </AppShell>
    );
}

function StateBlock({ label, tag, tagColor, probability, stage, confidence, isObserved }: {
    label: string; tag: string; tagColor: string;
    probability: number; stage: string; confidence: number; isObserved: boolean;
}) {
    const probColor = probability > 0.7 ? "text-risk" : probability > 0.4 ? "text-warn" : "text-safe";

    return (
        <div className={`flex flex-col gap-2 p-4 rounded-xl min-w-[140px] sm:min-w-[160px] ${isObserved
                ? "bg-safe/5 observed-border"
                : "bg-forecast/5 forecast-border"
            }`}>
            <div className="text-xs font-mono text-text-muted">{label}</div>
            <div className={`text-2xl font-bold font-mono ${probColor}`}>
                {(probability * 100).toFixed(0)}%
            </div>
            <div className="text-xs text-text-primary font-mono leading-tight">{stage}</div>
            <div className="text-xs text-text-muted">Conf: {(confidence * 100).toFixed(0)}%</div>
            <span className={`text-xs ${tagColor}`}>{tag}</span>
        </div>
    );
}
