"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { listDatasets, listModels, listForecasts, getLatestState, type DatasetRecord, type ModelRecord, type ForecastSummary } from "@/lib/api";
import { Radar, Database, Brain, TrendingUp, Activity, ChevronRight, Wifi, WifiOff, Clock } from "lucide-react";

export default function CommandCenter() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
    const [models, setModels] = useState<ModelRecord[]>([]);
    const [forecasts, setForecasts] = useState<ForecastSummary[]>([]);
    const [latestState, setLatestState] = useState<any>(null);
    const [dataLoading, setDataLoading] = useState(true);

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [user, loading, router]);

    useEffect(() => {
        if (!user) return;
        Promise.all([listDatasets(), listModels(), listForecasts(), getLatestState().catch(() => null)])
            .then(([ds, ms, fs, ls]) => {
                setDatasets(ds);
                setModels(ms);
                setForecasts(fs);
                setLatestState(ls);
            })
            .finally(() => setDataLoading(false));
    }, [user]);

    if (loading || !user) return null;

    const latestModel = models[0];
    const latestForecast = forecasts[0];

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl lg:text-3xl font-bold text-text-primary flex items-center gap-3">
                            <Radar className="w-7 h-7 text-forecast" />
                            Command Center
                        </h1>
                        <p className="text-text-secondary text-sm mt-1 font-mono">
                            CYRION — Predictive Network Security Testing Console
                        </p>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-2 bg-safe/10 border border-safe/30 rounded-lg">
                        <Wifi className="w-4 h-4 text-safe" />
                        <span className="text-safe text-sm font-mono font-medium">OFFLINE MODE · ACTIVE</span>
                    </div>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { label: "Datasets", value: datasets.length, icon: Database, color: "text-forecast", bg: "bg-forecast/10 border-forecast/20" },
                        { label: "Models", value: models.length, icon: Brain, color: "text-warn", bg: "bg-warn/10 border-warn/20" },
                        { label: "Forecasts", value: forecasts.length, icon: TrendingUp, color: "text-risk", bg: "bg-risk/10 border-risk/20" },
                        { label: "State Windows", value: latestState ? latestState.window_index + 1 : 0, icon: Activity, color: "text-safe", bg: "bg-safe/10 border-safe/20" },
                    ].map(({ label, value, icon: Icon, color, bg }) => (
                        <div key={label} className={`panel border ${bg} p-4`}>
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs text-text-muted font-mono uppercase">{label}</span>
                                <Icon className={`w-4 h-4 ${color}`} />
                            </div>
                            <div className={`text-3xl font-bold font-mono ${color}`}>{dataLoading ? "—" : value}</div>
                        </div>
                    ))}
                </div>

                {/* Two-column layout on desktop */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* System Status */}
                    <div className="panel">
                        <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">System Status</h2>
                        <div className="space-y-3">
                            {[
                                { label: "API Backend", status: "Online", ok: true },
                                { label: "World Model", status: latestModel ? `v${latestModel.version}` : "Not Trained", ok: !!latestModel },
                                { label: "SQLite Database", status: "Active", ok: true },
                                { label: "Offline Mode", status: "Enforced", ok: true },
                                { label: "External Calls", status: "None", ok: true },
                            ].map(({ label, status, ok }) => (
                                <div key={label} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                                    <span className="text-text-secondary text-sm">{label}</span>
                                    <span className={`text-xs font-mono px-2 py-1 rounded ${ok ? "text-safe bg-safe/10" : "text-warn bg-warn/10"}`}>
                                        {status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Latest Model Metrics */}
                    <div className="panel">
                        <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">
                            Model Performance <span className="text-text-muted">(latest)</span>
                        </h2>
                        {latestModel ? (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-3">
                                    {[
                                        { label: "LR Precision", value: latestModel.metrics.lr.precision, color: "text-forecast" },
                                        { label: "LR Recall", value: latestModel.metrics.lr.recall, color: "text-forecast" },
                                        { label: "LSTM F1", value: latestModel.metrics.lstm.f1, color: "text-safe" },
                                        { label: "LR FPR", value: latestModel.metrics.lr.fpr, color: "text-warn" },
                                    ].map(({ label, value, color }) => (
                                        <div key={label} className="bg-bg rounded-lg p-3">
                                            <div className="text-xs text-text-muted mb-1">{label}</div>
                                            <div className={`text-xl font-bold font-mono ${color}`}>
                                                {(value * 100).toFixed(1)}%
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="text-xs text-text-muted font-mono">
                                    Model: {latestModel.version} · Trained: {new Date(latestModel.trained_at).toLocaleDateString()}
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-8 text-text-muted">
                                <Brain className="w-10 h-10 mx-auto mb-3 opacity-30" />
                                <p className="text-sm">No models trained yet.</p>
                                <button
                                    onClick={() => router.push("/simulation")}
                                    className="mt-3 text-xs text-forecast hover:underline"
                                >
                                    Train a model →
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                        { label: "Upload Data", desc: "Ingest CSV or PCAP", href: "/ingest", color: "border-forecast/40 hover:border-forecast text-forecast" },
                        { label: "Run Forecast", desc: "K-step threat simulation", href: "/forecast", color: "border-risk/40 hover:border-risk text-risk" },
                        { label: "View Audit Log", desc: "History of analyst actions", href: "/audit", color: "border-warn/40 hover:border-warn text-warn" },
                    ].map(({ label, desc, href, color }) => (
                        <button
                            key={href}
                            onClick={() => router.push(href)}
                            className={`panel border ${color} text-left group hover:bg-bg-elevated transition-all`}
                        >
                            <div className="font-semibold text-sm">{label}</div>
                            <div className="text-xs text-text-muted mt-1">{desc}</div>
                            <ChevronRight className="w-4 h-4 mt-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                    ))}
                </div>

                {/* Recent Forecasts */}
                {forecasts.length > 0 && (
                    <div className="panel">
                        <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">Recent Forecasts</h2>
                        <div className="space-y-2">
                            {forecasts.slice(0, 5).map(f => (
                                <div key={f.forecast_id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-bg rounded-lg gap-2">
                                    <div className="flex items-center gap-3">
                                        <Clock className="w-4 h-4 text-text-muted shrink-0" />
                                        <span className="font-mono text-xs text-text-muted">{new Date(f.created_at).toLocaleString()}</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className={`px-2 py-1 rounded text-xs font-mono font-bold ${f.probability > 0.7 ? "text-risk bg-risk/10" :
                                                f.probability > 0.4 ? "text-warn bg-warn/10" : "text-safe bg-safe/10"
                                            }`}>
                                            {(f.probability * 100).toFixed(1)}%
                                        </span>
                                        <span className="text-xs text-text-muted">{f.k_steps}-step rollout</span>
                                        <ChevronRight className="w-4 h-4 text-text-muted" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </AppShell>
    );
}
