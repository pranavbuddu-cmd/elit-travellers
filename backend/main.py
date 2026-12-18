import os
import uuid
from fastapi import Depends, FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from authentication import create_access_token, get_current_user, hash_password, verify_password
from database import Base, engine, get_db
from models import User, UserProfile
from routers import groups, transport, trips
from schemas import UserLogin, UserRegister
from websockets.manager import ws_manager

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="ELITE TRAVELLERS API",
    description="Multi-agent AI travel platform backend powered by FastAPI, PostgreSQL, LangGraph, and Groq.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(trips.router)
app.include_router(groups.router)
app.include_router(transport.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "ELITE TRAVELLERS FastAPI"}


@app.post("/api/auth/register")
def register(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    user_id = f"usr-{uuid.uuid4().hex[:8]}"
    user = User(
        id=user_id,
        name=payload.name.strip(),
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
    )
    profile = UserProfile(user_id=user_id, home_city=payload.home_city or "Hyderabad, India")
    db.add(user)
    db.add(profile)
    db.commit()
    token = create_access_token({"user_id": user.id, "email": user.email, "name": user.name})
    return {"token": token, "user": {"id": user.id, "name": user.name, "email": user.email}}


@app.post("/api/auth/login")
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token({"user_id": user.id, "email": user.email, "name": user.name})
    return {"token": token, "user": {"id": user.id, "name": user.name, "email": user.email}}


@app.get("/api/auth/me")
def me(current_user: dict = Depends(get_current_user)):
    return {"user": current_user}


@app.websocket("/ws/groups/{group_id}")
async def group_websocket(websocket: WebSocket, group_id: str):
    await ws_manager.connect(group_id, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            await ws_manager.broadcast(group_id, data)
    except WebSocketDisconnect:
        ws_manager.disconnect(group_id, websocket)
