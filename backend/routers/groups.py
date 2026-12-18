import secrets
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import GroupMember, GroupPreference, TravelGroup
from schemas import GroupCreateRequest, GroupJoinRequest

router = APIRouter(prefix="/api/groups", tags=["Group Travel"])


@router.get("")
def get_groups(db: Session = Depends(get_db)):
    groups = db.query(TravelGroup).order_by(TravelGroup.created_at.desc()).all()
    return {"groups": groups}


@router.post("")
def create_group(payload: GroupCreateRequest, db: Session = Depends(get_db)):
    group_id = f"grp-{uuid.uuid4().hex[:8]}"
    invite_code = f"ELITE-{secrets.token_hex(2).upper()}"
    is_india = "india" in payload.destination.lower() or "goa" in payload.destination.lower()
    group = TravelGroup(
        id=group_id,
        name=payload.name,
        invite_code=invite_code,
        destination=payload.destination,
        currency="INR" if is_india else "USD",
    )
    db.add(group)
    member_id = f"u-{uuid.uuid4().hex[:6]}"
    db.add(
        GroupMember(
            group_id=group_id,
            user_id=member_id,
            name=payload.creator_name,
            role="admin",
            budget_preference=payload.budget_preference,
        )
    )
    db.add(
        GroupPreference(
            group_id=group_id,
            member_id=member_id,
            likes=payload.likes,
            dislikes=payload.dislikes,
        )
    )
    db.commit()
    return {"group": group, "invite_code": invite_code}


@router.post("/join")
def join_group(payload: GroupJoinRequest, db: Session = Depends(get_db)):
    group = (
        db.query(TravelGroup)
        .filter(TravelGroup.invite_code == payload.invite_code.strip().upper())
        .first()
    )
    if not group:
        raise HTTPException(status_code=404, detail="Invite code not found")
    member_id = f"u-{uuid.uuid4().hex[:6]}"
    db.add(
        GroupMember(
            group_id=group.id,
            user_id=member_id,
            name=payload.member_name,
            role="member",
            budget_preference=payload.budget_preference,
        )
    )
    db.commit()
    return {"group": group, "member_id": member_id}
