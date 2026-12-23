"""Walk Step 5 invite preview, sign-in, and accept against the local backend."""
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
PARENT = f"step5.parent.{STAMP}@example.com"
GUEST = f"step5.guest.{STAMP}@example.com"
OTHER = f"step5.other.{STAMP}@example.com"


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

    def call(self, method: str, path: str, body: dict | None = None, form: dict | None = None) -> tuple[int, object]:
        data = None
        headers = {"Accept": "application/json"}
        if form is not None:
            boundary = uuid.uuid4().hex
            chunks: list[bytes] = []
            for key, value in form.items():
                chunks.append(
                    f"--{boundary}\r\nContent-Disposition: form-data; name=\"{key}\"\r\n\r\n{value}\r\n".encode()
                )
            chunks.append(f"--{boundary}--\r\n".encode())
            data = b"".join(chunks)
            headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
        elif body is not None:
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


def expect(label: str, status: int, body: object, ok: set[int] | None = None) -> dict:
    print(label, status, body)
    allowed = ok or {200}
    if status not in allowed or not isinstance(body, dict):
        print("FAIL", label)
        sys.exit(1)
    return body


def main() -> None:
    parent = Client()
    plant(PARENT, CODE)
    body = expect(
        "parent verify",
        *parent.call("POST", "/api/auth/email/verify", {"email": PARENT, "code": CODE, "name": "Nia Shah"}),
    )
    if body.get("is_new_user") is not True:
        print("FAIL parent should be new")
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
            {"email": GUEST, "role": "FAMILY", "child_id": child["id"], "label": "Auntie"},
        ),
        ok={200, 201},
    )
    code = invite_code(sent["id"])
    print("invite code length", len(code), "digits", code.isdigit())

    public = Client()
    preview = expect("preview", *public.call("GET", f"/api/child/invitations/preview?code={code}"))
    for key in ("state", "inviter_name", "child_name", "role", "label", "email_hint"):
        if key not in preview:
            print("FAIL preview missing", key)
            sys.exit(1)
    if preview["state"] != "pending" or preview["child_name"] != "Mina":
        print("FAIL preview values", preview["state"], preview["child_name"])
        sys.exit(1)
    if preview["inviter_name"] != "Nia Shah" or preview["role"] != "FAMILY" or preview["label"] != "Auntie":
        print("FAIL preview identity")
        sys.exit(1)
    if "can_day" in preview or "invited_email_masked" in preview or "child_first_name" in preview:
        print("FAIL preview has api-map fields the backend does not send", list(preview))
        sys.exit(1)
    hint = str(preview["email_hint"])
    if not hint.startswith("s***@") or not hint.endswith("example.com"):
        print("FAIL email hint", hint)
        sys.exit(1)

    missing = public.call("GET", "/api/child/invitations/preview?code=000000")
    print("missing preview", missing[0], missing[1])
    if missing[0] != 404:
        print("FAIL missing preview")
        sys.exit(1)

    start_status, started = public.call("POST", "/api/auth/email/start", {"email": GUEST})
    print("guest start", start_status, started)
    if start_status == 200 and isinstance(started, dict) and "resend_after_seconds" not in started:
        print("FAIL start missing resend_after_seconds")
        sys.exit(1)
    if start_status not in (200, 503):
        print("FAIL guest start")
        sys.exit(1)
    if start_status == 503:
        print("NOTE email/start could not send mail; planting the code the way a delivered email would")

    plant(GUEST, CODE)
    guest = Client()
    signed = expect(
        "guest verify without invitation_code",
        *guest.call("POST", "/api/auth/email/verify", {"email": GUEST, "code": CODE}),
    )
    if signed.get("is_new_user") is not True or signed.get("profile", {}).get("name"):
        print("FAIL guest should be new and unnamed")
        sys.exit(1)

    named = expect("guest name", *guest.call("PATCH", "/api/auth/profile/update", form={"name": "Jun Patel"}))
    if named.get("name") != "Jun Patel":
        print("FAIL name")
        sys.exit(1)

    other = Client()
    plant(OTHER, CODE)
    expect("other verify", *other.call("POST", "/api/auth/email/verify", {"email": OTHER, "code": CODE, "name": "Other Person"}))
    mismatch = other.call("POST", "/api/child/invitations/accept", {"code": code})
    print("wrong email accept", mismatch[0], mismatch[1])
    if mismatch[0] != 400:
        print("FAIL wrong email should be 400")
        sys.exit(1)

    accepted = expect("accept", *guest.call("POST", "/api/child/invitations/accept", {"code": code}))
    if accepted.get("is_accepted") is not True or accepted.get("child_id") != child["id"]:
        print("FAIL accept payload")
        sys.exit(1)

    label_status, label_body = guest.call(
        "PATCH", f"/api/child/family/members/{accepted['id']}", {"label": "Jun Patel"}
    )
    print("label patch", label_status, label_body)

    kids = expect("guest children", *guest.call("GET", "/api/child/"))
    names = [row.get("name") for row in kids.get("children", [])]
    if "Mina Cole" not in names:
        print("FAIL child not visible", names)
        sys.exit(1)

    again = preview_state(public, code)
    if again != "accepted":
        print("FAIL preview after accept", again)
        sys.exit(1)

    second = guest.call("POST", "/api/child/invitations/accept", {"code": code})
    print("second accept", second[0], second[1])
    if second[0] not in (404, 409):
        print("FAIL second accept")
        sys.exit(1)

    sent2 = expect(
        "second invite",
        *parent.call(
            "POST",
            "/api/child/invitations",
            {"email": OTHER, "role": "SCHOOL", "child_id": child["id"], "label": "Class"},
        ),
        ok={200, 201},
    )
    code2 = invite_code(sent2["id"])
    expire_invite(sent2["id"])
    expired = expect("expired preview", *public.call("GET", f"/api/child/invitations/preview?code={code2}"))
    if expired.get("state") != "expired":
        print("FAIL expired state", expired.get("state"))
        sys.exit(1)

    print("OK step5 api walk")
    print("CODE", code)
    print("PREVIEW", json.dumps({k: preview[k] for k in ("inviter_name", "child_name", "role", "label", "email_hint", "state")}))


def preview_state(public: Client, code: str) -> str:
    body = expect("preview again", *public.call("GET", f"/api/child/invitations/preview?code={code}"))
    state = body.get("state")
    return state if isinstance(state, str) else ""


if __name__ == "__main__":
    main()
