"""Community: meet people near you who share a skin condition.

Privacy model
* Opt-in. Nothing is visible until a user joins, and they can hide themselves or leave anytime.
* City-level only. We store the city centre plus a random 0.6–3 km offset picked once at join
  time, so a pin can never be traced to a home. Distances are rounded.
* Messages only flow over accepted connections. Anyone can block or report.
"""
from __future__ import annotations

import math
import random
import uuid
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session

from ..auth import current_user
from ..config import settings
from ..db import CirclePost, CommunityProfile, Connection, Message, Profile, Report, get_db, utcnow

router = APIRouter(prefix="/v1/community", tags=["community"])

CONDITIONS = ["Acne", "Eczema", "Rosacea", "Psoriasis", "Hyperpigmentation", "Sensitive Skin", "Dry Skin", "Oily Skin"]

CITIES: dict[str, tuple[float, float]] = {
    "Austin, TX": (30.2672, -97.7431), "Dallas, TX": (32.7767, -96.7970), "Houston, TX": (29.7604, -95.3698),
    "San Antonio, TX": (29.4241, -98.4936), "College Station, TX": (30.6280, -96.3344),
    "New York, NY": (40.7128, -74.0060), "Los Angeles, CA": (34.0522, -118.2437), "San Francisco, CA": (37.7749, -122.4194),
    "San Jose, CA": (37.3382, -121.8863), "San Diego, CA": (32.7157, -117.1611), "Seattle, WA": (47.6062, -122.3321),
    "Portland, OR": (45.5152, -122.6784), "Chicago, IL": (41.8781, -87.6298), "Boston, MA": (42.3601, -71.0589),
    "Miami, FL": (25.7617, -80.1918), "Orlando, FL": (28.5383, -81.3792), "Atlanta, GA": (33.7490, -84.3880),
    "Denver, CO": (39.7392, -104.9903), "Phoenix, AZ": (33.4484, -112.0740), "Las Vegas, NV": (36.1699, -115.1398),
    "Salt Lake City, UT": (40.7608, -111.8910), "Philadelphia, PA": (39.9526, -75.1652), "Pittsburgh, PA": (40.4406, -79.9959),
    "Washington, DC": (38.9072, -77.0369), "Nashville, TN": (36.1627, -86.7816), "Charlotte, NC": (35.2271, -80.8431),
    "Raleigh, NC": (35.7796, -78.6382), "Minneapolis, MN": (44.9778, -93.2650), "Detroit, MI": (42.3314, -83.0458),
    "Columbus, OH": (39.9612, -82.9988),
}


# ---------------------------------------------------------------- helpers
def km_between(a: tuple[float, float], b: tuple[float, float]) -> float:
    la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def fuzz(lat: float, lng: float, rng: random.Random) -> tuple[float, float]:
    """City centre + a random 0.6-3 km offset, so pins never point at a home."""
    d, ang = rng.uniform(0.6, 3.0), rng.uniform(0, 2 * math.pi)
    return (lat + (d / 111.0) * math.cos(ang), lng + (d / (111.0 * math.cos(math.radians(lat)))) * math.sin(ang))


def nearest_city(lat: float, lng: float) -> str:
    return min(CITIES, key=lambda c: km_between((lat, lng), CITIES[c]))


def my_profile(db: Session, user: Profile) -> CommunityProfile:
    cp = db.get(CommunityProfile, user.id)
    if cp is None:
        raise HTTPException(409, "Join the community first.")
    return cp


def pair(db: Session, a: uuid.UUID, b: uuid.UUID) -> Connection | None:
    return db.query(Connection).filter(or_(and_(Connection.requester_id == a, Connection.addressee_id == b),
                                           and_(Connection.requester_id == b, Connection.addressee_id == a))).first()


def other_id(c: Connection, me: uuid.UUID) -> uuid.UUID:
    return c.addressee_id if c.requester_id == me else c.requester_id


