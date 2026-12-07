import uuid

from app.config import settings
from tests.conftest import auth, photo


def join(client, h, city="Austin, TX", conds=("Acne",), handle="Sam"):
    return client.put("/v1/community/me", json={"handle": handle, "city": city, "conditions": list(conds), "bio": "hi"}, headers=h)


def test_join_nearby_connect_chat(client, user):
    h = auth(user)
    assert client.get("/v1/community/me", headers=h).json() is None
    assert client.get("/v1/community/nearby", headers=h).status_code == 409
    assert join(client, h, city="Nowhere").status_code == 422
    me = join(client, h).json()
    # location is fuzzed: near Austin's centre but never exactly on it
    assert 0 < abs(me["lat"] - 30.2672) + abs(me["lng"] + 97.7431) < 0.2
    people = client.get("/v1/community/nearby", headers=h).json()["people"]
    assert people and people[0]["shared"] == ["Acne"] and people[0]["is_demo"]
    acne_only = client.get("/v1/community/nearby", params={"condition": "Eczema"}, headers=h).json()["people"]
    assert all("Eczema" in p["conditions"] for p in acne_only)
    c = client.post("/v1/community/connections", json={"user_id": people[0]["user_id"]}, headers=h).json()
    assert c["status"] == "accepted"  # demo members accept in development
    thread = client.post(f"/v1/community/connections/{c['id']}/messages", json={"body": "hey!"}, headers=h).json()
    assert [m["mine"] for m in thread["messages"]][:2] == [False, True] and len(thread["messages"]) == 3
    assert len(client.get("/v1/community/connections", headers=h).json()) == 1


def test_real_users_need_acceptance_and_can_block(client):
    a, b = uuid.uuid4(), uuid.uuid4()
    ha, hb = auth(a), auth(b)
    join(client, ha, handle="A"); join(client, hb, handle="B", conds=("Acne", "Eczema"))
    c = client.post("/v1/community/connections", json={"user_id": str(b)}, headers=ha).json()
    assert c["status"] == "pending"
    assert client.post(f"/v1/community/connections/{c['id']}/messages", json={"body": "x"}, headers=ha).status_code == 409
    assert client.post(f"/v1/community/connections/{c['id']}/accept", headers=ha).status_code == 422  # only B can accept
    assert client.post(f"/v1/community/connections/{c['id']}/accept", headers=hb).json()["status"] == "accepted"
    outsider = auth(uuid.uuid4()); join(client, outsider, handle="C")
    assert client.get(f"/v1/community/connections/{c['id']}/messages", headers=outsider).status_code == 404
    client.post("/v1/community/report", json={"user_id": str(a), "reason": "spam"}, headers=hb)
    names = [p["handle"] for p in client.get("/v1/community/nearby", headers=hb).json()["people"]]
    assert "A" not in names


def test_circles_and_leave(client, user):
    h = auth(user); join(client, h, conds=("Acne", "Rosacea"))
    cs = client.get("/v1/community/circles", headers=h).json()
    assert cs["city"] == "Austin, TX" and cs["circles"][0]["joined"]
    posts = client.post("/v1/community/circles/Acne/posts", json={"body": "first!"}, headers=h).json()
    assert posts[0]["body"] == "first!" and posts[0]["mine"]
    assert client.delete("/v1/community/me", headers=h).status_code == 204
    assert client.get("/v1/community/me", headers=h).json() is None


def test_compare_two_days(client, user):
    h = auth(user)
    prods = client.get("/v1/products").json()
    a = client.post("/v1/entries", data={"feel": "Dry", "local_date": "2026-11-10", "product_ids": str(prods[0]["id"])},
                    files={"photo": ("a.jpg", photo(), "image/jpeg")}, headers=h).json()
    b = client.post("/v1/entries", data={"feel": "Comfortable", "local_date": "2026-11-17",
                                         "product_ids": f"{prods[0]['id']},{prods[3]['id']}"},
                    files={"photo": ("b.jpg", photo(), "image/jpeg")}, headers=h).json()
    r = client.get(f"/v1/entries/{b['id']}/compare/{a['id']}", headers=h).json()
    assert r["days_apart"] == 7 and r["feel"] == {"before": "Dry", "after": "Comfortable"}
    assert r["products_added"] == [prods[3]["short_name"]] and r["expectations"]
    assert r["summary_source"] == "built_in" and "7 days" in r["summary"]
    assert client.get(f"/v1/entries/{a['id']}/compare/{a['id']}", headers=h).status_code == 422
