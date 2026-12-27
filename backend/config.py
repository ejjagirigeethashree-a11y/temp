"""Configuration constants for Silver Assist AI."""

from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA_DIR / "silver_assist.db"

APP_NAME = "Silver Assist AI"
APP_VERSION = "1.0.0"

ACADEMIC_DISCLAIMER = (
    "Academic simulation only — not a medical device, clinical diagnostic system, "
    "or emergency response service. All resident data, sensor telemetry, alerts, "
    "and task-priority predictions are synthetically generated for educational demonstration."
)

# Allow local development origins plus deployment origins supplied by the host.
# Set CORS_ORIGINS as a comma-separated list in the deployment environment.
_default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
_env_origins = os.getenv("CORS_ORIGINS", "")
CORS_ORIGINS = _default_origins + [
    origin.strip().rstrip("/")
    for origin in _env_origins.split(",")
    if origin.strip()
]

# Optional override for hosts that provide a persistent disk.
DB_PATH = Path(os.getenv("DATABASE_PATH", str(DB_PATH)))