# ---------------------------------------------------------------- demo members (development only)
DEMO_PEOPLE = [
    ("Maya", ["Acne", "Sensitive Skin"], "Senior at UT. Two years into figuring out hormonal acne, happy to swap notes."),
    ("Jordan", ["Eczema"], "Eczema since I was a kid. Big on fragrance-free everything."),
    ("Priya", ["Hyperpigmentation", "Acne"], "Working on post-acne marks. Sunscreen evangelist."),
    ("Sam", ["Rosacea"], "Rosacea flares with heat and spicy food (so, all of Texas)."),
    ("Elena", ["Psoriasis"], "Psoriasis on scalp + elbows. Looking for a walking buddy who gets it."),
    ("Chris", ["Acne", "Oily Skin"], "Back on a simple routine after overdoing actives."),
    ("Aisha", ["Eczema", "Sensitive Skin"], "Nurse, hand eczema from all the washing. Ask me about barrier creams."),
    ("Leo", ["Rosacea", "Acne"], "Learning what triggers my skin one week at a time."),
    ("Hana", ["Hyperpigmentation", "Dry Skin"], "Melasma + dry skin combo. Love a good serum chat."),
    ("Marcus", ["Psoriasis", "Eczema"], "Started a monthly coffee meetup for skin stuff. Come through."),
]
DEMO_POSTS = {
    "Acne": ["Anyone else see their skin settle after cutting the routine down to 3 steps?",
             "Free skin-check event at the community clinic on Saturday, sharing in case it helps."],
    "Eczema": ["Winter flare season is here. What's your go-to for overnight?"],
    "Rosacea": ["Found a cafe with outdoor shade and no heat lamps. Small wins."],
    "Psoriasis": ["Low-key walking group Sunday mornings, all paces welcome."],
    "Hyperpigmentation": ["Six weeks of consistent SPF and the marks look softer in photos."],
    "Sensitive Skin": ["Patch testing saved me this week. Always patch test!"],
}
DEMO_REPLIES = ["Hey! So glad you reached out 😊", "Totally get that. What's been working for you lately?",
                "Want to grab coffee sometime this week? There's a quiet spot near campus."]


def ensure_demo_members(db: Session, city: str) -> None:
    if not settings.demo_community or settings.env == "production":
        return
    lat, lng = CITIES[city]
    if db.query(CommunityProfile).filter_by(city=city, is_demo=True).count() >= len(DEMO_PEOPLE):
        return
    rng = random.Random(city)
    authors = {}
    for i, (name, conds, bio) in enumerate(DEMO_PEOPLE):
        uid = uuid.uuid5(uuid.NAMESPACE_URL, f"skindex-demo:{city}:{i}")
        if db.get(Profile, uid) is None:
            db.add(Profile(id=uid, email=None, display_name=name))
            db.flush()
        if db.get(CommunityProfile, uid) is None:
            dlat, dlng = fuzz(lat, lng, rng)
            # spread demo people across the metro, not just downtown
            dlat += rng.uniform(-0.06, 0.06); dlng += rng.uniform(-0.07, 0.07)
            db.add(CommunityProfile(user_id=uid, handle=name, city=city, lat=dlat, lng=dlng, conditions=conds,
                                    bio=bio, visible=True, is_demo=True))
        for c in conds:
            authors.setdefault(c, uid)
    db.flush()
    if db.query(CirclePost).filter_by(city=city).count() == 0:
        for k, (cond, posts) in enumerate(DEMO_POSTS.items()):
            for j, body in enumerate(posts):
                db.add(CirclePost(city=city, condition=cond, author_id=authors.get(cond), body=body,
                                  created_at=utcnow() - timedelta(hours=3 + 7 * k + 2 * j)))
    db.commit()


# ---------------------------------------------------------------- schemas
class JoinIn(BaseModel):
    handle: str = Field(min_length=1, max_length=40)
    city: str
    conditions: list[str] = Field(min_length=1)
    bio: str = Field(default="", max_length=280)
    visible: bool = True

    @field_validator("city")
    @classmethod
    def _city(cls, v: str) -> str:
        if v not in CITIES:
            raise ValueError("Pick a city from the list.")
        return v

    @field_validator("conditions")
    @classmethod
    def _conds(cls, v: list[str]) -> list[str]:
        bad = [c for c in v if c not in CONDITIONS]
        if bad:
            raise ValueError(f"Unknown: {', '.join(bad)}")
        return list(dict.fromkeys(v))


def profile_out(cp: CommunityProfile) -> dict:
    return {"user_id": str(cp.user_id), "handle": cp.handle, "city": cp.city, "lat": cp.lat, "lng": cp.lng,
            "conditions": cp.conditions, "bio": cp.bio, "visible": cp.visible, "is_demo": cp.is_demo}


# ---------------------------------------------------------------- profile
@router.get("/options")
def options():
    return {"conditions": CONDITIONS, "cities": [{"name": c, "lat": la, "lng": lo} for c, (la, lo) in CITIES.items()]}


@router.get("/cities/nearest")
def city_near(lat: float, lng: float):
    """Snap a device location to the nearest supported city (the exact point is not stored)."""
    name = nearest_city(lat, lng)
    return {"name": name, "lat": CITIES[name][0], "lng": CITIES[name][1]}


