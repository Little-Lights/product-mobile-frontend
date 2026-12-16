"""Walk Step 2 Flow 1B API calls against the local backend (cookie jar)."""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta
from http.cookiejar import CookieJar
from pathlib import Path

env_path = Path(r"D:\Programming\Little Lights\product-backend\.env")
pepper = ""
for line in env_path.read_text(encoding="utf-8").splitlines():
    if line.startswith("OTP_PEPPER="):
        pepper = line.split("=", 1)[1].strip()
        break
if not pepper:
    print("FAIL no OTP_PEPPER")
    sys.exit(1)

BASE = "http://127.0.0.1:8000"
EMAIL = f"step2.walk.{secrets.token_hex(3)}@example.com"
CODE = "424242"
NAME = "Walk Parent"
CHILD = "Walk Child"


def hash_code(email: str, code: str) -> str:
    message = f"{email}:{code}".encode("utf-8")
    return hmac.new(pepper.encode("utf-8"), message, hashlib.sha256).hexdigest()


def plant_otp() -> None:
    import os

    backend = Path(r"D:\Programming\Little Lights\product-backend")
    os.chdir(backend)
    sys.path.insert(0, str(backend))
    from dotenv import load_dotenv

    load_dotenv(env_path, override=True)
    from db.models import SessionLocal, VerificationOTP

    db = SessionLocal()
    try:
        now = datetime.now()
        db.query(VerificationOTP).filter(VerificationOTP.email == EMAIL).delete()
        db.add(
            VerificationOTP(
                email=EMAIL,
                otp=secrets.token_urlsafe(8)[:10],
                is_used=True,
                purpose="sign_in",
                code_hash=hash_code(EMAIL, CODE),
                attempts=0,
                created_at=now,
                expires_at=now + timedelta(minutes=10),
            )
        )
        db.commit()
        print("otp-planted", EMAIL)
    finally:
        db.close()


class Client:
    def __init__(self) -> None:
        self.jar = CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, method: str, path: str, body: dict | None = None) -> tuple[int, object]:
        data = None
        headers = {"Accept": "application/json"}
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
        try:
            with self.opener.open(req, timeout=20) as res:
                raw = res.read().decode("utf-8")
                return res.status, json.loads(raw) if raw else None
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8")
            try:
                payload = json.loads(raw) if raw else None
            except json.JSONDecodeError:
                payload = raw
            return err.code, payload


def probe_bulk_with_lesson(client: Client, child_id: int) -> None:
    """Insert one lesson, schedule it, then delete it so the library stays empty."""
    import os

    backend = Path(r"D:\Programming\Little Lights\product-backend")
    os.chdir(backend)
    sys.path.insert(0, str(backend))
    from dotenv import load_dotenv

    load_dotenv(env_path, override=True)
    from db.models import Category, Game, GameQuestion, GameType, SessionLocal, Skill

    token = secrets.token_hex(4)
    db = SessionLocal()
    category_id = None
    try:
        category = Category(name=f"Walk category {token}", description="temporary")
        db.add(category)
        db.flush()
        skill = Skill(
            category_id=category.id,
            title=f"Walk lesson {token}",
            overview="temporary",
            categories=[],
        )
        db.add(skill)
        db.flush()
        game = Game(skill_id=skill.id, game_type=GameType.QUIZ)
        db.add(game)
        db.flush()
        for index in range(4):
            db.add(GameQuestion(game_id=game.id, text=f"q{index}", answer="a"))
        db.commit()
        category_id = category.id
        skill_id = skill.id
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    try:
        status, body = client.call("GET", "/api/learning/library")
        library = need("library-with-lesson", status, {200}, body)
        skills = library.get("skills", []) if isinstance(library, dict) else []
        match = next((item for item in skills if item.get("id") == skill_id), None)
        if not match or match.get("question_count") != 4:
            print("FAIL question_count", match)
            sys.exit(1)
        print("question_count", match.get("question_count"), "title", match.get("title"))
        status, body = client.call(
            "POST",
            "/api/learning/schedule/bulk",
            {
                "child_id": child_id,
                "skill_ids": [skill_id],
                "days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                "time_of_day": "AFTER_DINNER",
            },
        )
        bulk = need("schedule/bulk", status, {201}, body)
        if not isinstance(bulk, dict) or not bulk.get("added"):
            print("FAIL bulk", bulk)
            sys.exit(1)
        added = bulk["added"][0]
        print("bulk-time", added.get("time_of_day"), "bulk-title", added.get("skill_title"))
        status, body = client.call(
            "POST",
            "/api/learning/schedule/bulk",
            {
                "child_id": child_id,
                "skill_ids": [skill_id],
                "days": ["Mon"],
                "time_of_day": "MORNING",
            },
        )
        again = need("schedule/bulk again", status, {201}, body)
        skipped = again.get("skipped", []) if isinstance(again, dict) else []
        print("bulk-skipped", skipped)
    finally:
        if category_id is not None:
            db = SessionLocal()
            try:
                row = db.get(Category, category_id)
                if row is not None:
                    db.delete(row)
                    db.commit()
                    print("probe-lesson-removed")
            finally:
                db.close()


