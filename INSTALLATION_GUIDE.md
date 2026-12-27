# Silver Assist AI — Installation Guide

## Prerequisites
- **Python 3.10+** (verified on Python **3.14.3** at `C:\Users\prash\AppData\Local\Python\bin\python.exe`)
- **Node.js 18+** (verified on **v24.14.0**, npm **11.9.0**)

## Backend Setup (Port 8000)
Key Python packages required:
- `fastapi`, `uvicorn`, `websockets`, `pydantic`, `scikit-learn`, `numpy`, `pytest`, `httpx`

To start the FastAPI server:
```powershell
& "C:\Users\prash\AppData\Local\Python\bin\python.exe" -m uvicorn backend.main:app --reload --port 8000
```
- SQLite database is automatically initialized and seeded on first startup at `data/silver_assist.db`.
- Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

## Frontend Setup (Port 5173)
```powershell
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`**.

### Optional Environment Configuration
Copy `frontend/.env.example` to `frontend/.env` to override backend URLs:
```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_WS_URL=ws://127.0.0.1:8000/ws/live
```
By default, Vite proxies `/api` and `/ws` to `http://127.0.0.1:8000`.