@router.get("/me")
def get_me(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    cp = db.get(CommunityProfile, user.id)
    return profile_out(cp) if cp else None


@router.put("/me")
def join(body: JoinIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    cp = db.get(CommunityProfile, user.id)
    if cp is None or cp.city != body.city:
        lat, lng = fuzz(*CITIES[body.city], random.Random())
        if cp is None:
            cp = CommunityProfile(user_id=user.id, lat=lat, lng=lng)
            db.add(cp)
        else:
            cp.lat, cp.lng = lat, lng
    cp.handle, cp.city, cp.conditions, cp.bio, cp.visible = body.handle.strip(), body.city, body.conditions, body.bio.strip(), body.visible
    db.commit()
    ensure_demo_members(db, body.city)
    return profile_out(cp)


@router.delete("/me", status_code=204)
def leave(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    """Leave the community: removes your profile, connections, messages and posts."""
    db.query(CirclePost).filter_by(author_id=user.id).delete()
    conns = db.query(Connection).filter(or_(Connection.requester_id == user.id, Connection.addressee_id == user.id)).all()
    for c in conns:
        db.delete(c)
    cp = db.get(CommunityProfile, user.id)
    if cp:
        db.delete(cp)
    db.commit()


# ---------------------------------------------------------------- nearby
@router.get("/nearby")
def nearby(radius_km: float = Query(25, ge=1, le=200), condition: str | None = None,
           user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    me = my_profile(db, user)
    ensure_demo_members(db, me.city)
    conns = {other_id(c, user.id): c for c in
             db.query(Connection).filter(or_(Connection.requester_id == user.id, Connection.addressee_id == user.id))}
    out = []
    for cp in db.query(CommunityProfile).filter(CommunityProfile.visible.is_(True), CommunityProfile.user_id != user.id):
        c = conns.get(cp.user_id)
        if c and c.status == "blocked":
            continue
        if condition and condition not in cp.conditions:
            continue
        km = km_between((me.lat, me.lng), (cp.lat, cp.lng))
        if km > radius_km:
            continue
        out.append({**profile_out(cp),
                    "distance_mi": max(1.0, round(km * 0.621371 * 2) / 2),
                    "shared": [x for x in cp.conditions if x in me.conditions],
                    "connection": None if not c else {"id": c.id, "status": c.status,
                                                      "outgoing": c.requester_id == user.id}})
    out.sort(key=lambda p: (-len(p["shared"]), p["distance_mi"]))
    return {"me": profile_out(me), "people": out}


# ---------------------------------------------------------------- connections + chat
class ConnectIn(BaseModel):
    user_id: uuid.UUID
    note: str = Field(default="", max_length=280)


def conn_out(db: Session, c: Connection, me: uuid.UUID) -> dict:
    other = db.get(CommunityProfile, other_id(c, me))
    last = db.query(Message).filter_by(connection_id=c.id).order_by(Message.created_at.desc()).first()
    return {"id": c.id, "status": c.status, "outgoing": c.requester_id == me,
            "person": profile_out(other) if other else None,
            "last_message": None if not last else {"body": last.body, "mine": last.sender_id == me,
                                                   "created_at": last.created_at.isoformat()}}


@router.post("/connections", status_code=201)
def connect(body: ConnectIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    my_profile(db, user)
    if body.user_id == user.id:
        raise HTTPException(422, "That's you!")
    target = db.get(CommunityProfile, body.user_id)
    if target is None or not target.visible:
        raise HTTPException(404, "Person not found")
    c = pair(db, user.id, body.user_id)
    if c:
        if c.status == "blocked":
            raise HTTPException(404, "Person not found")
        if c.status == "pending" and c.addressee_id == user.id:  # they asked first: accept
            c.status = "accepted"
    else:
        c = Connection(requester_id=user.id, addressee_id=body.user_id)
        db.add(c)
        db.flush()
        if body.note.strip():
            db.add(Message(connection_id=c.id, sender_id=user.id, body=body.note.strip()))
        if target.is_demo and settings.env != "production":  # demo members say yes right away
            c.status = "accepted"
            db.add(Message(connection_id=c.id, sender_id=target.user_id, body=DEMO_REPLIES[0]))
    db.commit()
    return conn_out(db, c, user.id)


@router.get("/connections")
def connections(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(Connection).filter(or_(Connection.requester_id == user.id, Connection.addressee_id == user.id),
                                       Connection.status.in_(["pending", "accepted"])).order_by(Connection.created_at.desc())
    return [conn_out(db, c, user.id) for c in rows]


def owned_conn(db: Session, user: Profile, cid: int) -> Connection:
    c = db.get(Connection, cid)
    if c is None or user.id not in (c.requester_id, c.addressee_id):
        raise HTTPException(404, "Conversation not found")
    return c


@router.post("/connections/{cid}/accept")
def accept(cid: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    return respond(cid, "accept", user, db)


@router.post("/connections/{cid}/decline")
def decline(cid: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    return respond(cid, "decline", user, db)


@router.post("/connections/{cid}/block")
def block(cid: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    return respond(cid, "block", user, db)


def respond(cid: int, action: str, user: Profile, db: Session):
    c = owned_conn(db, user, cid)
    if action == "accept" and c.addressee_id == user.id and c.status == "pending":
        c.status = "accepted"
    elif action == "decline" and c.addressee_id == user.id and c.status == "pending":
        c.status = "declined"
    elif action == "block":
        c.status, c.blocked_by = "blocked", user.id
    else:
        raise HTTPException(422, "Can't do that")
    db.commit()
    return conn_out(db, c, user.id)


class MessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


@router.get("/connections/{cid}/messages")
def messages(cid: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    c = owned_conn(db, user, cid)
    rows = db.query(Message).filter_by(connection_id=c.id).order_by(Message.created_at, Message.id).all()
    return {"connection": conn_out(db, c, user.id),
            "messages": [{"id": m.id, "body": m.body, "mine": m.sender_id == user.id, "created_at": m.created_at.isoformat()}
                         for m in rows]}


@router.post("/connections/{cid}/messages", status_code=201)
def send(cid: int, body: MessageIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    c = owned_conn(db, user, cid)
    if c.status != "accepted":
        raise HTTPException(409, "You can message once they accept.")
    db.add(Message(connection_id=c.id, sender_id=user.id, body=body.body.strip()))
    other = db.get(CommunityProfile, other_id(c, user.id))
    if other and other.is_demo and settings.env != "production":
        n = db.query(Message).filter_by(connection_id=c.id, sender_id=other.user_id).count()
        if n < len(DEMO_REPLIES):
            db.add(Message(connection_id=c.id, sender_id=other.user_id, body=DEMO_REPLIES[n]))
    db.commit()
    return messages(cid, user, db)


# ---------------------------------------------------------------- circles
class PostIn(BaseModel):
    body: str = Field(min_length=1, max_length=1000)


@router.get("/circles")
def circles(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    me = my_profile(db, user)
    ensure_demo_members(db, me.city)
    members = db.query(CommunityProfile).filter_by(city=me.city, visible=True).all()
    posts = dict(db.query(CirclePost.condition, func.count(CirclePost.id)).filter_by(city=me.city).group_by(CirclePost.condition))
    out = [{"condition": c, "members": sum(c in m.conditions for m in members), "posts": posts.get(c, 0),
            "joined": c in me.conditions} for c in CONDITIONS]
    out.sort(key=lambda x: (not x["joined"], -x["members"]))
    return {"city": me.city, "circles": out}


@router.get("/circles/{condition}/posts")
def circle_posts(condition: str, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    me = my_profile(db, user)
    rows = db.query(CirclePost).filter_by(city=me.city, condition=condition).order_by(CirclePost.created_at.desc()).limit(50).all()
    authors = {cp.user_id: cp for cp in db.query(CommunityProfile).filter(CommunityProfile.user_id.in_({r.author_id for r in rows}))}
    return [{"id": r.id, "body": r.body, "created_at": r.created_at.isoformat(), "mine": r.author_id == user.id,
             "author": profile_out(authors[r.author_id]) if r.author_id in authors else None} for r in rows]


@router.post("/circles/{condition}/posts", status_code=201)
def post(condition: str, body: PostIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    me = my_profile(db, user)
    if condition not in CONDITIONS:
        raise HTTPException(404, "Circle not found")
    db.add(CirclePost(city=me.city, condition=condition, author_id=user.id, body=body.body.strip()))
    db.commit()
    return circle_posts(condition, user, db)


# ---------------------------------------------------------------- safety
class ReportIn(BaseModel):
    user_id: uuid.UUID
    reason: str = Field(min_length=3, max_length=500)


@router.post("/report", status_code=201)
def report(body: ReportIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    db.add(Report(reporter_id=user.id, target_id=body.user_id, reason=body.reason.strip()))
    c = pair(db, user.id, body.user_id)
    if c:  # reporting also blocks
        c.status, c.blocked_by = "blocked", user.id
    db.commit()
    return {"ok": True}
