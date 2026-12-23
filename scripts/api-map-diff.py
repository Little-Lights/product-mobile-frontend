"""Compare notable api-map.md routes against product-backend routers."""
from __future__ import annotations

import re
from pathlib import Path

root = Path(r"D:\Programming\Little Lights\product-backend\routers")
paths: set[str] = set()
for path in root.glob("*.py"):
    text = path.read_text(encoding="utf-8")
    match = re.search(r'APIRouter\(prefix="([^"]+)"', text)
    prefix = match.group(1) if match else ""
    for found in re.finditer(r"""@router\.(get|post|put|patch|delete)\(\s*['"]([^'"]*)""", text, re.I):
        paths.add(f"{found.group(1).upper()} {prefix}{found.group(2)}")

candidates = [
    "POST /api/auth/email/start",
    "POST /api/auth/email/verify",
    "GET /api/auth/user/me",
    "POST /api/auth/logout",
    "POST /api/auth/logout-all",
    "POST /api/auth/refresh",
    "POST /api/auth/consent",
    "GET /api/auth/consent",
    "POST /api/auth/setup-complete",
    "PATCH /api/auth/profile/update",
    "POST /api/auth/child-mode",
    "GET /api/auth/child-mode",
    "POST /api/auth/child-mode/exit",
    "GET /api/auth/child-pin",
    "POST /api/auth/child-pin",
    "POST /api/auth/child-pin/verify",
    "POST /api/auth/child-pin/reset/start",
    "POST /api/auth/child-pin/forgot/start",
    "POST /api/checkin/feelings",
    "POST /api/learning/steps/{step_id}/view",
    "POST /api/learning/schedule/bulk",
    "GET /api/child/",
    "POST /api/child/",
    "PATCH /api/child/{child_id}/people/{member_id}",
    "DELETE /api/child/{child_id}/people/{member_id}",
    "PATCH /api/child/family/members/{member_id}",
    "DELETE /api/child/family/members/{member_id}",
    "GET /api/child/invitations/preview",
]

print("MISSING_OR_RENAMED")
for item in candidates:
    if item not in paths:
        print(item)

print("\nPIN_AND_CHILD_MODE")
for item in sorted(p for p in paths if "child-pin" in p or "child-mode" in p):
    print(item)
