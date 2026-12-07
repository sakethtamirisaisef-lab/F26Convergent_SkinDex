from tests.conftest import auth


def test_quiz_roundtrip(client, user):
    h = auth(user)
    assert client.get("/v1/preferences", headers=h).json()["goals"] == []
    assert client.put("/v1/preferences", json={"goals": ["Glow"], "ingredients": []}, headers=h).status_code == 422
    r = client.put("/v1/preferences", json={"goals": ["Prevent Acne", "Prevent Acne"],
                                           "ingredients": ["Niacinamide"]}, headers=h)
    assert r.json()["goals"] == ["Prevent Acne"]
    assert client.get("/v1/me", headers=h).json()["has_preferences"] is True
    recs = client.get("/v1/products/recommended", headers=h).json()
    assert recs and "Niacinamide" in recs[0]["key_ingredients"] and recs[0]["reasons"]


def test_products_and_cabinet(client, user):
    prods = client.get("/v1/products").json()
    assert len(prods) >= 18
    assert client.get("/v1/products/tower-28-sos-gel-cleanser").json()["size"] == "5 fl oz / 150 mL"
    assert client.get("/v1/products/nope").status_code == 404
    h, pid = auth(user), prods[0]["id"]
    client.post("/v1/cabinet", json={"product_id": pid}, headers=h)
    assert [p["id"] for p in client.post("/v1/cabinet", json={"product_id": pid}, headers=h).json()] == [pid]
    client.delete(f"/v1/cabinet/{pid}", headers=h)
    assert client.get("/v1/cabinet", headers=h).json() == []


def test_onboarding_answers_drive_goals(client, user):
    h = auth(user)
    body = {"skin_type": "Dry", "concerns": ["Acne", "Redness"], "sensitivity": "Somewhat", "main_goal": "More hydration"}
    r = client.put("/v1/preferences", json=body, headers=h)
    assert r.status_code == 200, r.text
    out = r.json()
    assert out["skin_type"] == "Dry" and out["main_goal"] == "More hydration"
    assert out["goals"][0] == "Hydrate Skin"
    assert {"Reduce Breakouts", "Reduce Redness", "Soothe Sensitive Skin"} <= set(out["goals"])
    assert client.get("/v1/preferences", headers=h).json()["concerns"] == ["Acne", "Redness"]
    assert client.put("/v1/preferences", json={"skin_type": "Shiny"}, headers=h).status_code == 422
