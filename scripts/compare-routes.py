import json
import re
import urllib.request
from pathlib import Path

raw = urllib.request.urlopen("http://127.0.0.1:8000/openapi.json", timeout=10).read()
spec = json.loads(raw)
ops = []
for path, methods in spec.get("paths", {}).items():
    for m in methods:
        if m.lower() in {"get", "post", "put", "patch", "delete"}:
            ops.append(f"{m.upper()} {path}")
text = Path("src/api/ROUTES.ts").read_text(encoding="utf-8")
ours = re.findall(r"method: '(GET|POST|PATCH|PUT|DELETE)', path: '([^']+)'", text)
print("openapi_count", len(ops))
print("routes_ts", len(ours))
open_set = set(ops)
print("--- ROUTES.ts not in openapi ---")
for method, path in ours:
    if f"{method} {path}" not in open_set:
        print(method, path)
