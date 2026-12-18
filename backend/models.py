from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    profile = relationship("UserProfile", back_populates="user", uselist=False)
    trips = relationship("Trip", back_populates="user")


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), unique=True)
    avatar_url = Column(Text, default="")
    home_city = Column(String(120), default="Hyderabad, India")
    preferred_currency = Column(String(10), default="INR")
    preferences = Column(JSON, default=list)
    saved_destinations = Column(JSON, default=list)

    user = relationship("User", back_populates="profile")


class TravelGroup(Base):
    __tablename__ = "travel_groups"

    id = Column(String, primary_key=True, index=True)
    name = Column(String(180), nullable=False)
    invite_code = Column(String(32), unique=True, index=True, nullable=False)
    destination = Column(String(180), nullable=False)
    currency = Column(String(10), default="INR")
    created_at = Column(DateTime, default=datetime.utcnow)


class GroupMember(Base):
    __tablename__ = "group_members"

    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(String, ForeignKey("travel_groups.id"), index=True)
    user_id = Column(String, index=True)
    name = Column(String(120), nullable=False)
    role = Column(String(20), default="member")
    budget_preference = Column(Float, default=15000.0)


class GroupPreference(Base):
    __tablename__ = "group_preferences"

    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(String, ForeignKey("travel_groups.id"), index=True)
    member_id = Column(String, nullable=False)
    likes = Column(JSON, default=list)
    dislikes = Column(JSON, default=list)


class GroupMessage(Base):
    __tablename__ = "group_messages"

    id = Column(String, primary_key=True, index=True)
    group_id = Column(String, ForeignKey("travel_groups.id"), index=True)
    sender_id = Column(String, nullable=False)
    sender_name = Column(String(120), nullable=False)
    is_ai = Column(Boolean, default=False)
    text = Column(Text, nullable=False)
    image_url = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)


class Trip(Base):
    __tablename__ = "trips"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    title = Column(String(200), nullable=False)
    origin = Column(String(120), default="")
    destination = Column(String(120), nullable=False)
    start_date = Column(String(32), default="")
    end_date = Column(String(32), default="")
    days = Column(Integer, default=4)
    travellers = Column(Integer, default=2)
    budget_tier = Column(String(32), default="mid")
    budget_cap = Column(Float, default=25000.0)
    currency = Column(String(10), default="INR")
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="trips")


class Itinerary(Base):
    __tablename__ = "itineraries"

    id = Column(String, primary_key=True, index=True)
    trip_id = Column(String, ForeignKey("trips.id"), index=True)
    summary = Column(Text, default="")
    days_json = Column(JSON, default=list)
    highlights = Column(JSON, default=list)


class TransportSearch(Base):
    __tablename__ = "transport_searches"

    id = Column(Integer, primary_key=True, index=True)
    origin = Column(String(120), nullable=False)
    destination = Column(String(120), nullable=False)
    mode = Column(String(32), nullable=False)
    travel_date = Column(String(32), default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class SavedDestination(Base):
    __tablename__ = "saved_destinations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), index=True)
    destination_name = Column(String(160), nullable=False)
    country = Column(String(80), default="India")
    notes = Column(Text, default="")


class BudgetBreakdownRecord(Base):
    __tablename__ = "budget_breakdowns"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(String, ForeignKey("trips.id"), unique=True)
    currency = Column(String(10), default="INR")
    transportation = Column(Float, default=0.0)
    accommodation = Column(Float, default=0.0)
    food = Column(Float, default=0.0)
    activities = Column(Float, default=0.0)
    local_transport = Column(Float, default=0.0)
    additional = Column(Float, default=0.0)
    total_cost = Column(Float, default=0.0)


class ConversationHistory(Base):
    __tablename__ = "conversation_history"

    id = Column(Integer, primary_key=True, index=True)
    thread_id = Column(String(120), index=True, nullable=False)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class WorkflowCheckpoint(Base):
    __tablename__ = "workflow_checkpoints"

    id = Column(Integer, primary_key=True, index=True)
    thread_id = Column(String(120), index=True, nullable=False)
    step_name = Column(String(80), nullable=False)
    state_snapshot = Column(JSON, default=dict)
    updated_at = Column(DateTime, default=datetime.utcnow)
