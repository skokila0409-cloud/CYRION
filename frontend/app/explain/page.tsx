"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { listForecasts, getExplanations, type ExplanationResult } from "@/lib/api";
import { Lightbulb, ChevronDown, ChevronUp, Loader2 } from "lucide-react";

export default function ExplainPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [forecasts, setForecasts] = useState<any[]>([]);
    const [selected, setSelected] = useState<string>("");
    const [explanation, setExplanation] = useState<ExplanationResult | null>(null);
    const [fetching, setFetching] = useState(false);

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
        setFetching(true);
        getExplanations(selected).then(setExplanation).catch(() => setExplanation(null)).finally(() => setFetching(false));
    }, [selected]);

    if (loading || !user) return null;

    const maxContrib = explanation?.features.reduce((m, f) => Math.max(m, f.contribution), 0) || 1;

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary flex items-center gap-3">
                        <Lightbulb className="w-6 h-6 text-forecast" />
                        Explainability
                    </h1>
                    <p className="text-text-secondary text-sm mt-1">SHAP feature contributions for each forecast. See WHY the model predicts what it predicts.</p>
                </div>

                {/* Forecast selector */}
                {forecasts.length > 0 && (
                    <div className="panel">
                        <label className="block text-xs font-medium text-text-secondary mb-2">SELECT FORECAST</label>
                        <select
                            value={selected}
                            onChange={e => setSelected(e.target.value)}
                            className="bg-bg border border-border text-text-primary text-sm rounded-lg px-3 py-2.5 font-mono w-full min-h-[44px]"
                        >
                            {forecasts.map(f => (
                                <option key={f.forecast_id} value={f.forecast_id}>
                                    {new Date(f.created_at).toLocaleString()} — {(f.probability * 100).toFixed(1)}% threat
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {forecasts.length === 0 && (
                    <div className="panel text-center py-10 text-text-muted">
                        <Lightbulb className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No forecasts yet. Run a forecast first.</p>
                        <button onClick={() => router.push("/forecast")} className="mt-3 text-xs text-forecast hover:underline">Go to Forecast →</button>
                    </div>
                )}

                {fetching && (
                    <div className="flex items-center justify-center py-10 text-forecast gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" /> Loading explanation…
                    </div>
                )}

                {explanation && !fetching && (
                    <>
                        {/* Evidence summary */}
                        <div className="panel border-forecast/20 bg-forecast/5">
                            <div className="text-xs text-forecast font-mono mb-2">AI EVIDENCE SUMMARY</div>
                            <p className="text-text-primary text-sm leading-relaxed">{explanation.evidence_summary}</p>
                        </div>

                        {/* SHAP Feature Bar Chart */}
                        <div className="panel">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wide">Feature Contributions</h2>
                                <span className="text-xs text-text-muted font-mono">Method: {explanation.method}</span>
                            </div>
                            <div className="space-y-3">
                                {explanation.features.map((feat, i) => {
                                    const pct = (feat.contribution / maxContrib) * 100;
                                    const barColor = feat.direction === "positive" ? "bg-risk" : "bg-safe";
                                    return (
                                        <div key={i}>
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="text-xs text-text-secondary">{feat.label}</span>
                                                <div className="flex items-center gap-2">
                                                    <span className={`text-xs font-mono ${feat.direction === "positive" ? "text-risk" : "text-safe"}`}>
                                                        {feat.direction === "positive" ? "↑" : "↓"}
                                                    </span>
                                                    <span className="text-xs font-mono text-text-muted">{feat.contribution.toFixed(4)}</span>
                                                </div>
                                            </div>
                                            <div className="h-2 bg-bg rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${barColor} transition-all duration-700`}
                                                    style={{ width: `${Math.max(pct, 2)}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Legend */}
                        <div className="flex flex-col sm:flex-row gap-3 text-xs font-mono">
                            <div className="flex items-center gap-2 p-3 bg-risk/10 rounded-lg border border-risk/20 flex-1">
                                <div className="w-3 h-3 rounded bg-risk shrink-0" />
                                <span className="text-text-muted">↑ Positive contribution = pushes toward <span className="text-risk">threat</span></span>
                            </div>
                            <div className="flex items-center gap-2 p-3 bg-safe/10 rounded-lg border border-safe/20 flex-1">
                                <div className="w-3 h-3 rounded bg-safe shrink-0" />
                                <span className="text-text-muted">↓ Negative contribution = pushes toward <span className="text-safe">benign</span></span>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </AppShell>
    );
}
