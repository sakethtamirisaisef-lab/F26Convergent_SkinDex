"""Compare two check-ins: what changed in the model's findings, how the skin felt, and which
products changed, with realistic expectations for each product change.

The narrative comes from Claude when ANTHROPIC_API_KEY is set (it sees both photos and the
structured diff); otherwise from the rule-based summary below. Never diagnostic.
Note: sending photos to an AI provider needs that provider covered by your BAA before real patients.
"""
from __future__ import annotations

import base64
import logging
from datetime import date

import httpx

from ..config import settings
from ..db import Entry
from ..storage import get_storage

log = logging.getLogger("skindex.compare")

# Plain-language expectations by product type. Deliberately non-numeric: timelines vary by person.
EXPECT = {
    "cleanser": "Cleansers mostly change how skin feels (tight vs. comfortable) within days.",
    "moisturizer": "Moisturizers usually show up first as comfort and less flaking, often within a week or two.",
    "ointment": "Ointments work on dry or irritated patches quickly, often within days.",
    "toner": "Exfoliating toners tend to show smoother texture gradually, over weeks of steady use.",
    "serum": "Serums with actives usually need several weeks of consistent use before photos look different.",
    "sunscreen": "Sunscreen's payoff is prevention: fewer new dark marks over months, not day-to-day changes.",
    "oil": "Face oils mainly help with dryness and comfort, usually noticeable within a week or two.",
    "treatment": "Give treatments a few weeks of steady use before judging them.",
}
ACTIVE = {"Retinol": "Retinoids can cause dryness or purging at first; that settles with time.",
          "Glycolic Acid": "Acids can sting at first. Go slowly and pair with sunscreen.",
          "Salicylic Acid": "BHAs can be drying; space them out if skin feels tight."}
FEEL_RANK = {"Comfortable": 0, "Oily": 1, "Dry": 1, "Sensitive": 2}


def diff(a: Entry, b: Entry) -> dict:
    """a = earlier, b = later."""
    before = {f["id"]: f for f in (a.analysis.findings if a.analysis else [])}
    after = {f["id"]: f for f in (b.analysis.findings if b.analysis else [])}
    sa = (a.analysis.scores if a.analysis else {}) or {}
    sb = (b.analysis.scores if b.analysis else {}) or {}
    names = {**{k: v["name"] for k, v in before.items()}, **{k: v["name"] for k, v in after.items()}}
    findings = []
    for k in sorted(set(sa) & set(sb) & set(names) or set(names), key=lambda k: -abs(sb.get(k, 0) - sa.get(k, 0))):
        x, y = sa.get(k), sb.get(k)
        if x is None or y is None:
            continue
        findings.append({"id": k, "name": names[k], "before": round(x, 3), "after": round(y, 3), "delta": round(y - x, 3)})
    pa, pb = {p.id: p for p in a.products}, {p.id: p for p in b.products}
    added = [pb[i] for i in pb if i not in pa]
    removed = [pa[i] for i in pa if i not in pb]
    kept = [pb[i] for i in pb if i in pa]
    expectations = []
    for p in added:
        note = EXPECT.get(p.category, "Give new products a few weeks before judging them.")
        extra = next((ACTIVE[i] for i in p.key_ingredients if i in ACTIVE), "")
        expectations.append({"product": p.short_name, "brand": p.brand, "note": f"{note} {extra}".strip()})
    days = (date.fromisoformat(b.local_date) - date.fromisoformat(a.local_date)).days
    return {"days_apart": days, "feel": {"before": a.feel, "after": b.feel}, "findings": findings[:4],
            "products_added": [p.short_name for p in added], "products_removed": [p.short_name for p in removed],
            "products_kept": [p.short_name for p in kept], "expectations": expectations,
            "analysis_available": bool(sa and sb)}


def rule_summary(d: dict) -> str:
    parts = []
    span = "the same day" if d["days_apart"] == 0 else f"{d['days_apart']} day{'s' if d['days_apart'] != 1 else ''}"
    fb, fa = d["feel"]["before"], d["feel"]["after"]
    if fb == fa:
        parts.append(f"Over {span}, your skin felt {fa.lower()} both times.")
    else:
        better = FEEL_RANK.get(fa, 1) < FEEL_RANK.get(fb, 1)
        parts.append(f"Over {span}, your skin went from {fb.lower()} to {fa.lower()}{', a nice shift' if better else ''}.")
    moved = [f for f in d["findings"] if abs(f["delta"]) >= 0.08]
    if not d["analysis_available"]:
        parts.append("Photo insights weren't available for one of these days, so this compares your notes and routine.")
    elif moved:
        f = moved[0]
        word = "less" if f["delta"] < 0 else "more"
        parts.append(f"The photos show {word} {f['name'].lower()} than before.")
    else:
        parts.append("The photos look about the same, which is normal over short stretches.")
    if d["products_added"]:
        parts.append(f"You added {', '.join(d['products_added'])}, so keep it steady before judging it.")
    if d["products_removed"]:
        parts.append(f"You stopped {', '.join(d['products_removed'])}.")
    return " ".join(parts)


def _img_b64(key: str) -> str | None:
    try:
        return base64.b64encode(get_storage().get(key)).decode()
    except Exception:
        return None


def ai_summary(a: Entry, b: Entry, d: dict) -> str | None:
    if not settings.anthropic_api_key:
        return None
    imgs = [x for x in (_img_b64(a.photo_key), _img_b64(b.photo_key)) if x]
    content = []
    for label, data in zip(("Earlier photo", "Later photo"), imgs):
        content += [{"type": "text", "text": label}, {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": data}}]
    content.append({"type": "text", "text": (
        f"Structured comparison (earlier → later): {d}. Notes: earlier '{a.note}', later '{b.note}'.\n"
        "Write 3 short, warm sentences for the user comparing these two days: what looks different in the "
        "photos and the data, how their routine changed, and what to realistically expect from any new "
        "product. Do not diagnose or name medical conditions; suggest a dermatologist only if something "
        "seems worth a professional look. No lists, no headings.")})
    try:
        r = httpx.post("https://api.anthropic.com/v1/messages", timeout=25, headers={
            "x-api-key": settings.anthropic_api_key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
            json={"model": settings.anthropic_model, "max_tokens": 300, "messages": [{"role": "user", "content": content}]})
        r.raise_for_status()
        return "".join(blk.get("text", "") for blk in r.json().get("content", []) if blk.get("type") == "text").strip() or None
    except Exception:
        log.exception("AI comparison failed; using built-in summary")
        return None


def compare(a: Entry, b: Entry) -> dict:
    if (a.local_date, a.created_at) > (b.local_date, b.created_at):
        a, b = b, a
    d = diff(a, b)
    text = ai_summary(a, b, d)
    return {**d, "earlier_id": str(a.id), "later_id": str(b.id), "summary": text or rule_summary(d),
            "summary_source": "ai" if text else "built_in"}
