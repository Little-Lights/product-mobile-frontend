"""Walk Step 6: expired invite preview, then ask for a new invite."""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import sys
import urllib.error
import urllib.request
import uuid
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
PARENT = f"step6.parent.{STAMP}@example.com"
REQUESTER = f"step6.requester.{STAMP}@example.com"
PARENT_NAME = "Kiran Desai"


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


def invite_code(invite_id: int) -> str:
    import os

    backend = Path(r"D:\Programming\Little Lights\product-backend")
    os.chdir(backend)
    sys.path.insert(0, str(backend))
    from dotenv import load_dotenv

    load_dotenv(env_path, override=True)
    from db.models import Invitation, SessionLocal

    db = SessionLocal()
    try:
        return db.query(Invitation).filter(Invitation.id == invite_id).one().code
    finally:
        db.close()


def expire_invite(invite_id: int) -> None:
    import os

    backend = Path(r"D:\Programming\Little Lights\product-backend")
    os.chdir(backend)
    sys.path.insert(0, str(backend))
    from dotenv import load_dotenv

    load_dotenv(env_path, override=True)
    from db.models import Invitation, SessionLocal

    db = SessionLocal()
    try:
        db.query(Invitation).filter(Invitation.id == invite_id).update(
            {"expires_at": datetime.now() - timedelta(minutes=5)}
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
    print(label, status, body)
    if status not in ok or not isinstance(body, dict):
        print("FAIL", label)
        sys.exit(1)
    return body


def main() -> None:
    parent = Client()
    plant(PARENT, CODE)
    signed = expect(
        "parent verify",
        *parent.call("POST", "/api/auth/email/verify", {"email": PARENT, "code": CODE, "name": PARENT_NAME}),
        ok={200},
    )
    if signed.get("profile", {}).get("name") != PARENT_NAME and signed.get("is_new_user") is not True:
        print("FAIL parent name", signed.get("profile"))
        sys.exit(1)

    child = expect(
        "create child",
        *parent.call("POST", "/api/child/", {"name": "Mina Cole"}),
        ok={200, 201},
    )
    sent = expect(
        "create invite",
        *parent.call(
            "POST",
            "/api/child/invitations",
            {"email": REQUESTER, "role": "FAMILY", "child_id": child["id"], "label": "Auntie"},
        ),
        ok={200, 201},
    )
    code = invite_code(int(sent["id"]))
    expire_invite(int(sent["id"]))

    public = Client()
    preview = expect(
        "expired preview",
        *public.call("GET", f"/api/child/invitations/preview?code={code}"),
        ok={200},
    )
    if preview.get("state") != "expired":
        print("FAIL state", preview.get("state"))
        sys.exit(1)
    if preview.get("inviter_name") != PARENT_NAME:
        print("FAIL inviter_name missing on expired invite", preview.get("inviter_name"))
        sys.exit(1)
    print("expired preview keeps inviter_name")

    same = public.call(
        "POST",
        "/api/child/invitations/request",
        {"requester_name": "Jun Patel", "requester_email": PARENT, "parent_email": PARENT},
    )
    print("same email", same[0], same[1])
    if same[0] != 400 or not isinstance(same[1], dict) or same[1].get("code") != "same_email":
        print("FAIL same_email")
        sys.exit(1)

    asked = expect(
        "request invite",
        *public.call(
            "POST",
            "/api/child/invitations/request",
            {
                "requester_name": "Jun Patel",
                "requester_email": REQUESTER,
                "parent_email": PARENT,
            },
        ),
        ok={202},
    )
    if "detail" not in asked:
        print("FAIL request body")
        sys.exit(1)

    again = expect(
        "request again",
        *public.call(
            "POST",
            "/api/child/invitations/request",
            {
                "requester_name": "Jun Patel",
                "requester_email": REQUESTER,
                "parent_email": PARENT,
            },
        ),
        ok={202},
    )
    if again.get("detail") != asked.get("detail"):
        print("FAIL duplicate request changed the answer")
        sys.exit(1)

    print("CODE", code)
    print("WHO", PARENT_NAME.split()[0])
    print("PARENT_EMAIL", PARENT)
    print("REQUESTER_EMAIL", REQUESTER)
    print("URL", f"http://localhost:8083/i/{code}")
    print("OK")


if __name__ == "__main__":
    main()
