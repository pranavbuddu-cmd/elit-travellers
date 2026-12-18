# ELITE TRAVELLERS — Full-Stack AI Travel Platform

ELITE TRAVELLERS is an AI-powered multi-agent travel planning ecosystem built for solo travellers and groups — featuring INR (`₹`) domestic India intelligence, multimodal transport links (Flights, IRCTC Trains, RedBus Buses, Car Rentals), Google Maps Satellite Explorer & live GPS sharing, real-time WebSocket group chat with voting, and a 6-category Smart Budget Planner.

---

## Project Structure

- `src/` — React + TypeScript + Tailwind CSS frontend (preserving the Santorini sunset glassmorphism design)
- `server.ts` & `server/` — Full-stack Node/Express + WebSocket + Gemini Interactions API server (runs on port `3000`)
- `backend/` — Complete Python **FastAPI + PostgreSQL + SQLAlchemy + LangGraph + Groq** backend package

---

## Step-by-Step Setup (Python FastAPI + PostgreSQL Backend)

### 1. Install Python Dependencies
```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Configure Environment Variables
```bash
cp .env.example .env
```
Edit `backend/.env` and add your keys:
- `GROQ_API_KEY` (for LangChain + LangGraph + Groq LLM)
- `AVIATIONSTACK_API_KEY` (for live flight schedule data)
- `TAVILY_API_KEY` (for travel research)
- `MAPBOX_ACCESS_TOKEN` / `VITE_GOOGLE_MAPS_API_KEY` (for maps)
- `DATABASE_URL` (PostgreSQL connection string)
- `SECRET_KEY` (random JWT secret)

### 3. Create the PostgreSQL Database
Make sure PostgreSQL is installed and running, then run:
```bash
psql -U postgres -c "CREATE DATABASE elite_travellers;"
```
SQLAlchemy automatically creates all 13 tables (`users`, `user_profiles`, `travel_groups`, `group_members`, `group_messages`, `group_preferences`, `trips`, `itineraries`, `transport_searches`, `saved_destinations`, `budget_breakdowns`, `conversation_history`, `workflow_checkpoints`) when FastAPI starts.

### 4. Start the FastAPI Backend
```bash
uvicorn main:app --reload --port 8000
```
API docs will be available at `http://localhost:8000/docs`.

### 5. Connect & Run the Frontend Locally
From the repository root:
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.
