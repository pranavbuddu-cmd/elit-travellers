import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import ConversationHistory, Trip, WorkflowCheckpoint
from schemas import ChatMessageRequest, TripPlanRequest
from agents.orchestrator import build_travel_workflow

router = APIRouter(prefix="/api", tags=["Trips & AI"])


@router.get("/trips")
def list_trips(db: Session = Depends(get_db)):
    trips = db.query(Trip).order_by(Trip.created_at.desc()).all()
    return {"trips": trips}


@router.post("/ai/plan")
def create_ai_trip_plan(payload: TripPlanRequest, db: Session = Depends(get_db)):
    is_india = any(
        kw in f"{payload.origin} {payload.destination}".lower()
        for kw in ["india", "goa", "nellore", "delhi", "mumbai", "jaipur", "kerala", "manali"]
    )
    currency = "INR" if is_india else "USD"
    budget_cap = payload.custom_budget_cap or (16000.0 * payload.travellers if is_india else 600.0 * payload.travellers)

    workflow = build_travel_workflow()
    result = workflow.invoke(
        {
            "origin": payload.origin,
            "destination": payload.destination,
            "days": payload.days,
            "travellers": payload.travellers,
            "budget_tier": payload.budget_tier,
            "budget_cap": budget_cap,
            "currency": currency,
            "preferences": payload.preferences,
            "agent_outputs": {},
            "final_plan": {},
        }
    )

    trip_id = f"trip-{uuid.uuid4().hex[:8]}"
    trip = Trip(
        id=trip_id,
        title=f"{payload.origin + ' to ' if payload.origin else ''}{payload.destination}",
        origin=payload.origin,
        destination=payload.destination,
        start_date=payload.start_date,
        end_date=payload.end_date,
        days=payload.days,
        travellers=payload.travellers,
        budget_tier=payload.budget_tier,
        budget_cap=budget_cap,
        currency=currency,
    )
    db.add(trip)
    db.add(
        WorkflowCheckpoint(
            thread_id=trip_id,
            step_name="recommendation_agent",
            state_snapshot=result.get("final_plan", {}),
        )
    )
    db.commit()
    return {"trip_id": trip_id, "plan": result.get("final_plan", {}), "agent_trace": result.get("agent_outputs", {})}


@router.post("/ai/chat")
def chat_with_assistant(payload: ChatMessageRequest, db: Session = Depends(get_db)):
    if not payload.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")
    db.add(ConversationHistory(thread_id=payload.thread_id, role="user", content=payload.message))
    db.commit()
    return {"thread_id": payload.thread_id, "status": "saved"}
