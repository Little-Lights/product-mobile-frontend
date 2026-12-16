"""Walk Flow 10 family routes against the local backend with a real account."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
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


def hash_code(email: str, code: str) -> str:
    message = f"{email}:{code}".encode("utf-8")
    return hmac.new(pepper.encode("utf-8"), message, hashlib.sha256).hexdigest()


def plant(email: str, code: str) -> None:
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


def invite_code(invitation_id: int) -> str:
    backend = Path(r"D:\Programming\Little Lights\product-backend")
    os.chdir(backend)
    sys.path.insert(0, str(backend))
    from db.models import Invitation, SessionLocal

    db = SessionLocal()
    try:
        row = db.query(Invitation).filter(Invitation.id == invitation_id).one()
        return str(row.code)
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
    print(label, status, list(body)[:12] if isinstance(body, dict) else body)
    if status not in ok or not isinstance(body, dict):
        print("FAIL", label, status, body)
        sys.exit(1)
    return body


def main() -> None:
    parent_email = f"step13.{STAMP}@example.com"
    guest_email = f"step13.guest.{STAMP}@example.com"
    ask_email = f"step13.ask.{STAMP}@example.com"
    decline_email = f"step13.no.{STAMP}@example.com"
    plant(parent_email, CODE)
    parent = Client()
    me = expect(
        "verify parent",
        *parent.call("POST", "/api/auth/email/verify", {"email": parent_email, "code": CODE, "name": "Nila Sen"}),
        ok={200},
    )
    parent_id = int(me["user"]["id"])
    child = expect("child", *parent.call("POST", "/api/child/", {"name": "Kian Sen", "pronouns": "he"}), ok={200, 201})
    child_id = int(child["id"])

    family = expect("family", *parent.call("GET", "/api/child/family"), ok={200})
    if not family.get("can_manage"):
        print("FAIL expected can_manage", family)
        sys.exit(1)
    if "pending_invites" not in family:
        print("FAIL pending_invites missing")
        sys.exit(1)
    print("members", len(family.get("members", [])), "code-in-schema-note")

    created = expect(
        "create invite",
        *parent.call(
            "POST",
            "/api/child/invitations",
            {"email": guest_email, "role": "FAMILY", "label": "Nila Guest", "child_id": child_id},
        ),
        ok={201},
    )
    print("create keys", sorted(created))
    print("create has code", "code" in created, "has short_code", "short_code" in created, "has link", "link" in created)
    invite_id = int(created["id"])

    listed = expect("family after invite", *parent.call("GET", "/api/child/family"), ok={200})
    pending = listed.get("pending_invites") or []
    match = next((row for row in pending if row.get("id") == invite_id), None)
    if match is None or match.get("state") != "pending":
        print("FAIL pending row", pending)
        sys.exit(1)
    print("pending state", match.get("state"), "opened_at" in match, "can_day" in match)

    people = parent.call("GET", f"/api/child/{child_id}/people")
    print("people", people[0], "pending_invites" in (people[1] if isinstance(people[1], dict) else {}))

    resent = expect("resend", *parent.call("POST", f"/api/child/invitations/{invite_id}/resend"), ok={200})
    print("resend has code", "code" in resent, "state", resent.get("state"))

    cancelled = expect("cancel", *parent.call("POST", f"/api/child/invitations/{invite_id}/cancel"), ok={200})
    print("cancel state", cancelled.get("state"))

    again = parent.call(
        "POST",
        "/api/child/invitations",
        {"email": guest_email, "role": "FAMILY", "label": "Nila Guest", "child_id": child_id},
    )
    print("create while cancelled", again[0])
    if again[0] not in {400, 409}:
        print("FAIL expected create to be rejected while the cancelled row remains", again)
        sys.exit(1)

    undone = expect("undo via resend", *parent.call("POST", f"/api/child/invitations/{invite_id}/resend"), ok={200})
    print("undo state", undone.get("state"))

    flags = parent.call("PATCH", f"/api/child/family/members/{invite_id}", {"can_day": True})
    print("patch can_day", flags[0], flags[1])

    asked = parent.call(
        "POST",
        "/api/child/invitations/request",
        {"requester_name": "Nila Ask", "requester_email": ask_email, "parent_email": parent_email},
    )
    print("request", asked[0])
    if asked[0] != 202:
        print("FAIL request", asked)
        sys.exit(1)
    declined_req = parent.call(
        "POST",
        "/api/child/invitations/request",
        {"requester_name": "Nila No", "requester_email": decline_email, "parent_email": parent_email},
    )
    print("request decline target", declined_req[0])

    waiting = expect("list requests", *parent.call("GET", "/api/child/invite-requests"), ok={200})
    rows = waiting.get("requests") or []
    print("requests", [(row.get("requester_email"), row.get("id")) for row in rows])
    no_row = next(row for row in rows if row.get("requester_email") == decline_email)
    yes_row = next(row for row in rows if row.get("requester_email") == ask_email)
    expect("decline", *parent.call("POST", f"/api/child/invite-requests/{no_row['id']}/decline"), ok={200})
    approved = expect(
        "approve",
        *parent.call(
            "POST",
            f"/api/child/invite-requests/{yes_row['id']}/approve",
            {"role": "FAMILY", "label": "Nila Ask", "child_id": child_id},
        ),
        ok={201},
    )
    invitation = approved.get("invitation") or {}
    print("approve invitation keys", sorted(invitation) if isinstance(invitation, dict) else invitation)
    print("approve has code", isinstance(invitation, dict) and "code" in invitation)

    code = invite_code(invite_id)
    plant(guest_email, CODE)
    guest = Client()
    expect(
        "verify guest",
        *guest.call("POST", "/api/auth/email/verify", {"email": guest_email, "code": CODE, "name": "Nila Guest"}),
        ok={200},
    )
    accepted = expect("accept", *guest.call("POST", "/api/child/invitations/accept", {"code": code}), ok={200})
    member_id = int(accepted["id"])
    joined = expect("family with member", *parent.call("GET", "/api/child/family"), ok={200})
    member = next((row for row in joined.get("members", []) if row.get("member_id") == member_id), None)
    if member is None:
        print("FAIL member missing", joined.get("members"))
        sys.exit(1)
    print("member role", member.get("role"), "user", member.get("user_id"))

    patched = expect(
        "patch role",
        *parent.call("PATCH", f"/api/child/family/members/{member_id}", {"role": "THERAPIST"}),
        ok={200},
    )
    print("patched role", patched.get("role"))

    item = expect(
        "reminder",
        *parent.call(
            "POST",
            "/api/routine/day-items",
            {
                "child_id": child_id,
                "kind": "REMINDER",
                "title": "Pick up",
                "days": ["Thu"],
                "time_local": "15:15",
                "timezone": "Asia/Kolkata",
                "who": [member.get("user_id") or parent_id],
            },
        ),
        ok={201},
    )
    plan = expect("day items", *parent.call("GET", f"/api/routine/day-items/children/{child_id}"), ok={200})
    found = any(row.get("id") == item.get("id") for row in plan.get("items") or [])
    print("reminder listed", found, "who", (plan.get("items") or [{}])[0].get("who") if plan.get("items") else None)

    removed = expect("remove", *parent.call("DELETE", f"/api/child/family/members/{member_id}"), ok={200})
    print("removed", removed.get("member_id"))
    after = expect("family after remove", *parent.call("GET", "/api/child/family"), ok={200})
    still = any(row.get("member_id") == member_id for row in after.get("members") or [])
    if still:
        print("FAIL member still listed")
        sys.exit(1)
    print("OK", parent_email, "child", child_id)


if __name__ == "__main__":
    main()
