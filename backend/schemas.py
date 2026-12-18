from typing import Any, List, Optional
from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6)
    home_city: Optional[str] = "Hyderabad, India"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TripPlanRequest(BaseModel):
    origin: str = ""
    destination: str
    start_date: str = ""
    end_date: str = ""
    days: int = Field(default=4, ge=1, le=30)
    travellers: int = Field(default=2, ge=1, le=30)
    budget_tier: str = "mid"
    custom_budget_cap: Optional[float] = None
    preferences: str = ""


class ChatMessageRequest(BaseModel):
    thread_id: str = "default-thread"
    message: str
    trip_context: Optional[dict[str, Any]] = None


class GroupCreateRequest(BaseModel):
    name: str
    destination: str
    creator_name: str = "Trip Host"
    budget_preference: float = 15000.0
    likes: List[str] = []
    dislikes: List[str] = []


class GroupJoinRequest(BaseModel):
    invite_code: str
    member_name: str
    budget_preference: float = 15000.0
    likes: List[str] = []
    dislikes: List[str] = []


class TransportSearchRequest(BaseModel):
    origin: str
    destination: str
    date: str = ""
    mode: str = "flight"
    travellers: int = 1
