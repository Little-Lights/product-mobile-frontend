"""Walk Step 7 against the local API: day, history, together mark, little win."""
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
        pepper = line.split("=", 1)[1].strip().strip('"').strip("'")
        break
if not pepper:
    print("FAIL no OTP_PEPPER")
    sys.exit(1)

BASE = "http://127.0.0.1:8000"
CODE = "424242"
STAMP = secrets.token_hex(3)
EMAIL = f"step7.parent.{STAMP}@example.com"
PARENT_NAME = "Kiran Desai"
CHILD_NAME = "Mina Cole"
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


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

    def call(self, method: str, path: str, body: dict | None = None, form: dict | None = None) -> tuple[int, object]:
        data = None
        headers = {"Accept": "application/json"}
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"
        elif form is not None:
            data = urllib.parse.urlencode(form).encode("utf-8")
            headers["Content-Type"] = "application/x-www-form-urlencoded"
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
    import urllib.parse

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
                "steps": [
                    {"text": "Sit on the step", "say": "Sit on the step."},
                    {"text": "Shoes by your feet", "say": "Shoes are here."},
                ],
            },
        ),
        ok={201},
    )
    item = expect(
        "day item",
        *parent.call(
            "POST",
            "/api/routine/day-items",
            {
                "child_id": child["id"],
                "kind": "ROUTINE",
                "title": "Socks and shoes",
                "icon": "shoes",
                "detail": "Lesson",
                "routine_id": routine["id"],
                "days": DAYS,
                "time_local": "15:30",
                "timezone": "Asia/Kolkata",
                "who": [user_id],
            },
        ),
        ok={201},
    )
    day = expect(
        "day",
        *parent.call("GET", f"/api/routine/children/{child['id']}/day?tz=Asia/Kolkata"),
        ok={200},
    )
    if day.get("up_next_id") != item["id"]:
        print("FAIL up_next", day.get("up_next_id"), [row.get("title") for row in day.get("items", [])])
        sys.exit(1)
    history = expect("history empty", *parent.call("GET", f"/api/routine/day-items/{item['id']}/history"), ok={200})
    if history.get("last_done") is not None:
        print("FAIL expected no last time yet")
        sys.exit(1)
    people = expect("people", *parent.call("GET", f"/api/child/{child['id']}/people"), ok={200})
    if not any(person.get("user_id") == user_id for person in people.get("people", [])):
        print("FAIL people", people)
        sys.exit(1)
    on = day["date"]
    mark = expect(
        "mark",
        *parent.call(
            "POST",
            "/api/routine/occurrences",
            {
                "child_id": child["id"],
                "day_item_id": item["id"],
                "on_date": on,
                "state": "DONE",
                "help": "TOGETHER",
                "win": True,
                "note": "Found the strap.",
            },
        ),
        ok={200, 201},
    )
    note = expect(
        "win note",
        *parent.call(
            "POST",
            "/api/notes",
            {
                "child_id": child["id"],
                "kind": "win",
                "body": "Found the strap.",
                "day_item_id": item["id"],
                "happened_on": on,
                "visible_to_family": True,
            },
        ),
        ok={201},
    )
    if note.get("kind") != "win":
        print("FAIL note kind", note)
        sys.exit(1)
    again = expect("day after", *parent.call("GET", f"/api/routine/children/{child['id']}/day?tz=Asia/Kolkata"), ok={200})
    if again.get("up_next_id") is not None:
        print("FAIL still up next", again.get("up_next_id"))
        sys.exit(1)
    done = expect("history", *parent.call("GET", f"/api/routine/day-items/{item['id']}/history"), ok={200})
    last = done.get("last_done") or {}
    if last.get("note") != "Found the strap." or last.get("id") != mark.get("id"):
        print("FAIL last time", done.get("last_done"))
        sys.exit(1)
    print("PASS", EMAIL, "child", child["id"], "item", item["id"])


if __name__ == "__main__":
    main()
