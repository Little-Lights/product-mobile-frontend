"""Walk Step 0 session routes against the local backend (cookie jar)."""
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

# Read pepper from backend .env without printing it.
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
EMAIL = f"step0.walk.{secrets.token_hex(3)}@example.com"
CODE = "424242"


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

    def call(self, method: str, path: str, body: dict | None = None) -> tuple[int, object]:
        data = None
        headers = {"Accept": "application/json"}
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
        try:
            with self.opener.open(req, timeout=15) as res:
                raw = res.read().decode("utf-8")
                return res.status, json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            raw = e.read().decode("utf-8")
            try:
                payload = json.loads(raw) if raw else None
            except json.JSONDecodeError:
                payload = raw
            return e.code, payload


def main() -> None:
    plant_otp()
    c = Client()

    status, body = c.call("GET", "/api/auth/user/me")
    print("1 me-unsigned", status, "ok" if status == 401 else body)

    status, body = c.call("POST", "/api/auth/email/verify", {"email": EMAIL, "code": CODE, "name": "Walk Tester"})
    print("2 verify", status, "ok" if status == 200 and isinstance(body, dict) and "user" in body else body)
    if status != 200:
        sys.exit(1)

    status, body = c.call("GET", "/api/auth/user/me")
    print("3 me-signed", status, "ok" if status == 200 else body)

    status, body = c.call("GET", "/api/child/")
    kids = body.get("children") if isinstance(body, dict) else None
    print("4 children", status, "count", len(kids) if isinstance(kids, list) else body)
    if status == 200 and isinstance(kids, list) and len(kids) == 0:
        print("5 route-hint setup/about")
    elif status == 200:
        print("5 route-hint tabs/today")

    status, body = c.call("POST", "/api/auth/logout")
    print("6 logout", status, "ok" if status == 200 else body)

    status, body = c.call("GET", "/api/auth/user/me")
    print("7 me-after-logout", status, "ok" if status == 401 else body)

    cookies = [c.name for c in c.jar]
    print("8 cookies-seen", cookies)


if __name__ == "__main__":
    main()
