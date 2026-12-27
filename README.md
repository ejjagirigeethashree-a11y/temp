# Silver Assist AI

An academic **Intelligent Elderly Assistance & Caregiving Platform** combining a Python AI engine (FAI Modules I–IX), FastAPI REST + WebSocket backend, SQLite persistence, and an interactive spatial React + Three.js 3D smart home frontend.

> **Academic Simulation Disclaimer**: Silver Assist AI is an educational prototype using synthetic resident profiles, simulated sensor telemetry, and synthetic training data. It is **not** a medical device, clinical diagnostic system, or emergency response service.

---

## Architecture Overview

- **Backend (`backend/`)**: Python 3.14, FastAPI, Uvicorn, WebSockets (`/ws/live`), SQLite (`data/silver_assist.db`), scikit-learn.
- **AI Engine (`backend/ai/`)**: Separate modular Python files implementing all 9 FAI modules.
- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, Three.js / React Three Fiber / Drei, GSAP, Framer Motion, Recharts, Lucide React.

---

## FAI Modules I–IX Matrix

| Module | Topic | Python File | API Endpoint |
|---|---|---|---|
| **I** | Intelligent Agent Architecture, PEAS & 8-Stage Loop | `backend/ai/intelligent_agent.py` | `GET /api/ai/module1/peas` |
| **II** | Uniform Cost Search (Indoor Navigation) | `backend/ai/search_ucs.py` | `POST /api/ai/navigate` (`algorithm="ucs"`) |
| **III** | A* Search (Euclidean Heuristic + Comparison) | `backend/ai/search_astar.py` | `POST /api/ai/navigate` (`algorithm="astar"`) |
| **IV** | CSP + Backtracking Caregiver Task Scheduler | `backend/ai/csp_scheduler.py` | `POST /api/ai/module4/schedule` |
| **V** | Forward-Chaining Rule-Based Inference (R1–R8) | `backend/ai/inference_engine.py` | `POST /api/ai/module5/infer` |
| **VI** | Structured Knowledge Base (Semantic Triples & Graph) | `backend/ai/knowledge_base.py` | `GET /api/ai/module6/kb` |
| **VII** | State-Space Planning (STRIPS BFS Planner) | `backend/ai/planning_engine.py` | `POST /api/ai/module7/plan` |
| **VIII** | Bayesian Reasoning for Sensor Uncertainty | `backend/ai/bayesian_reasoner.py` | `POST /api/ai/module8/bayesian` |
| **IX** | Decision Tree Task Prioritization (Synthetic Data) | `backend/ai/decision_tree_ml.py` | `GET /api/ai/module9/model`, `POST /api/ai/module9/predict` |

---

## Running Locally

### 1. Start the Backend (Port 8000)

```powershell
& "C:\Users\prash\AppData\Local\Python\bin\python.exe" -m uvicorn backend.main:app --reload --port 8000
```

- API Base: `http://127.0.0.1:8000`
- Swagger Docs: `http://127.0.0.1:8000/docs`
- WebSocket Stream: `ws://127.0.0.1:8000/ws/live`

### 2. Start the Frontend (Port 5173)

```powershell
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser. Vite proxies `/api` and `/ws` directly to `http://127.0.0.1:8000` (configurable via `frontend/.env`).

---

## Running Tests

```powershell
# Backend & AI unit/integration tests
& "C:\Users\prash\AppData\Local\Python\bin\python.exe" -m pytest -p no:faulthandler -v

# Frontend TypeScript & production build
cd frontend
npm run build
```

---

## Key Frontend Pages

1. **Command Centre** — Live KPIs, embedded interactive 3D Smart Home, quick scenario launchers, latest AI decision, caregiver team & alerts.
2. **Smart Home 3D** — Full-screen roofless isometric 3D home with procedural furniture, clickable rooms/sensors/actors, dynamic corridor obstacles, AI-generated animated routes, and 2D SVG fallback.
3. **Resident Activity** — Searchable assistance history and sensor event stream.
4. **Reminders & Routines** — Full SQLite CRUD (create, toggle complete, delete).
5. **Caregiver Scheduler** — Live CSP backtracking solver + task creation/completion.
6. **Alerts** — Simulated unusual-activity events with Bayesian uncertainty and acknowledgment.
7. **AI Decision Centre** — Interactive 8-stage agent pipeline inspector.
8. **AI Algorithms Lab** — Live playgrounds for all 9 FAI modules connected to Python endpoints.
9. **Analytics & Reports** — Recharts visualizations + CSV/JSON client-side exports.
10. **Settings** — Graphics quality (`LOW`/`MEDIUM`/`HIGH`), animation pause, reduced motion, simulation speed, and reset controls.
