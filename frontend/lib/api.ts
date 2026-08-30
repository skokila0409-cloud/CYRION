/**
 * CYRION API Client — typed wrappers for FastAPI endpoints
 */

const API_BASE = "/api";

function getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("cyrion_token");
}

async function request<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const token = getToken();
    const headers: HeadersInit = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
    };

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

    if (res.status === 401) {
        localStorage.removeItem("cyrion_token");
        window.location.href = "/login";
        throw new Error("Unauthorized");
    }

    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || "Request failed");
    }

    if (res.status === 204) return undefined as T;
    return res.json();
}

// ---- Auth ----
export async function login(username: string, password: string) {
    const formData = new URLSearchParams({ username, password });
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Login failed" }));
        throw new Error(err.detail || "Login failed");
    }
    return res.json();
}

export async function getMe() {
    return request<{ user_id: string; username: string; role: string }>("/auth/me");
}

export async function logout() {
    return request("/auth/logout", { method: "POST" });
}

// ---- Datasets ----
export async function listDatasets() {
    return request<DatasetRecord[]>("/datasets/");
}

export async function uploadCSV(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    const token = getToken();
    const res = await fetch(`${API_BASE}/datasets/upload/csv`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Upload failed" }));
        throw new Error(err.detail);
    }
    return res.json();
}

export async function uploadPCAP(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    const token = getToken();
    const res = await fetch(`${API_BASE}/datasets/upload/pcap`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Upload failed" }));
        throw new Error(err.detail);
    }
    return res.json();
}

// ---- State ----
export async function listStateWindows(datasetId?: string) {
    const qs = datasetId ? `?dataset_id=${datasetId}` : "";
    return request<StateWindow[]>(`/state/windows${qs}`);
}

export async function getLatestState() {
    return request<StateWindow>("/state/latest");
}

// ---- Models ----
export async function listModels() {
    return request<ModelRecord[]>("/models/");
}

export async function triggerTraining() {
    return request("/models/train", { method: "POST" });
}

// ---- Forecast ----
export async function runForecast(stateId: string, k = 5) {
    return request<ForecastResult>(`/forecast/${stateId}?k=${k}`, {
        method: "POST",
    });
}

export async function listForecasts() {
    return request<ForecastSummary[]>("/forecast/list/all");
}

export async function getForecastDetail(forecastId: string) {
    return request<ForecastDetail>(`/forecast/${forecastId}/detail`);
}

// ---- Explainability ----
export async function getExplanations(forecastId: string) {
    return request<ExplanationResult>(`/explain/${forecastId}`);
}

// ---- MITRE ----
export async function getMitreMapping(forecastId: string) {
    return request<MitreHit[]>(`/mitre/${forecastId}`);
}

// ---- Audit ----
export async function getAuditLogs(limit = 100) {
    return request<AuditEntry[]>(`/audit/?limit=${limit}`);
}

// ---- Types ----
export interface DatasetRecord {
    dataset_id: string;
    filename: string;
    source_type: "csv" | "pcap";
    file_hash: string;
    row_count: number;
    uploaded_at: string;
}

export interface StateWindow {
    state_id: string;
    dataset_id: string;
    window_index: number;
    window_start: string;
    window_end: string;
    label: string;
    vector: Record<string, number>;
}

export interface ModelRecord {
    model_id: string;
    version: string;
    architecture: string;
    trained_at: string;
    dataset_hash: string;
    metrics: {
        lr: { precision: number; recall: number; f1: number; fpr: number };
        lstm: { precision: number; recall: number; f1: number };
    };
}

export interface ForecastStep {
    k: number;
    probability: number;
    stage: string;
    confidence: number;
    is_forecast: boolean;
}

export interface ForecastResult {
    forecast_id: string;
    model_version: string;
    dataset_hash: string;
    overall_probability: number;
    overall_confidence: number;
    steps: ForecastStep[];
    current_state: { vector: Record<string, number>; label: string; is_forecast: boolean };
    mitre_mappings: MitreHit[];
    explanations: { feature: string; contribution: number; direction: string }[];
}

export interface ForecastSummary {
    forecast_id: string;
    probability: number;
    confidence: number;
    k_steps: number;
    created_at: string;
}

export interface ForecastDetail {
    forecast_id: string;
    probability: number;
    confidence: number;
    steps: { k: number; probability: number; stage: string; confidence: number }[];
    mitre: MitreHit[];
    explanations: { feature: string; contribution: number; direction: string }[];
}

export interface MitreHit {
    technique_id: string;
    tactic: string;
    name?: string;
    evidence: string;
    mitre_url?: string;
}

export interface ExplanationResult {
    forecast_id: string;
    method: string;
    evidence_summary: string;
    features: { feature: string; contribution: number; direction: string; label: string }[];
}

export interface AuditEntry {
    audit_id: string;
    username: string;
    action: string;
    object_type: string;
    object_id: string;
    detail: string;
    timestamp: string;
}
