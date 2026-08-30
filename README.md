# CYRION — Predictive Network Security Testing Console

> **"CYRION — Predictive Network Security Testing Console. See the attack before it happens."**

CYRION is an open-source, offline-capable AI-powered network security testing and threat-forecasting console. It uses a PyTorch LSTM "World Model" to learn how a network's state evolves over time, simulate what an attacker's next moves are likely to be, and give a Security Analyst an early, explainable warning before a breach completes.

## Features

- **AI World Model** — PyTorch LSTM learns P(Sₜ₊₁ | Sₜ) temporal transitions
- **K-Step Forecast** — Recursive rollout produces probability timelines
- **MITRE ATT&CK Mapping** — Predicted behaviors mapped to known techniques
- **SHAP Explainability** — Every forecast explained with feature contributions
- **CSV + PCAP Ingestion** — Upload network telemetry in standard formats
- **Fully Offline** — No cloud API calls; all inference runs locally
- **Responsive UI** — Works on mobile (375px) through desktop (1440px)
- **Role-Based Auth** — Analyst, Administrator, Viewer roles

## Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- npm 9+

### Backend Setup

```bash
cd backend
pip install -r ../requirements.txt
python -m app.init_db        # creates cyrion.db + seeds demo data
uvicorn app.main:app --reload --port 8000
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 and log in with:
- **Username:** `admin` | **Password:** `admin123`

## Project Structure

```
cyrion/
├── frontend/       # Next.js 14 + Tailwind + shadcn/ui
├── backend/        # FastAPI + PyTorch + SQLite
├── data/           # Demo dataset (deterministic, no sensitive data)
├── requirements.txt
└── README.md
```

## Demo Dataset

`data/demo_flows.csv` contains 1000 deterministic network flow records including:
- Normal background traffic
- Port-scan sequences (MITRE T1046)
- Simulated lateral movement patterns

## Architecture

```
[CSV/PCAP Upload] → [Feature Extraction] → [State Window Builder]
        ↓
[State Vector Sₜ] → [LSTM World Model] → [K-Step Rollout]
        ↓                                        ↓
[LR Baseline]                          [Forecast Timeline]
        ↓                                        ↓
[SHAP Explainability]            [MITRE ATT&CK Mapping]
        ↓                                        ↓
                    [Analyst UI — React/Next.js]
```

## Offline Guarantee

CYRION makes **zero external network calls** after installation. All model training and inference runs locally. Verified by:
1. Disable network adapter
2. Run both servers
3. Upload demo CSV → trigger forecast → verify results load

## Security

- bcrypt-salted passwords (never plaintext)
- JWT session tokens with expiry
- Parameterized SQLAlchemy queries (no raw SQL concatenation)
- File upload validation (type + size + path-traversal protection)
- Every forecast audited with model version + dataset hash + timestamp

## License

MIT — See LICENSE file.
