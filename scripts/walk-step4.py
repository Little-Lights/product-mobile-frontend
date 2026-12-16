"""Walk Step 4 login API calls against the local backend (cookie jar)."""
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
RETURNING = f"step4.return.{secrets.token_hex(3)}@example.com"
FRESH = f"step4.fresh.{secrets.token_hex(3)}@example.com"


def hash_code(email: str, code: str) -> str:
    message = f"{email}:{code}".encode("utf-8")
    return hmac.new(pepper.encode("utf-8"), message, hashlib.sha256).hexdigest()


def plant(email: str, code: str, *, expired: bool = False) -> None:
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
        created = now - timedelta(minutes=11) if expired else now
        expires = now - timedelta(minutes=1) if expired else now + timedelta(minutes=10)
        db.add(
            VerificationOTP(
                email=email,
                otp=secrets.token_urlsafe(8)[:10],
                is_used=True,
                purpose="sign_in",
                code_hash=hash_code(email, code),
                attempts=0,
                created_at=created,
                expires_at=expires,
            )
        )
        db.commit()
        print("otp-planted", "expired" if expired else "live", email)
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


def expect(label: str, status: int, body: object, code: str | None = None, new_user: bool | None = None) -> None:
    print(label, status, body)
    if not isinstance(body, dict):
        print("FAIL", label)
        sys.exit(1)
    if code is not None and body.get("code") != code:
        print("FAIL", label, "code", body.get("code"))
        sys.exit(1)
    if new_user is not None and body.get("is_new_user") is not new_user:
        print("FAIL", label, "is_new_user", body.get("is_new_user"))
        sys.exit(1)


def main() -> None:
    client = Client()
    status, body = client.call("POST", "/api/auth/email/start", {"email": RETURNING, "intent": "login"})
    print("email/start with intent", status, body)

    plant(RETURNING, CODE)
    status, body = client.call("POST", "/api/auth/email/verify", {"email": RETURNING, "code": "000000"})
    expect("wrong_code", status, body, code="wrong_code")

    plant(RETURNING, CODE, expired=True)
    status, body = client.call("POST", "/api/auth/email/verify", {"email": RETURNING, "code": CODE})
    expect("code_expired", status, body, code="code_expired")

    plant(RETURNING, CODE)
    status, body = client.call("POST", "/api/auth/email/verify", {"email": RETURNING, "code": CODE})
    expect("first verify", status, body, new_user=True)

    client.call("POST", "/api/auth/logout")
    plant(RETURNING, CODE)
    again = Client()
    status, body = again.call("POST", "/api/auth/email/verify", {"email": RETURNING, "code": CODE})
    expect("returning verify", status, body, new_user=False)

    fresh = Client()
    plant(FRESH, CODE)
    status, body = fresh.call("POST", "/api/auth/email/verify", {"email": FRESH, "code": CODE})
    expect("fresh verify", status, body, new_user=True)
    print("OK step4 api walk")
    print("RETURNING", RETURNING)
    print("FRESH", FRESH)


if __name__ == "__main__":
    main()
