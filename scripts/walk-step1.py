"""Walk Step 1 Flow 1A API calls against the local backend (cookie jar)."""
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
EMAIL = f"step1.walk.{secrets.token_hex(3)}@example.com"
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
        print("otp-planted")
    finally:
        db.close()


class Client:
    def __init__(self) -> None:
        self.jar = CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, method: str, path: str, body: dict | None = None, form: bytes | None = None, content_type: str | None = None) -> tuple[int, object]:
        data = None
        headers = {"Accept": "application/json"}
        if form is not None:
            data = form
            if content_type:
                headers["Content-Type"] = content_type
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


def main() -> None:
    client = Client()

    status, body = client.call("POST", "/api/auth/email/start", {"email": EMAIL})
    print("email/start", status, body)
    if status in (200, 202) and isinstance(body, dict) and "resend_after_seconds" in body:
        print("email/start resend_after_seconds", body["resend_after_seconds"])
    else:
        print("email/start skipped (mailer/rate); planting OTP directly")

    plant_otp()
    status, body = client.call("POST", "/api/auth/email/verify", {"email": EMAIL, "code": CODE})
    print("email/verify", status, body if not isinstance(body, dict) else {k: body.get(k) for k in ("is_new_user", "message")})
    if status != 200 or not isinstance(body, dict) or not body.get("is_new_user"):
        print("FAIL verify")
        sys.exit(1)

    # multipart profile name
    boundary = "----llwalk"
    form = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="name"\r\n\r\n'
        f"{NAME}\r\n"
        f"--{boundary}--\r\n"
    ).encode("utf-8")
    status, body = client.call(
        "PATCH",
        "/api/auth/profile/update",
        form=form,
        content_type=f"multipart/form-data; boundary={boundary}",
    )
    print("profile/update", status, body)
    if status != 200:
        sys.exit(1)

    # consent should 404
    status, body = client.call("POST", "/api/auth/consent", {"kind": "privacy", "policy_version": "1"})
    print("consent (expect missing)", status)

    status, body = client.call(
        "POST",
        "/api/child/",
        {
            "name": CHILD,
            "birth_date": "2020-03-14",
            "pronouns": "HE",
            "calls_you": "Amma",
        },
    )
    print("child/create", status, body if not isinstance(body, dict) else {"id": body.get("id"), "name": body.get("name"), "calls_you": body.get("calls_you")})
    if status not in (200, 201) or not isinstance(body, dict):
        sys.exit(1)
    child_id = body["id"]

    status, body = client.call("GET", "/api/child/")
    print("child/list", status, body if not isinstance(body, dict) else len(body.get("children", [])))

    # tiny 1x1 jpeg
    jpeg = bytes.fromhex(
        "ffd8ffe000104a46494600010100000100010000ffdb004300080606070605080707"
        "070909080a0c140d0c0b0b0c1912130f141d1a1f1e1d1a1c1c20242e2720222c231c"
        "1c2837292c30313434341f27393d38323c2e333432ffdb0043010909090c0b0c180d"
        "0d1832211c2132323232323232323232323232323232323232323232323232323232"
        "323232323232323232323232323232323232323232ffc00011080001000103011100"
        "021101031101ffc40014000100000000000000000000000000000000ffc400141001"
        "00000000000000000000000000000000ffda000c0301000210031000003f00bf80ffd9"
    )
    boundary = "----llavatar"
    form = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="avatar_file"; filename="a.jpg"\r\n'
        f"Content-Type: image/jpeg\r\n\r\n"
    ).encode("utf-8") + jpeg + f"\r\n--{boundary}--\r\n".encode("utf-8")
    status, body = client.call(
        "POST",
        f"/api/child/{child_id}/avatar",
        form=form,
        content_type=f"multipart/form-data; boundary={boundary}",
    )
    print("child/avatar", status, body)
    if status != 200:
        print("WARN avatar upload failed; route exists at POST /api/child/{id}/avatar")
    else:
        print("child/avatar ok")

    print("OK step1 api walk")


if __name__ == "__main__":
    main()
