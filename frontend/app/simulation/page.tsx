"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { listModels, triggerTraining, type ModelRecord } from "@/lib/api";
import { Brain, Play, Loader2, RefreshCw } from "lucide-react";

export default function SimulationPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [models, setModels] = useState<ModelRecord[]>([]);
    const [training, setTraining] = useState(false);
    const [message, setMessage] = useState("");

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [user, loading, router]);

    useEffect(() => {
        if (!user) return;
        listModels().then(setModels);
    }, [user]);

    if (loading || !user) return null;

    async function startTraining() {
        setTraining(true);
        setMessage("");
        try {
            const res = await triggerTraining();
            setMessage("Training started in background. This may take 30–60s. Refresh to see results.");
            setTimeout(() => listModels().then(setModels), 5000);
        } catch (e: any) {
            setMessage(`Error: ${e.message}`);
        } finally {
            setTraining(false);
        }
    }

    const latest = models[0];

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary flex items-center gap-3">
                        <Brain className="w-6 h-6 text-forecast" />
                        World Model / Simulation
                    </h1>
                    <p className="text-text-secondary text-sm mt-1">Train the LSTM World Model and Logistic Regression baseline on your state windows.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Training Control */}
                    <div className="panel">
                        <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">Model Training</h2>
                        <p className="text-xs text-text-muted mb-4">
                            Trains both models on a chronological 80/20 split of state windows.
                            Never random — temporal ordering is preserved for realistic evaluation.
                        </p>
                        <button
                            onClick={startTraining}
                            disabled={training}
                            className="flex items-center gap-2 px-4 py-3 bg-forecast/10 border border-forecast/40 text-forecast font-semibold rounded-lg hover:bg-forecast/20 transition-all disabled:opacity-50 min-h-[44px] w-full justify-center"
                        >
                            {training ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                            {training ? "Training…" : "Train LR + LSTM"}
                        </button>
                        {message && (
                            <div className="mt-3 p-3 bg-forecast/10 border border-forecast/20 rounded-lg text-xs text-forecast font-mono">
                                {message}
                            </div>
                        )}
                    </div>

                    {/* Latest model */}
                    {latest && (
                        <div className="panel">
                            <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">Latest Model</h2>
                            <div className="space-y-3">
                                <div className="flex justify-between text-xs"><span className="text-text-muted">Version</span><span className="font-mono text-text-primary">{latest.version}</span></div>
                                <div className="flex justify-between text-xs"><span className="text-text-muted">Architecture</span><span className="font-mono text-text-primary">{latest.architecture}</span></div>
                                <div className="flex justify-between text-xs"><span className="text-text-muted">Trained</span><span className="font-mono text-text-primary">{new Date(latest.trained_at).toLocaleString()}</span></div>
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-3">
                                <div className="bg-bg rounded-lg p-3">
                                    <div className="text-xs text-forecast font-mono mb-2">LR BASELINE</div>
                                    {[["Precision", latest.metrics.lr.precision], ["Recall", latest.metrics.lr.recall], ["F1", latest.metrics.lr.f1], ["FPR", latest.metrics.lr.fpr]].map(([l, v]) => (
                                        <div key={String(l)} className="flex justify-between text-xs py-0.5">
                                            <span className="text-text-muted">{l}</span>
                                            <span className="font-mono text-text-primary">{(Number(v) * 100).toFixed(1)}%</span>
                                        </div>
                                    ))}
                                </div>
                                <div className="bg-bg rounded-lg p-3">
                                    <div className="text-xs text-safe font-mono mb-2">LSTM WORLD MODEL</div>
                                    {[["Precision", latest.metrics.lstm.precision], ["Recall", latest.metrics.lstm.recall], ["F1", latest.metrics.lstm.f1]].map(([l, v]) => (
                                        <div key={String(l)} className="flex justify-between text-xs py-0.5">
                                            <span className="text-text-muted">{l}</span>
                                            <span className={`font-mono ${Number(v) > (Number(latest.metrics.lr[l.toLowerCase() as 'f1']) || 0) ? "text-safe" : "text-text-primary"}`}>
                                                {(Number(v) * 100).toFixed(1)}%
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {!latest && !training && (
                        <div className="panel text-center py-8 text-text-muted">
                            <Brain className="w-10 h-10 mx-auto mb-3 opacity-30" />
                            <p className="text-sm">No models trained yet.</p>
                        </div>
                    )}
                </div>

                {/* All model history */}
                {models.length > 1 && (
                    <div className="panel">
                        <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">Model History</h2>
                        <div className="overflow-x-auto -mx-4 px-4">
                            <table className="w-full min-w-[500px] text-xs font-mono">
                                <thead><tr className="border-b border-border">
                                    {["Version", "Trained", "LR F1", "LSTM F1"].map(h => <th key={h} className="text-left py-2 pr-4 text-text-muted">{h}</th>)}
                                </tr></thead>
                                <tbody>
                                    {models.map(m => (
                                        <tr key={m.model_id} className="border-b border-border/30 hover:bg-bg-elevated">
                                            <td className="py-2 pr-4 text-text-primary">{m.version}</td>
                                            <td className="py-2 pr-4 text-text-muted">{new Date(m.trained_at).toLocaleDateString()}</td>
                                            <td className="py-2 pr-4 text-forecast">{(m.metrics.lr.f1 * 100).toFixed(1)}%</td>
                                            <td className="py-2 pr-4 text-safe">{(m.metrics.lstm.f1 * 100).toFixed(1)}%</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </AppShell>
    );
}
