"""The Derm Cabinet catalog: the products shown in the cabinet artwork, shelf by shelf.

Copy here is starter text. Confirm names, sizes, descriptions and ingredients with each
brand or partner dermatologist before launch. Runs on every startup (upsert by slug), so
editing this file and redeploying updates the catalog. Products no longer listed here stay
in the database (old check-ins may reference them) but are hidden from the cabinet.

Run by hand with:  python -m app.seed
"""
from sqlalchemy.orm import Session

from .db import Product, SessionLocal


def p(slug, brand, name, category, short_name, shelf, description, key_ingredients=(), goals=(), size=""):
    return dict(slug=slug, brand=brand, name=name, category=category, short_name=short_name, shelf=shelf,
                description=description, key_ingredients=list(key_ingredients), goals=list(goals), size=size,
                featured=True)


PRODUCTS = [
    # ---- top shelf ----
    p("cerave-daily-moisturizing-lotion", "CeraVe", "Daily Moisturizing Lotion", "moisturizer", "Body and Face Lotion", 0,
      "A lightweight, oil-free moisturizer with three essential ceramides that locks in skin's moisture and helps "
      "restore the skin's protective barrier.",
      ["Ceramides", "Hyaluronic Acid"],
      ["Hydrate Skin", "Maintain Healthy Skin", "Reduce Flakiness", "Soothe Sensitive Skin"], "12 fl oz / 355 mL"),
    p("aquaphor-healing-ointment", "Aquaphor", "Healing Ointment", "ointment", "Advanced Therapy", 0,
      "A protective ointment for very dry, cracked or irritated skin.",
      ["Petrolatum", "Panthenol", "Glycerin"], ["Reduce Flakiness", "Hydrate Skin"]),
    p("herbivore-green-magic", "Herbivore", "Green Magic", "serum", "Soothing Serum", 0,
      "A calming serum for stressed, sensitive skin.",
      ["Ceramides", "Cucumber"], ["Soothe Sensitive Skin", "Reduce Redness", "Hydrate Skin"]),
    p("the-ordinary-glycolic-acid-toner", "The Ordinary", "Glycolic Acid 7% Exfoliating Toner", "toner", "Exfoliating Toner", 0,
      "An exfoliating toner for smoother, more even-looking skin. Best used in the evening.",
      ["Glycolic Acid"], ["Smooth Skin Texture", "Even Out Skin Tone", "Clearer Skin"]),
    p("glow-recipe-watermelon-toner", "Glow Recipe", "Watermelon Glow PHA + BHA Pore-Tight Toner", "toner", "Pore-Tight Toner", 0,
      "A gentle exfoliating toner for the look of smaller pores and smoother skin.",
      ["Watermelon Extract", "PHA", "BHA"], ["Clearer Skin", "Smooth Skin Texture", "Reduce Breakouts"]),
    p("partner-face-oil", "Skindex Partner", "Nourishing Face Oil", "oil", "Face Oil", 0,
      "Placeholder for a partner product. Replace with the real product's details.",
      [], ["Hydrate Skin", "Reduce Flakiness"]),
    # ---- middle shelf ----
    p("paul-mitchell-super-skinny-serum", "Paul Mitchell", "Super Skinny Serum", "haircare", "Smoothing Serum", 1,
      "A smoothing serum for frizz-prone hair.", [], []),
    p("neutrogena-hydro-boost-serum", "Neutrogena", "Hydro Boost Hydrating Serum", "serum", "Hydrating Serum", 1,
      "A lightweight serum that gives skin an instant boost of hydration.",
      ["Hyaluronic Acid"], ["Hydrate Skin", "Maintain Healthy Skin"]),
    p("neutrogena-hydro-boost-water-gel", "Neutrogena", "Hydro Boost Water Gel", "moisturizer", "Gel Moisturizer", 1,
      "An oil-free gel moisturizer that absorbs quickly.",
      ["Hyaluronic Acid"], ["Hydrate Skin", "Maintain Healthy Skin"]),
    p("bubble-cosmic-silk-toner", "Bubble", "Cosmic Silk Hydrating Milky Toner", "toner", "Milky Toner", 1,
      "A hydrating milky toner that preps skin for the rest of your routine.",
      [], ["Hydrate Skin", "Soothe Sensitive Skin"]),
    p("drunk-elephant-b-goldi-drops", "Drunk Elephant", "B-Goldi Bright Drops", "serum", "Bright Drops", 1,
      "Brightening drops for a more even-looking skin tone.",
      ["Niacinamide"], ["Even Out Skin Tone", "Maintain Healthy Skin"]),
    p("cetaphil-gentle-skin-cleanser", "Cetaphil", "Gentle Skin Cleanser", "cleanser", "Gentle Cleanser", 1,
      "A soap-free, fragrance-free daily cleanser for sensitive skin.",
      ["Niacinamide", "Panthenol", "Glycerin"], ["Soothe Sensitive Skin", "Maintain Healthy Skin"], "16 fl oz / 473 mL"),
    # ---- bottom shelf ----
    p("tower-28-sos-gel-cleanser", "Tower 28", "Daily Balancing Gel Cleanser", "cleanser", "SOS Gel Cleanser", 2,
      "A gentle daily cleanser with the power to do everything you want aka easily remove makeup, SPF, oils, and dirt, "
      "without burning eyes or leaving skin tight.",
      ["Water", "Niacinamide", "Aloe Barbadensis Leaf Juice"],
      ["Soothe Sensitive Skin", "Clearer Skin", "Maintain Healthy Skin"], "5 fl oz / 150 mL"),
    p("glow-recipe-niacinamide-drops", "Glow Recipe", "Watermelon Glow Niacinamide Drops", "serum", "Niacinamide Drops", 2,
      "Lightweight glow drops for a dewy, even-looking complexion.",
      ["Niacinamide", "Watermelon Extract"], ["Even Out Skin Tone", "Hydrate Skin"]),
    p("circe-phytofacial", "Circē", "PhytoFacial", "treatment", "PhytoFacial", 2,
      "Partner product. Add the brand's description and ingredients.", [], []),
    p("byoma-hydrating-serum", "BYOMA", "Hydrating Serum", "serum", "Hydrating Serum", 2,
      "A barrier-friendly serum for plump, hydrated-looking skin.",
      ["Hyaluronic Acid"], ["Hydrate Skin", "Maintain Healthy Skin"]),
    p("garnier-deep-pore-wash", "Garnier SkinActive", "Deep Pore Wash with Green Tea", "cleanser", "Pore Wash", 2,
      "A cleansing gel for oily, congested skin.",
      ["Green Tea"], ["Clearer Skin", "Reduce Breakouts", "Prevent Acne"]),
    p("la-mer-uv-fluid-spf50", "La Mer", "The SPF 50 UV Protecting Fluid", "sunscreen", "Sunscreen", 2,
      "Lightweight daily sun protection, SPF 50.", [], ["Maintain Healthy Skin", "Even Out Skin Tone"]),
    p("the-ordinary-hyaluronic-acid-b5", "The Ordinary", "Hyaluronic Acid 2% + B5", "serum", "HA Serum", 2,
      "A water-light serum that pulls moisture into skin and supports the barrier.",
      ["Hyaluronic Acid"], ["Hydrate Skin", "Reduce Flakiness", "Maintain Healthy Skin"], "30 ml"),
]


def seed(db: Session) -> int:
    added = 0
    slugs = {d["slug"] for d in PRODUCTS}
    for data in PRODUCTS:
        prod = db.query(Product).filter_by(slug=data["slug"]).one_or_none()
        if prod is None:
            db.add(Product(**data))
            added += 1
        else:
            for k, v in data.items():
                setattr(prod, k, v)
    for old in db.query(Product).filter(Product.slug.notin_(slugs)):
        old.featured = False
    db.commit()
    return added


if __name__ == "__main__":
    with SessionLocal() as db:
        n = seed(db)
    print(f"Catalog updated: {n} new, {len(PRODUCTS)} in the Derm Cabinet.")
