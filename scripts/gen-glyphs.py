from pathlib import Path

src = Path(r"D:\Programming\Little Lights\product-mobile-frontend\assets\icons")
out = Path(r"D:\Programming\Little Lights\product-mobile-frontend\src\components\ui\glyphs.ts")
files = sorted(src.glob("*.svg"))
lines = [
    "/** Generated from assets/icons. Do not edit by hand. */",
    "",
    "export const glyphXml = {",
]
names: list[str] = []
for f in files:
    xml = f.read_text(encoding="utf-8").strip()
    xml = xml.replace('style="flex:none;display:block;"', "")
    xml = xml.replace("\\", "\\\\").replace("'", "\\'")
    lines.append(f"  '{f.stem}': '{xml}',")
    names.append(f.stem)
lines.append("} as const;")
lines.append("")
lines.append("export type IconName = keyof typeof glyphXml;")
lines.append("")
lines.append("export const iconNames = [")
for n in names:
    lines.append(f"  '{n}',")
lines.append("] as const satisfies readonly IconName[];")
lines.append("")
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines) + "\n", encoding="utf-8")
print(len(names), "glyphs ->", out)
