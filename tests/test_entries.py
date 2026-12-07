import io
import uuid
from pathlib import Path

import pytest
from PIL import Image

from app.ml.analyzer import OnnxAnalyzer, Result, set_analyzer
from tests.conftest import auth, photo

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture()
def dev_model(tmp_path):
    pytest.importorskip("onnx")
    import runpy
    runpy.run_path(str(ROOT / "scripts/make_dev_model.py"), run_name="not_main")["main"](tmp_path)
    set_analyzer(OnnxAnalyzer(tmp_path))


def post(client, h, **data):
    img = data.pop("img", None) or photo()
    return client.post("/v1/entries", data=data, files={"photo": ("p.jpg", img, "image/jpeg")}, headers=h)


def test_checkin_runs_the_model(client, user, dev_model):
    h = auth(user)
    prods = client.get("/v1/products").json()
    r = post(client, h, feel="Dry", note=" tight ", local_date="2026-11-14",
             product_ids=f"{prods[0]['id']},{prods[1]['id']}")
    assert r.status_code == 201, r.text
    e = r.json()
    assert e["feel"] == "Dry" and e["note"] == "tight" and len(e["products"]) == 2
    # background task has run by the time we poll
    a = client.get(f"/v1/entries/{e['id']}", headers=h).json()["analysis"]
    assert a["status"] == "done" and a["model_version"] == "dev-untrained"
    assert all(set(f) == {"id", "name", "score"} for f in a["findings"])


def test_photo_is_private_resized_and_stripped(client, user):
    h = auth(user)
    e = post(client, h, img=photo(exif_gps=True)).json()
    assert e["analysis"]["status"] == "skipped"  # no model configured
    path = e["photo_url"].replace("http://testserver", "")
    img = Image.open(io.BytesIO(client.get(path).content))
    assert max(img.size) <= 1080 and not img.getexif()
    assert client.get(path.replace("sig=", "sig=0")).status_code == 404  # tampered link
    other = auth(uuid.uuid4())
    assert client.get(f"/v1/entries/{e['id']}", headers=other).status_code == 404
    assert client.delete(f"/v1/entries/{e['id']}", headers=other).status_code == 404


def test_model_failure_keeps_the_checkin(client, user):
    class Broken:
        version = "broken"
        def analyze(self, img):
            raise RuntimeError("boom")
    set_analyzer(Broken())
    h = auth(user)
    e = post(client, h).json()
    got = client.get(f"/v1/entries/{e['id']}", headers=h).json()
    assert got["analysis"]["status"] == "failed" and got["photo_url"]


def test_flagging(client, user):
    class Flags:
        version = "fake"
        def analyze(self, img):
            return Result({"needs_review": 0.9}, [{"id": "needs_review", "name": "Review", "score": 0.9}], True, 1.0)
    set_analyzer(Flags())
    h = auth(user)
    e = post(client, h).json()
    assert client.get(f"/v1/entries/{e['id']}", headers=h).json()["analysis"]["flagged"] is True


def test_validation(client, user):
    h = auth(user)
    assert client.post("/v1/entries", files={"photo": ("x.jpg", b"nope", "image/jpeg")}, headers=h).status_code == 422
    assert post(client, h, feel="Sparkly").status_code == 422
    assert post(client, h, product_ids="999999").status_code == 422
    assert post(client, h, img=photo(size=(100, 100))).status_code == 422
    dark = post(client, h, img=photo(color=(10, 10, 10))).json()
    assert "too_dark" in dark["quality_warnings"]


def test_edit_and_delete(client, user):
    h = auth(user)
    e = post(client, h).json()
    r = client.patch(f"/v1/entries/{e['id']}", json={"feel": "Oily", "note": "after gym"}, headers=h)
    assert r.json()["feel"] == "Oily" and r.json()["note"] == "after gym"
    assert client.patch(f"/v1/entries/{e['id']}", json={"feel": "Wet"}, headers=h).status_code == 422
    path = e["photo_url"].replace("http://testserver", "")
    assert client.delete(f"/v1/entries/{e['id']}", headers=h).status_code == 204
    assert client.get(path).status_code == 404


def test_pagination(client, user):
    h = auth(user)
    ids = [post(client, h, img=photo(size=(300, 300))).json()["id"] for _ in range(5)]
    seen, cursor = [], None
    while True:
        page = client.get("/v1/entries", params={"limit": 2, **({"cursor": cursor} if cursor else {})}, headers=h).json()
        seen += [e["id"] for e in page["items"]]
        cursor = page["next_cursor"]
        if not cursor:
            break
    assert seen == list(reversed(ids))


def test_progress(client, user):
    h = auth(user)
    for d in ["2026-11-10", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-14", "2026-11-15"]:
        post(client, h, local_date=d, img=photo(size=(300, 300)))
    p = client.get("/v1/progress", params={"today": "2026-11-15"}, headers=h).json()
    assert (p["total_checkins"], p["leaves"], p["checkins_this_leaf"]) == (6, 1, 1)
    assert p["current_streak_days"] == 4 and p["longest_streak_days"] == 4 and p["checked_in_today"]
    p = client.get("/v1/progress", params={"today": "2026-11-16"}, headers=h).json()
    assert p["current_streak_days"] == 4 and not p["checked_in_today"]


def test_admin_export_only_for_admins(client, user):
    assert client.get("/v1/admin/training-export", headers=auth(user)).status_code == 403
    h = auth(user)
    post(client, h)  # no consent -> not exported
    client.patch("/v1/me", json={"training_consent": True}, headers=h)
    post(client, h)
    tasks = client.get("/v1/admin/training-export",
                       headers=auth(uuid.UUID("00000000-0000-0000-0000-00000000a0a0"))).json()
    assert len(tasks) == 1 and tasks[0]["data"]["image"].startswith("http")
    assert "user" not in str(tasks[0]["meta"]) and "email" not in str(tasks[0])


def test_health(client):
    body = client.get("/v1/health").json()
    assert body["ok"] and body["storage"] == "local"
