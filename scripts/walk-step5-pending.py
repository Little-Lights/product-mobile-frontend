"""Create two pending invites for the visual walk. Reuses the step-5 parent."""
from __future__ import annotations

import importlib.util
import secrets
from pathlib import Path

spec = importlib.util.spec_from_file_location("walk", Path(__file__).with_name("walk-step5.py"))
assert spec and spec.loader
walk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(walk)

parent = walk.Client()
email = "step5.parent.433b69@example.com"
walk.plant(email, walk.CODE)
status, _body = parent.call("POST", "/api/auth/email/verify", {"email": email, "code": walk.CODE})
print("signin", status)
guest = f"step5.view.{secrets.token_hex(2)}@example.com"
status, sent = parent.call(
    "POST",
    "/api/child/invitations",
    {"email": guest, "role": "FAMILY", "child_id": 8, "label": "Auntie"},
)
code = walk.invite_code(sent["id"])
status, school = parent.call(
    "POST",
    "/api/child/invitations",
    {"email": f"school.{guest}", "role": "SCHOOL", "child_id": 8, "label": "Class"},
)
school_code = walk.invite_code(school["id"])
print("FAMILY", code)
print("SCHOOL", school_code)
print("GUEST", guest)
