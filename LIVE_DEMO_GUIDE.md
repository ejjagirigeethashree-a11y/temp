# Silver Assist AI — Live Demo Guide

> **Disclaimer**: All residents, sensors, alerts, and predictions are synthetic educational simulations. Not a medical device or emergency response system.

## One-Click End-to-End Demo
1. Ensure both servers are running (`http://127.0.0.1:8000` and `http://localhost:5173`).
2. Confirm the top-bar badge displays **`LIVE WS`**.
3. Click **`Run Live Demo`** in the top-right header.
4. Observe:
   - The backend ingests the `living_room_inactivity` simulated sensor event.
   - Python executes Perception → Knowledge Base → Forward-Chaining Inference → Bayesian Posterior → Decision Tree Priority → CSP Caregiver Assignment → A* Indoor Route → STRIPS State-Space Plan → SQLite Persistence.
   - A live WebSocket `decision_event` broadcasts back to the browser.
   - In **Smart Home 3D** (and embedded on **Command Centre**), the assigned caregiver animates along the exact computed waypoints.
5. Open **AI Decision Centre** to click through all 8 stages and inspect real Python outputs.
6. Open **Smart Home 3D** and click **`Obstacle`** to block `hallway ↔ kitchen`, then run the **Unattended Kitchen Stove Warmth** scenario to see A* reroute around the obstacle.
7. Open **AI Algorithms Lab** to experiment interactively with Modules I–IX.
8. Open **Analytics & Reports** to inspect backend-derived charts and export CSV/JSON.
