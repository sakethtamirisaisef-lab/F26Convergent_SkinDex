import json

import httpx

from app.storage import SupabaseStorage


def make(key):
    calls = []

    def handler(req: httpx.Request):
        calls.append(req)
        if req.url.path.endswith("/object/sign/photos"):
            paths = json.loads(req.content)["paths"]
            return httpx.Response(200, json=[{"path": p, "signedURL": f"/object/sign/photos/{p}?token=t",
                                              "error": None} for p in paths])
        return httpx.Response(200, json={})

    s = SupabaseStorage("https://proj.supabase.co", key, "photos", 600,
                        client=httpx.Client(transport=httpx.MockTransport(handler)))
    return s, calls


def test_new_secret_keys_go_on_apikey_only():
    s, calls = make("sb_secret_abc")
    s.put("u/1.jpg", b"x", "image/jpeg")
    assert calls[0].headers["apikey"] == "sb_secret_abc" and "authorization" not in calls[0].headers
    assert calls[0].url.path == "/storage/v1/object/photos/u/1.jpg"


def test_legacy_service_role_also_sends_bearer():
    s, calls = make("eyJlegacy")
    s.delete(["u/1.jpg"])
    assert calls[0].headers["authorization"] == "Bearer eyJlegacy"
    assert json.loads(calls[0].content) == {"prefixes": ["u/1.jpg"]}


def test_signed_urls_are_absolute():
    s, _ = make("sb_secret_abc")
    urls = s.signed_urls(["u/1.jpg", "u/2.jpg"])
    assert urls["u/1.jpg"] == "https://proj.supabase.co/storage/v1/object/sign/photos/u/1.jpg?token=t"
