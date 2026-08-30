"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { getAuditLogs, type AuditEntry } from "@/lib/api";
import { ScrollText, Search } from "lucide-react";

export default function AuditPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [logs, setLogs] = useState<AuditEntry[]>([]);
    const [search, setSearch] = useState("");

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [user, loading, router]);

    useEffect(() => {
        if (!user) return;
        getAuditLogs().then(setLogs).catch(() => { });
    }, [user]);

    if (loading || !user) return null;

    const filteredLogs = logs.filter(l =>
        l.action.toLowerCase().includes(search.toLowerCase()) ||
        l.username.toLowerCase().includes(search.toLowerCase()) ||
        l.object_type.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <AppShell>
            <div className="space-y-6 animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-text-primary flex items-center gap-3">
                            <ScrollText className="w-6 h-6 text-forecast" />
                            Audit Log
                        </h1>
                        <p className="text-text-secondary text-sm mt-1">Immutable record of all system events and analyst actions.</p>
                    </div>
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                        <input
                            type="text"
                            placeholder="Search logs..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-bg-panel border border-border rounded-lg text-sm font-mono focus:outline-none focus:border-forecast transition-colors"
                        />
                    </div>
                </div>

                <div className="panel overflow-hidden">
                    <div className="overflow-x-auto -mx-4 px-4">
                        <table className="w-full min-w-[600px] text-xs font-mono">
                            <thead>
                                <tr className="border-b border-border text-text-muted">
                                    <th className="text-left py-3 pr-4 font-semibold">Timestamp</th>
                                    <th className="text-left py-3 pr-4 font-semibold">User</th>
                                    <th className="text-left py-3 pr-4 font-semibold">Action</th>
                                    <th className="text-left py-3 pr-4 font-semibold">Object Type</th>
                                    <th className="text-left py-3 font-semibold">Object ID</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                                {filteredLogs.map(log => (
                                    <tr key={log.audit_id} className="hover:bg-bg/50 transition-colors">
                                        <td className="py-3 pr-4 text-text-secondary">{new Date(log.timestamp).toLocaleString()}</td>
                                        <td className="py-3 pr-4 text-text-primary font-bold">{log.username}</td>
                                        <td className="py-3 pr-4 text-forecast">{log.action}</td>
                                        <td className="py-3 pr-4 text-text-muted">{log.object_type}</td>
                                        <td className="py-3 text-text-muted truncate max-w-[120px]">{log.object_id?.slice(0, 8)}…</td>
                                    </tr>
                                ))}
                                {filteredLogs.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="py-8 text-center text-text-muted">
                                            No audit logs found matching your search.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AppShell>
    );
}
