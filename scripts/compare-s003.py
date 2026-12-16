from pathlib import Path

html = Path(
    r"D:\Programming\Little Lights\Docs\module1-handoff\steps\01-flow1a-create-account\s003-your-email.html"
).read_text(encoding="utf-8")
code = Path(
    r"D:\Programming\Little Lights\product-mobile-frontend\src\features\onboarding\auth-screens.tsx"
).read_text(encoding="utf-8")
tf = Path(
    r"D:\Programming\Little Lights\product-mobile-frontend\src\components\ui\text-field.tsx"
).read_text(encoding="utf-8")
btn = Path(
    r"D:\Programming\Little Lights\product-mobile-frontend\src\components\ui\button.tsx"
).read_text(encoding="utf-8")

print("=== design HTML presence ===")
for label, needle in [
    ("band 196", "height:196px"),
    ("img top -62", "top:-62px"),
    ("img 390x520", "width:390px;height:520px"),
    ("fade 88 to #F7E6CB", "height:88px"),
    ("spacer 82", "height:82px"),
    ("title 30/36", "font-size:30px;line-height:36px"),
    ("field block mt 26", "margin-top:26px"),
    ("field height 56 (f8)", ".f8{height:56px"),
    ("abovekb footer", "abovekb"),
    ("warm gradient start", "#F6E2C2"),
    ("What's your email?", "What's your email?"),
    ("Send code", "Send code"),
]:
    print(("OK" if needle in html else "MISS"), label)

print("\n=== code vs design ===")
checks = [
    ("band=196", "band={196}" in code),
    ("House top -62", "top={-62}" in code),
    ("fade 88", "fade={88}" in code),
    ("fadeTo #F7E6CB", 'fadeTo="#F7E6CB"' in code),
    ("spacer band-114 (=82)", "band - 114" in code),
    ("gradient #F6E2C2", "#F6E2C2" in code),
    ("title What's your email?", "What's your email?" in code),
    ("sub copy", "We'll send you a 6-digit code to sign in. There's no password to remember." in code),
    ("Send code sticky", "Send code" in code and "KeyboardStickyView" in code),
    ("Email label", 'label="Email"' in code),
    ("clear X", "close-x-filled-circle" in code),
]
for label, ok in checks:
    print(("OK" if ok else "MISS"), label)

print("\n=== likely diffs ===")
if "minHeight: multiline ? 96 : 54" in tf:
    print("DIFF TextField height 54 vs design f8 56")
if "height: 56" in btn or "md: 56" in btn:
    print("OK Button height 56")
# AuthBody title marginTop 14 — design has margin-top:14 after spacer
if "marginTop: 14" in code:
    print("OK title marginTop 14")
# design field border-radius 16 — TextField uses 16
if "borderRadius: multiline ? 18 : 16" in tf:
    print("OK field radius 16")
# caret/selection accent
if "selectionColor={parent.color.accent}" in tf:
    print("OK accent caret")
