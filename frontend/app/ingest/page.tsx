"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { uploadCSV, uploadPCAP } from "@/lib/api";
import { Upload, FileText, FileSearch, CheckCircle2, XCircle, AlertCircle, Loader2 } from "lucide-react";
import { useEffect } from "react";

type UploadStatus = "idle" | "uploading" | "success" | "error";

export default function IngestPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [dragOver, setDragOver] = useState(false);
    const [csvStatus, setCsvStatus] = useState<UploadStatus>("idle");
    const [pcapStatus, setPcapStatus] = useState<UploadStatus>("idle");
    const [csvResult, setCsvResult] = useState<any>(null);
    const [pcapResult, setPcapResult] = useState<any>(null);
    const [csvError, setCsvError] = useState("");
    const [pcapError, setPcapError] = useState("");

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [user, loading, router]);

    if (loading || !user) return null;

    async function handleCSVUpload(file: File) {
        setCsvStatus("uploading");
        setCsvError("");
        try {
            const result = await uploadCSV(file);
            setCsvResult(result);
            setCsvStatus("success");
        } catch (e: any) {
            setCsvError(e.message);
            setCsvStatus("error");
        }
    }

    async function handlePCAPUpload(file: File) {
        setPcapStatus("uploading");
        setPcapError("");
        try {
            const result = await uploadPCAP(file);
            setPcapResult(result);
            setPcapStatus("success");
        } catch (e: any) {
            setPcapError(e.message);
            setPcapStatus("error");
        }
    }

    function onFileInput(e: React.ChangeEvent<HTMLInputElement>, type: "csv" | "pcap") {
        const file = e.target.files?.[0];
        if (!file) return;
        type === "csv" ? handleCSVUpload(file) : handlePCAPUpload(file);
    }

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary flex items-center gap-3">
                        <Upload className="w-6 h-6 text-forecast" /> Data Ingestion
                    </h1>
                    <p className="text-text-secondary text-sm mt-1">Upload CSV flow records or PCAP files for analysis. Max 50MB. No data leaves this machine.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* CSV Upload */}
                    <UploadCard
                        title="CSV Flow Records"
                        subtitle="CICFlowMeter-style CSV with flow-level features"
                        accept=".csv"
                        icon={<FileText className="w-8 h-8 text-forecast" />}
                        status={csvStatus}
                        result={csvResult}
                        error={csvError}
                        onFile={(f) => handleCSVUpload(f)}
                        resultContent={csvResult && (
                            <div className="space-y-2 font-mono text-xs">
                                <div className="flex justify-between"><span className="text-text-muted">Rows parsed:</span><span className="text-safe">{csvResult.row_count}</span></div>
                                <div className="flex justify-between"><span className="text-text-muted">File hash:</span><span className="text-forecast truncate max-w-[200px]">{csvResult.file_hash?.slice(0, 16)}…</span></div>
                                <div className="flex justify-between"><span className="text-text-muted">Dataset ID:</span><span className="text-text-primary truncate max-w-[200px]">{csvResult.dataset_id?.slice(0, 8)}…</span></div>
                            </div>
                        )}
                    />

                    {/* PCAP Upload */}
                    <UploadCard
                        title="PCAP Packet Capture"
                        subtitle="Raw .pcap file for packet-level feature extraction"
                        accept=".pcap,.cap"
                        icon={<FileSearch className="w-8 h-8 text-warn" />}
                        status={pcapStatus}
                        result={pcapResult}
                        error={pcapError}
                        onFile={(f) => handlePCAPUpload(f)}
                        resultContent={pcapResult && (
                            <div className="space-y-2 font-mono text-xs">
                                <div className="flex justify-between"><span className="text-text-muted">Status:</span><span className="text-safe">Processing in background</span></div>
                                <div className="flex justify-between"><span className="text-text-muted">File hash:</span><span className="text-forecast truncate max-w-[200px]">{pcapResult.file_hash?.slice(0, 16)}…</span></div>
                            </div>
                        )}
                    />
                </div>

                {/* Feature Info */}
                <div className="panel">
                    <h2 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wide">Extracted Features</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <div className="text-xs text-forecast font-mono mb-2">FLOW-LEVEL (CSV)</div>
                            <ul className="text-xs text-text-muted space-y-1 font-mono">
                                {["Src/Dst IP + Port", "Protocol", "TCP Flags (SYN/ACK/FIN/RST/PSH/URG)", "Bytes & Packets", "Duration", "IAT Mean/Std/Max", "Fwd/Bwd Byte Ratio"].map(f => (
                                    <li key={f} className="flex items-center gap-2"><span className="text-safe">▸</span>{f}</li>
                                ))}
                            </ul>
                        </div>
                        <div>
                            <div className="text-xs text-warn font-mono mb-2">PACKET-LEVEL (PCAP)</div>
                            <ul className="text-xs text-text-muted space-y-1 font-mono">
                                {["TTL + TTL Variance", "TCP Window Size", "IP Fragment Flags", "Payload Size Distribution", "Port Scan Score", "Retransmission Count"].map(f => (
                                    <li key={f} className="flex items-center gap-2"><span className="text-warn">▸</span>{f}</li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </AppShell>
    );
}

function UploadCard({ title, subtitle, accept, icon, status, result, error, onFile, resultContent }: {
    title: string; subtitle: string; accept: string; icon: React.ReactNode;
    status: UploadStatus; result: any; error: string;
    onFile: (f: File) => void; resultContent: React.ReactNode;
}) {
    function handleDrop(e: React.DragEvent) {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (file) onFile(file);
    }

    return (
        <div className="panel flex flex-col gap-4">
            <div className="flex items-start gap-3">
                {icon}
                <div>
                    <div className="font-semibold text-text-primary">{title}</div>
                    <div className="text-xs text-text-muted mt-0.5">{subtitle}</div>
                </div>
            </div>

            {status === "idle" && (
                <label
                    onDragOver={e => e.preventDefault()}
                    onDrop={handleDrop}
                    className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-lg p-8 cursor-pointer hover:border-forecast transition-colors min-h-[120px]"
                >
                    <Upload className="w-8 h-8 text-text-muted mb-2" />
                    <span className="text-sm text-text-secondary">Drag & drop or click to browse</span>
                    <span className="text-xs text-text-muted mt-1">{accept} · Max 50MB</span>
                    <input type="file" accept={accept} className="hidden" onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) onFile(f);
                    }} />
                </label>
            )}

            {status === "uploading" && (
                <div className="flex items-center justify-center gap-3 py-8 text-forecast">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span className="text-sm font-mono">Processing…</span>
                </div>
            )}

            {status === "success" && (
                <div className="bg-safe/10 border border-safe/30 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3">
                        <CheckCircle2 className="w-4 h-4 text-safe" />
                        <span className="text-safe text-sm font-semibold">Upload Successful</span>
                    </div>
                    {resultContent}
                </div>
            )}

            {status === "error" && (
                <div className="bg-risk/10 border border-risk/30 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                        <XCircle className="w-4 h-4 text-risk" />
                        <span className="text-risk text-sm font-semibold">Upload Failed</span>
                    </div>
                    <p className="text-xs text-text-muted font-mono">{error}</p>
                </div>
            )}

            {(status === "success" || status === "error") && (
                <button
                    onClick={() => { status === "success" ? null : null; window.location.reload(); }}
                    className="text-xs text-text-muted hover:text-text-secondary underline text-left"
                >
                    Upload another file
                </button>
            )}
        </div>
    );
}
