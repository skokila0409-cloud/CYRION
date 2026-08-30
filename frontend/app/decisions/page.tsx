"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { listForecasts } from "@/lib/api";
import { CheckSquare, AlertTriangle, ShieldCheck } from "lucide-react";

export default function DecisionsPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [forecasts, setForecasts] = useState<any[]>([]);

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [user, loading, router]);

    useEffect(() => {
        if (!user) return;
        listForecasts().then(setForecasts);
    }, [user]);

    if (loading || !user) return null;

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary flex items-center gap-3">
                        <CheckSquare className="w-6 h-6 text-forecast" />
                        Decision Support
                    </h1>
                    <p className="text-text-secondary text-sm mt-1">Suggested playbook actions based on recent forecasts. No automated destructive actions are enabled in MVP.</p>
                </div>

                {forecasts.length === 0 && (
                    <div className="panel text-center py-10 text-text-muted">
                        <CheckSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No forecasts yet to generate decisions for.</p>
                        <button onClick={() => router.push("/forecast")} className="mt-3 text-xs text-forecast hover:underline">Run Forecast →</button>
                    </div>
                )}

                {forecasts.map(f => (
                    <DecisionCard key={f.forecast_id} forecast={f} />
                ))}
            </div>
        </AppShell>
    );
}

function DecisionCard({ forecast }: { forecast: any }) {
    const isHighRisk = forecast.probability > 0.7;
    const isMedRisk = forecast.probability > 0.4 && !isHighRisk;
    const color = isHighRisk ? "risk" : isMedRisk ? "warn" : "safe";

    return (
        <div className={`panel border-l-4 border-l-${color} border-${color}/20 bg-${color}/5`}>
            <div className="flex justify-between items-start mb-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-text-muted">{new Date(forecast.created_at).toLocaleString()}</span>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border border-${color}/30 text-${color}`}>
                            {forecast.k_steps}-STEP ROLLOUT
                        </span>
                    </div>
                    <div className="text-sm font-semibold">Priority Score: {Math.round(forecast.probability * 100)}/100</div>
                </div>
                <div className={`text-2xl font-bold font-mono text-${color}`}>
                    {(forecast.probability * 100).toFixed(1)}%
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-text-secondary uppercase">Investigation Steps</h4>
                    <ul className="space-y-1 text-xs text-text-primary">
                        {isHighRisk ? (
                            <>
                                <li className="flex items-start gap-2"><AlertTriangle className="w-3.5 h-3.5 text-risk shrink-0 mt-0.5" /> Isolate affected hosts from the internal network immediately.</li>
                                <li className="flex items-start gap-2"><AlertTriangle className="w-3.5 h-3.5 text-risk shrink-0 mt-0.5" /> Request full PCAP capture for the affected subnet.</li>
                                <li className="flex items-start gap-2"><AlertTriangle className="w-3.5 h-3.5 text-risk shrink-0 mt-0.5" /> Initiate incident response protocol for active lateral movement.</li>
                            </>
                        ) : isMedRisk ? (
                            <>
                                <li className="flex items-start gap-2"><div className="w-1.5 h-1.5 rounded-full bg-warn mt-1 bg-warn shrink-0" /> Verify if port scan activity is from an authorized vulnerability scanner.</li>
                                <li className="flex items-start gap-2"><div className="w-1.5 h-1.5 rounded-full bg-warn mt-1 bg-warn shrink-0" /> Review firewall logs for source IP.</li>
                            </>
                        ) : (
                            <li className="flex items-start gap-2"><ShieldCheck className="w-3.5 h-3.5 text-safe shrink-0 mt-0.5" /> Continue standard monitoring. No immediate action required.</li>
                        )}
                    </ul>
                </div>

                {/* Placeholder for analyst feedback logic which could be added later */}
                <div className="bg-bg rounded-lg border border-border p-3 flex flex-col justify-between">
                    <div>
                        <h4 className="text-xs font-semibold text-text-secondary uppercase mb-2">Analyst Review</h4>
                        <p className="text-xs text-text-muted mb-3">Mark this forecast as a true positive, false positive, or safe.</p>
                    </div>
                    <div className="flex gap-2">
                        <button className="flex-1 py-1.5 border border-border text-xs rounded hover:bg-safe/10 hover:text-safe hover:border-safe/30 transition-colors">Safe</button>
                        <button className="flex-1 py-1.5 border border-border text-xs rounded hover:bg-risk/10 hover:text-risk hover:border-risk/30 transition-colors">Malicious</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
