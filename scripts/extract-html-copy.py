from pathlib import Path
import re
import sys

base = Path(sys.argv[1])
for p in sorted(base.glob("*.html")):
    html = p.read_text(encoding="utf-8")
    body = re.sub(r"<style[\s\S]*?</style>", "", html)
    body = re.sub(r"<script[\s\S]*?</script>", "", body)
    m = re.search(r'<div class="screen"[\s\S]*', body)
    chunk = m.group(0) if m else body[-8000:]
    text = re.sub(r"<br\s*/?>", "\n", chunk)
    text = re.sub(r"</(div|p|h1|h2|h3|span|button|li)>", "\n", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n", text)
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    print("===", p.name, "===")
    for ln in lines[:100]:
        print(ln)
    print()
