"""Starter product catalog. Replace with real partner data before launch.

Run `python -m app.seed` after migrations to (re)load it; it upserts by slug, so it's safe to rerun.
"""
from sqlalchemy.orm import Session

from .db import Product, SessionLocal

PRODUCTS = [
    dict(slug="cerave-daily-moisturizing-lotion", brand="CeraVe", name="Daily Moisturizing Lotion",
         category="moisturizer", short_name="Moisturizer", size="12 fl oz / 355 mL", shelf=0,
         description="Lightweight, oil-free body and face lotion with three essential ceramides that "
                     "helps restore the skin's protective barrier.",
         key_ingredients=["Ceramides", "Hyaluronic Acid"],
         goals=["Hydrate Skin", "Maintain Healthy Skin", "Reduce Flakiness", "Soothe Sensitive Skin"]),
    dict(slug="cetaphil-gentle-skin-cleanser", brand="Cetaphil", name="Gentle Skin Cleanser",
         category="cleanser", short_name="Gentle Cleanser", size="16 fl oz / 473 mL", shelf=0,
         description="Soap-free, fragrance-free daily cleanser for sensitive skin.",
         key_ingredients=["Niacinamide"],
         goals=["Soothe Sensitive Skin", "Maintain Healthy Skin"]),
    dict(slug="aquaphor-healing-ointment", brand="Aquaphor", name="Healing Ointment",
         category="ointment", short_name="Ointment", size="1.75 oz", shelf=0,
         description="Occlusive ointment for very dry, cracked or irritated patches.",
         key_ingredients=[], goals=["Reduce Flakiness", "Hydrate Skin"]),
    dict(slug="the-ordinary-niacinamide-zinc", brand="The Ordinary", name="Niacinamide 10% + Zinc 1%",
         category="serum", short_name="Niacinamide Serum", size="30 mL", shelf=0,
         description="Water-based serum aimed at blemishes and visible oil.",
         key_ingredients=["Niacinamide"],
         goals=["Clearer Skin", "Reduce Breakouts", "Prevent Acne", "Smooth Skin Texture"]),
    dict(slug="the-ordinary-hyaluronic-acid-b5", brand="The Ordinary", name="Hyaluronic Acid 2% + B5",
         category="serum", short_name="Hydrating Serum", size="30 mL", shelf=1,
         description="Hydration serum layered under moisturizer.",
         key_ingredients=["Hyaluronic Acid"], goals=["Hydrate Skin", "Maintain Healthy Skin"]),
    dict(slug="cerave-renewing-sa-cleanser", brand="CeraVe", name="Renewing SA Cleanser",
         category="cleanser", short_name="Exfoliating Cleanser", size="8 fl oz / 237 mL", shelf=1,
         description="Exfoliating cleanser for rough, bumpy texture.",
         key_ingredients=["Salicylic Acid", "Ceramides", "Hyaluronic Acid"],
         goals=["Smooth Skin Texture", "Reduce Breakouts", "Clearer Skin"]),
    dict(slug="lrp-toleriane-double-repair", brand="La Roche-Posay", name="Toleriane Double Repair Face Moisturizer",
         category="moisturizer", short_name="Face Moisturizer", size="2.5 fl oz / 75 mL", shelf=1,
         description="Barrier-repair face moisturizer for sensitive skin.",
         key_ingredients=["Ceramides", "Niacinamide"],
         goals=["Soothe Sensitive Skin", "Hydrate Skin", "Reduce Redness"]),
    dict(slug="eltamd-uv-clear-spf46", brand="EltaMD", name="UV Clear Broad-Spectrum SPF 46",
         category="sunscreen", short_name="Sunscreen", size="1.7 oz", shelf=1,
         description="Mineral-based facial sunscreen often recommended for acne-prone and rosacea-prone skin.",
         key_ingredients=["Zinc Oxide", "Niacinamide", "Lactic Acid"],
         goals=["Reduce Redness", "Maintain Healthy Skin", "Even Out Skin Tone"]),
    dict(slug="the-ordinary-retinol-0-5", brand="The Ordinary", name="Retinol 0.5% in Squalane",
         category="serum", short_name="Retinol", size="30 mL", shelf=2,
         description="Night-time retinoid serum. Start a few nights a week.",
         key_ingredients=["Retinol"],
         goals=["Minimize Wrinkles", "Smooth Skin Texture", "Improve Skin Firmness"]),
    dict(slug="paulas-choice-bha-exfoliant", brand="Paula's Choice", name="Skin Perfecting 2% BHA Liquid Exfoliant",
         category="exfoliant", short_name="BHA Exfoliant", size="4 fl oz / 118 mL", shelf=2,
         description="Leave-on exfoliant for clogged pores and blackheads.",
         key_ingredients=["Salicylic Acid"],
         goals=["Clearer Skin", "Reduce Breakouts", "Prevent Acne", "Smooth Skin Texture"]),
    dict(slug="vitamin-c-serum", brand="TruSkin", name="Vitamin C Facial Serum",
         category="serum", short_name="Vitamin C Serum", size="1 fl oz / 30 mL", shelf=2,
         description="Morning antioxidant serum.",
         key_ingredients=["Vitamin C", "Hyaluronic Acid", "Aloe Vera"],
         goals=["Even Out Skin Tone", "Maintain Healthy Skin"]),
    dict(slug="peptide-firming-cream", brand="Skindex Partner", name="Peptide Firming Cream",
         category="moisturizer", short_name="Peptide Cream", size="1.7 oz", shelf=2,
         description="Placeholder partner product: richer night cream with peptides.",
         key_ingredients=["Peptides", "Ceramides"],
         goals=["Improve Skin Firmness", "Minimize Wrinkles", "Hydrate Skin"]),
]


def seed(db: Session) -> int:
    n = 0
    for data in PRODUCTS:
        prod = db.query(Product).filter_by(slug=data["slug"]).one_or_none()
        if prod is None:
            db.add(Product(**data))
            n += 1
        else:
            for k, v in data.items():
                setattr(prod, k, v)
    db.commit()
    return n


if __name__ == "__main__":
    with SessionLocal() as db:
        added = seed(db)
    print(f"Seeded {added} new products ({len(PRODUCTS)} total in catalog).")
