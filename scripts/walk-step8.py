"""Seed a real parent for the Step 8 week walk. Prints the sign-in email."""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from http.cookiejar import CookieJar
from pathlib import Path

env_path = Path(r"D:\Programming\Little Lights\product-backend\.env")
pepper = ""
for line in env_path.read_text(encoding="utf-8").splitlines():
    if line.startswith("OTP_PEPPER="):
        pepper = line.split("=", 1)[1].strip().strip('"').strip("'")
        break
if not pepper:
    print("FAIL no OTP_PEPPER")
    sys.exit(1)

BASE = "http://127.0.0.1:8000"
CODE = "424242"
STAMP = secrets.token_hex(3)
EMAIL = f"step8.parent.{STAMP}@example.com"
PARENT_NAME = "Leela Shah"
CHILD_NAME = "Arun Shah"


def hash_code(email: str, code: str) -> str:
    message = f"{email}:{code}".encode("utf-8")
    return hmac.new(pepper.encode("utf-8"), message, hashlib.sha256).hexdigest()


def plant(email: str, code: str) -> None:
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
        db.query(VerificationOTP).filter(VerificationOTP.email == email).delete()
        db.add(
            VerificationOTP(
                email=email,
                otp=secrets.token_urlsafe(8)[:10],
                is_used=True,
                purpose="sign_in",
                code_hash=hash_code(email, code),
                attempts=0,
                created_at=now,
                expires_at=now + timedelta(minutes=10),
            )
        )
        db.commit()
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


def expect(label: str, status: int, body: object, ok: set[int]) -> dict:
    print(label, status)
    if status not in ok or not isinstance(body, dict):
        print("FAIL", label, status, body)
        sys.exit(1)
    return body


def main() -> None:
    parent = Client()
    plant(EMAIL, CODE)
    signed = expect(
        "verify",
        *parent.call("POST", "/api/auth/email/verify", {"email": EMAIL, "code": CODE, "name": PARENT_NAME}),
        ok={200},
    )
    user_id = int(signed["user"]["id"])
    child = expect("child", *parent.call("POST", "/api/child/", {"name": CHILD_NAME}), ok={200, 201})
    routine = expect(
        "routine",
        *parent.call(
            "POST",
            "/api/routine",
            {
                "child_id": child["id"],
                "name": "Socks and shoes",
                "steps": [{"text": "Sit on the step", "say": "Sit on the step."}],
            },
        ),
        ok={201},
    )
    shoes = expect(
        "shoes",
        *parent.call(
            "POST",
            "/api/routine/day-items",
            {
                "child_id": child["id"],
                "kind": "ROUTINE",
                "title": "Socks and shoes",
                "icon": "shoes",
                "detail": "After school",
                "routine_id": routine["id"],
                "days": ["Mon", "Wed", "Fri"],
                "time_local": "15:30",
                "timezone": "Asia/Kolkata",
                "who": [user_id],
            },
        ),
        ok={201},
    )
    visit = expect(
        "visit",
        *parent.call(
            "POST",
            "/api/routine/day-items",
            {
                "child_id": child["id"],
                "kind": "APPOINTMENT",
                "title": "Speech with Nia",
                "icon": "speech",
                "on_date": "2026-12-17",
                "time_local": "10:00",
                "timezone": "Asia/Kolkata",
                "location": "Riverside Clinic, 4 Oak Lane",
                "with_name": "Nia",
                "notes": "Bring ear defenders and the dino book",
                "remind": True,
                "remind_before_min": 60,
                "who": [user_id],
            },
        ),
        ok={201},
    )
    week = expect(
        "week",
        *parent.call("GET", f"/api/routine/children/{child['id']}/week?start=2026-12-14&tz=Asia/Kolkata"),
        ok={200},
    )
    titles = [item.get("title") for day in week.get("days", []) for item in day.get("items", [])]
    if "Speech with Nia" not in titles or "Socks and shoes" not in titles:
        print("FAIL week titles", titles)
        sys.exit(1)
    empty = expect(
        "empty week",
        *parent.call("GET", f"/api/routine/children/{child['id']}/week?start=2026-12-21&tz=Asia/Kolkata"),
        ok={200},
    )
    if not empty.get("empty"):
        print("FAIL expected empty next week", empty)
        sys.exit(1)
    print("PASS", EMAIL, "child", child["id"], "shoes", shoes["id"], "visit", visit["id"])


if __name__ == "__main__":
    main()
