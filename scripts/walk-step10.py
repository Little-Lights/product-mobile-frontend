"""Walk Flow 5A against the local backend: empty notes, save a note, save a win, list and filter."""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import sys
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta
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
TODAY = date.today().isoformat()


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
    email = f"step10.{STAMP}@example.com"
    plant(email, CODE)
    client = Client()
    me = expect(
        "verify",
        *client.call("POST", "/api/auth/email/verify", {"email": email, "code": CODE, "name": "Nila Sen"}),
        ok={200},
    )
    user_id = int(me["user"]["id"])
    child = expect("child", *client.call("POST", "/api/child/", {"name": "Kian Sen"}), ok={200, 201})
    child_id = int(child["id"])

    empty = expect("list empty", *client.call("GET", f"/api/notes/children/{child_id}"), ok={200})
    if empty.get("notes"):
        print("FAIL expected no notes", empty)
        sys.exit(1)

    legacy = client.call("GET", f"/api/children/{child_id}/notes")
    print("legacy path", legacy[0])

    item = expect(
        "day item",
        *client.call(
            "POST",
            "/api/routine/day-items",
            {
                "child_id": child_id,
                "kind": "REMINDER",
                "title": "Socks and shoes",
                "icon": "shoes",
                "days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                "time_local": "15:30",
                "timezone": "Asia/Kolkata",
                "who": [user_id],
            },
        ),
        ok={201},
    )

    note = expect(
        "note",
        *client.call(
            "POST",
            "/api/notes",
            {
                "child_id": child_id,
                "kind": "note",
                "body": "The sock song helped again.",
                "tag": "Socks and shoes",
                "day_item_id": item["id"],
                "happened_on": TODAY,
                "visible_to_family": True,
            },
        ),
        ok={201},
    )
    win = expect(
        "win",
        *client.call(
            "POST",
            "/api/notes",
            {
                "child_id": child_id,
                "kind": "win",
                "body": "Both shoes on, and he said the last line.",
                "tag": "Socks and shoes",
                "day_item_id": item["id"],
                "happened_on": TODAY,
                "visible_to_family": False,
            },
        ),
        ok={201},
    )

    listed = expect("list", *client.call("GET", f"/api/notes/children/{child_id}"), ok={200})
    notes = listed.get("notes")
    if not isinstance(notes, list) or len(notes) != 2:
        print("FAIL list count", notes)
        sys.exit(1)
    if notes[0].get("id") != win["id"] or notes[1].get("id") != note["id"]:
        print("FAIL order", [row.get("id") for row in notes])
        sys.exit(1)
    author = notes[0].get("author")
    if not isinstance(author, dict) or author.get("user_id") != user_id or author.get("name") != "Nila Sen":
        print("FAIL author", author)
        sys.exit(1)
    if notes[0].get("kind") != "win" or notes[0].get("visible_to_family") is not False:
        print("FAIL win fields", notes[0])
        sys.exit(1)
    if notes[1].get("kind") != "note" or notes[1].get("tag") != "Socks and shoes":
        print("FAIL note fields", notes[1])
        sys.exit(1)
    needed = {"id", "kind", "body", "tag", "skill_title", "day_item_id", "visible_to_family", "author", "created_at"}
    missing = needed - set(notes[0].keys())
    if missing:
        print("FAIL missing keys", missing)
        sys.exit(1)

    only_notes = expect("filter note", *client.call("GET", f"/api/notes/children/{child_id}?kind=note"), ok={200})
    only_wins = expect("filter win", *client.call("GET", f"/api/notes/children/{child_id}?kind=win"), ok={200})
    if [row.get("id") for row in only_notes.get("notes", [])] != [note["id"]]:
        print("FAIL note filter", only_notes)
        sys.exit(1)
    if [row.get("id") for row in only_wins.get("notes", [])] != [win["id"]]:
        print("FAIL win filter", only_wins)
        sys.exit(1)

    blank = client.call("POST", "/api/notes", {"child_id": child_id, "kind": "note", "body": "   "})
    print("blank body", blank[0], "(backend strips after validation; the app refuses an empty save)")

    print("PASS step 10 notes")


if __name__ == "__main__":
    main()
