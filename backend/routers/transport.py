import os
import httpx
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models import TransportSearch
from schemas import TransportSearchRequest

router = APIRouter(prefix="/api/transport", tags=["Transport"])


@router.post("/search")
async def search_transport(payload: TransportSearchRequest, db: Session = Depends(get_db)):
    db.add(
        TransportSearch(
            origin=payload.origin,
            destination=payload.destination,
            mode=payload.mode,
            travel_date=payload.date,
        )
    )
    db.commit()

    aviation_key = os.getenv("AVIATIONSTACK_API_KEY")
    live_flights = []
    live_available = False

    if payload.mode == "flight" and aviation_key:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "http://api.aviationstack.com/v1/flights",
                params={"access_key": aviation_key, "limit": 5},
            )
            if resp.status_code == 200:
                live_flights = resp.json().get("data", [])
                live_available = len(live_flights) > 0

    return {
        "mode": payload.mode,
        "origin": payload.origin,
        "destination": payload.destination,
        "live_api_available": live_available,
        "live_flights": live_flights,
        "official_links": {
            "irctc": "https://www.irctc.co.in/nget/train-search",
            "redbus": "https://www.redbus.in/",
            "google_flights": "https://www.google.com/travel/flights",
            "zoomcar": "https://www.zoomcar.com/",
        },
    }
