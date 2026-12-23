"""Seed real parents for the Step 9 Today walk. Prints emails and checks, not cookies."""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import sys
import urllib.error
import urllib.request
import uuid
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
TODAY = date.today()
WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][TODAY.weekday()]
MONDAY = TODAY - timedelta(days=TODAY.weekday())
PREV = MONDAY - timedelta(days=7)
OUT = Path(__file__).with_name(".step9-session.json")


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

    def session_cookie(self) -> str:
        for cookie in self.jar:
            if cookie.name == "session_cookie":
                return cookie.value or ""
        return ""


def expect(label: str, status: int, body: object, ok: set[int]) -> dict:
    print(label, status)
    if status not in ok or not isinstance(body, dict):
        print("FAIL", label, status, body)
        sys.exit(1)
    return body


def sign_in(email: str, name: str) -> Client:
    client = Client()
    plant(email, CODE)
    expect(
        "verify " + email,
        *client.call("POST", "/api/auth/email/verify", {"email": email, "code": CODE, "name": name}),
        ok={200},
    )
    return client


def routine_and_item(client: Client, child_id: int, user_id: int, name: str, pic: str, time_local: str) -> tuple[dict, dict]:
    routine = expect(
        "routine " + name,
        *client.call(
            "POST",
            "/api/routine",
            {
                "child_id": child_id,
                "name": name,
                "pic": pic,
                "coins": 2,
                "bonus": 1,
                "steps": [{"text": "Start", "say": "Start."}],
            },
        ),
        ok={201},
    )
    item = expect(
        "item " + name,
        *client.call(
            "POST",
            "/api/routine/day-items",
            {
                "child_id": child_id,
                "kind": "ROUTINE",
                "title": name,
                "icon": pic,
                "routine_id": routine["id"],
                "days": ["Mon", "Tue", "Wed", "Thu", "Fri"],
                "time_local": time_local,
                "timezone": "Asia/Kolkata",
                "who": [user_id],
            },
        ),
        ok={201},
    )
    return routine, item


def mark(client: Client, child_id: int, item_id: int, on: date, help_kind: str) -> None:
    expect(
        f"mark {item_id} {on.isoformat()} {help_kind}",
        *client.call(
            "POST",
            "/api/routine/occurrences",
            {
                "child_id": child_id,
                "day_item_id": item_id,
                "on_date": on.isoformat(),
                "state": "DONE",
                "help": help_kind,
            },
        ),
        ok={200, 201},
    )


def ask(client: Client, child_id: int, item_id: int, on: date) -> dict:
    return expect(
        "ask " + on.isoformat(),
        *client.call(
            "POST",
            "/api/coins/requests",
            {
                "id": str(uuid.uuid4()),
                "child_id": child_id,
                "day_item_id": item_id,
                "on_date": on.isoformat(),
                "help_choice": "SELF",
            },
        ),
        ok={200, 201},
    )


def main() -> None:
    empty_email = f"step9.empty.{STAMP}@example.com"
    filled_email = f"step9.filled.{STAMP}@example.com"
    empty = sign_in(empty_email, "Leela Shah")
    empty_user = expect("me empty", *empty.call("GET", "/api/auth/user/me"), ok={200})
    empty_child = expect("child empty", *empty.call("POST", "/api/child/", {"name": "Arun Shah"}), ok={200, 201})
    empty_day = expect(
        "day empty",
        *empty.call("GET", f"/api/routine/children/{empty_child['id']}/day?tz=Asia/Kolkata"),
        ok={200},
    )
    if empty_day.get("items"):
        print("FAIL empty day has items", empty_day.get("items"))
        sys.exit(1)

    filled = sign_in(filled_email, "Leela Shah")
    me = expect("me filled", *filled.call("GET", "/api/auth/user/me"), ok={200})
    user_id = int(me["user"]["id"])
    child = expect("child filled", *filled.call("POST", "/api/child/", {"name": "Arun Shah"}), ok={200, 201})
    child_id = int(child["id"])
    brush, brush_item = routine_and_item(filled, child_id, user_id, "Brush teeth", "teeth", "07:30")
    dressed, dressed_item = routine_and_item(filled, child_id, user_id, "Get dressed", "shoes", "07:45")
    mark(filled, child_id, brush_item["id"], PREV, "TOGETHER")
    mark(filled, child_id, brush_item["id"], TODAY, "HIMSELF")
    mark(filled, child_id, dressed_item["id"], TODAY, "HIMSELF")
    brush_req = ask(filled, child_id, brush_item["id"], TODAY)
    expect(
        "approve brush",
        *filled.call(
            "POST",
            f"/api/coins/requests/{brush_req['request']['id']}/decide",
            {"child_id": child_id, "decision": "APPROVED", "via": "PHONE"},
        ),
        ok={200},
    )
    ask(filled, child_id, dressed_item["id"], TODAY)
    reward = expect(
        "reward",
        *filled.call(
            "POST",
            "/api/coins/rewards",
            {"child_id": child_id, "name": "Extra story", "pic": "play", "cost": 1, "giver_label": "Leela"},
        ),
        ok={200, 201},
    )
    expect(
        "treat",
        *filled.call(
            "POST",
            "/api/coins/treats",
            {"id": str(uuid.uuid4()), "child_id": child_id, "reward_id": reward["id"]},
        ),
        ok={200, 201},
    )
    expect(
        "note",
        *filled.call(
            "POST",
            "/api/notes",
            {"child_id": child_id, "kind": "win", "body": "Said hello", "happened_on": TODAY.isoformat()},
        ),
        ok={200, 201},
    )
    week = expect(
        "summary week",
        *filled.call("GET", f"/api/routine/children/{child_id}/summary?range_kind=week&tz=Asia/Kolkata"),
        ok={200},
    )
    day = expect(
        "summary day",
        *filled.call("GET", f"/api/routine/children/{child_id}/summary?range_kind=day&tz=Asia/Kolkata"),
        ok={200},
    )
    pending = expect(
        "pending",
        *filled.call("GET", f"/api/coins/children/{child_id}/requests?status_filter=PENDING"),
        ok={200},
    )
    if not week.get("more_on_his_own"):
        print("FAIL expected more_on_his_own", week.get("totals"), week.get("on_his_own_before"))
        sys.exit(1)
    if day.get("totals", {}).get("done") != 2 or day.get("coins_earned") != 3:
        print("FAIL day totals", day.get("totals"), day.get("coins_earned"))
        sys.exit(1)
    firsts = [row["name"] for row in day.get("routines", []) if row.get("first_time_on_his_own")]
    if "Brush teeth" not in firsts:
        print("FAIL first time", firsts)
        sys.exit(1)
    if len(pending.get("requests", [])) != 1:
        print("FAIL pending count", pending)
        sys.exit(1)
    if not empty.session_cookie() or not filled.session_cookie():
        print("FAIL missing session cookie")
        sys.exit(1)
    OUT.write_text(
        json.dumps(
            {
                "today": TODAY.isoformat(),
                "weekday": WEEKDAY,
                "empty": {"email": empty_email, "cookie": empty.session_cookie(), "child": empty_child["id"]},
                "filled": {
                    "email": filled_email,
                    "cookie": filled.session_cookie(),
                    "child": child_id,
                    "brush": brush["id"],
                    "dressed": dressed["id"],
                },
            }
        ),
        encoding="utf-8",
    )
    print("PASS", empty_email, filled_email, "child", child_id, "today", TODAY.isoformat())


if __name__ == "__main__":
    main()
