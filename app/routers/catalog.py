from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import current_user
from ..db import CabinetItem, Preferences, Product, Profile, get_db
from ..schemas import (FEELS, GOALS, INGREDIENTS, CabinetAdd, PreferencesIn, PreferencesOut, ProductOut,
                       QuizOptions, RecommendedProduct)

router = APIRouter(prefix="/v1")


# ---------- skin quiz ----------
@router.get("/quiz/options", response_model=QuizOptions, tags=["skin quiz"])
def quiz_options():
    return QuizOptions(goals=GOALS, ingredients=INGREDIENTS, feels=FEELS)


@router.get("/preferences", response_model=PreferencesOut, tags=["skin quiz"])
def get_preferences(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    p = db.get(Preferences, user.id)
    return PreferencesOut() if p is None else _out(p)


def _out(p: Preferences) -> PreferencesOut:
    return PreferencesOut(goals=p.goals, ingredients=p.ingredients, skin_type=p.skin_type,
                          concerns=p.concerns or [], sensitivity=p.sensitivity, main_goal=p.main_goal,
                          updated_at=p.updated_at)


@router.put("/preferences", response_model=PreferencesOut, tags=["skin quiz"])
def save_preferences(body: PreferencesIn, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    p = db.get(Preferences, user.id) or Preferences(user_id=user.id)
    p.goals, p.ingredients = body.derived_goals(), body.ingredients
    p.skin_type, p.concerns, p.sensitivity, p.main_goal = body.skin_type, body.concerns, body.sensitivity, body.main_goal
    db.add(p)
    db.commit()
    db.refresh(p)
    return _out(p)


# ---------- products ----------
@router.get("/products", response_model=list[ProductOut], tags=["products"])
def list_products(featured: bool | None = None, category: str | None = None, db: Session = Depends(get_db)):
    q = db.query(Product)
    if featured is not None:
        q = q.filter(Product.featured == featured)
    if category:
        q = q.filter(Product.category == category)
    return q.order_by(Product.shelf, Product.id).all()


@router.get("/products/recommended", response_model=list[RecommendedProduct], tags=["products"])
def recommended(limit: int = Query(6, ge=1, le=50), user: Profile = Depends(current_user),
                db: Session = Depends(get_db)):
    """+3 per preferred ingredient the product contains, +2 per quiz goal it targets."""
    p = db.get(Preferences, user.id)
    goals, ings = set(p.goals if p else []), set(p.ingredients if p else [])
    ranked = []
    for prod in db.query(Product).all():
        g = [x for x in prod.goals if x in goals]
        i = [x for x in prod.key_ingredients if x in ings]
        score = 2 * len(g) + 3 * len(i)
        if score == 0 and (goals or ings):
            continue
        ranked.append(RecommendedProduct(**ProductOut.model_validate(prod).model_dump(), score=score,
                                         reasons=[f"Has {x}" for x in i] + [f"Helps {x.lower()}" for x in g]))
    ranked.sort(key=lambda r: (-r.score, r.id))
    return ranked[:limit]


@router.get("/products/{slug}", response_model=ProductOut, tags=["products"])
def get_product(slug: str, db: Session = Depends(get_db)):
    prod = db.query(Product).filter_by(slug=slug).one_or_none()
    if prod is None:
        raise HTTPException(404, "Product not found")
    return prod


# ---------- the user's cabinet ----------
@router.get("/cabinet", response_model=list[ProductOut], tags=["cabinet"])
def my_cabinet(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    return [c.product for c in db.query(CabinetItem).filter_by(user_id=user.id).order_by(CabinetItem.added_at)]


@router.post("/cabinet", response_model=list[ProductOut], status_code=201, tags=["cabinet"])
def add_to_cabinet(body: CabinetAdd, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    if db.get(Product, body.product_id) is None:
        raise HTTPException(404, "Product not found")
    db.add(CabinetItem(user_id=user.id, product_id=body.product_id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # already in the cabinet
    return my_cabinet(user, db)


@router.delete("/cabinet/{product_id}", status_code=204, tags=["cabinet"])
def remove_from_cabinet(product_id: int, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    db.query(CabinetItem).filter_by(user_id=user.id, product_id=product_id).delete()
    db.commit()