def need(label: str, status: int, ok: set[int], body: object) -> object:
    print(label, status)
    if status not in ok:
        print("FAIL", label, body)
        sys.exit(1)
    return body


def main() -> None:
    client = Client()
    status, body = client.call("POST", "/api/auth/email/start", {"email": EMAIL})
    print("email/start", status)
    plant_otp()
    status, body = client.call("POST", "/api/auth/email/verify", {"email": EMAIL, "code": CODE})
    need("email/verify", status, {200}, body)

    boundary = "----llwalk"
    form = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="name"\r\n\r\n'
        f"{NAME}\r\n"
        f"--{boundary}--\r\n"
    ).encode("utf-8")
    req = urllib.request.Request(
        BASE + "/api/auth/profile/update",
        data=form,
        headers={"Accept": "application/json", "Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="PATCH",
    )
    with client.opener.open(req, timeout=20) as res:
        print("profile/update", res.status)

    status, body = client.call(
        "POST",
        "/api/child/",
        {"name": CHILD, "birth_date": "2020-03-14", "pronouns": "HE", "calls_you": "Amma"},
    )
    created = need("child/create", status, {200, 201}, body)
    if not isinstance(created, dict):
        sys.exit(1)
    child_id = created["id"]

    status, body = client.call(
        "PATCH",
        f"/api/child/{child_id}/details",
        {"story": ["Autism", "Sensory needs"]},
    )
    saved = need("details/story", status, {200}, body)
    if not isinstance(saved, dict) or saved.get("story") != ["Autism", "Sensory needs"]:
        print("FAIL story body", saved)
        sys.exit(1)

    status, body = client.call(
        "PATCH",
        f"/api/child/{child_id}/details",
        {"loves": ["Dinosaurs", "Music", "Building blocks", "Trains", "Great memory"]},
    )
    saved = need("details/loves", status, {200}, body)
    if not isinstance(saved, dict) or "Great memory" not in (saved.get("loves") or []):
        print("FAIL loves body", saved)
        sys.exit(1)

    status, body = client.call(
        "PATCH",
        f"/api/child/{child_id}/details",
        {"communication": ["A few words", "Something else"], "communication_note": "songs"},
    )
    saved = need("details/talk", status, {200}, body)
    if not isinstance(saved, dict) or saved.get("communication_note") != "songs":
        print("FAIL talk body", saved)
        sys.exit(1)

    status, body = client.call("GET", "/api/learning/categories")
    categories = need("categories", status, {200}, body)
    status, body = client.call("GET", "/api/learning/library")
    library = need("library", status, {200}, body)
    skills = library.get("skills", []) if isinstance(library, dict) else []
    names = [item.get("name") for item in categories.get("categories", [])] if isinstance(categories, dict) else []
    print("category-count", len(names), "skill-count", len(skills))
    if skills:
        sample = skills[0]
        print(
            "skill-sample",
            {
                "id": sample.get("id"),
                "title": sample.get("title"),
                "category_id": sample.get("category_id"),
                "question_count": sample.get("question_count"),
                "minutes": sample.get("minutes"),
            },
        )
        status, body = client.call(
            "POST",
            "/api/learning/schedule/bulk",
            {
                "child_id": child_id,
                "skill_ids": [sample["id"]],
                "days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                "time_of_day": "AFTER_DINNER",
            },
        )
        bulk = need("schedule/bulk", status, {201}, body)
        if not isinstance(bulk, dict) or not bulk.get("added"):
            print("FAIL bulk", bulk)
            sys.exit(1)
        added = bulk["added"][0]
        print("bulk-time", added.get("time_of_day"), "bulk-title", added.get("skill_title"))
    else:
        print("library-empty")
        status, body = client.call(
            "POST",
            "/api/learning/schedule/bulk",
            {
                "child_id": child_id,
                "skill_ids": [1],
                "days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                "time_of_day": "AFTER_DINNER",
            },
        )
        print("schedule/bulk missing-skill", status)
        if status != 404:
            print("FAIL expected 404 for a missing lesson", body)
            sys.exit(1)
        probe_bulk_with_lesson(client, child_id)

    status, body = client.call("GET", f"/api/child/{child_id}")
    child = need("child/get", status, {200}, body)
    if isinstance(child, dict):
        print(
            "ready-fields",
            {
                "name": child.get("name"),
                "loves": child.get("loves"),
                "communication": child.get("communication"),
            },
        )

    status, body = client.call("GET", f"/api/learning/children/{child_id}/schedule")
    schedule = need("schedule/list", status, {200}, body)
    rows = schedule.get("schedule", []) if isinstance(schedule, dict) else []
    print("schedule-rows", len(rows))

    status, body = client.call("POST", "/api/auth/setup-complete", {})
    print("setup-complete (expect missing)", status)
    if status != 404:
        print("WARN setup-complete returned", status, body)

    print("OK step2 api walk")


if __name__ == "__main__":
    main()
