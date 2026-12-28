"""Build a GitHub Pages project site without changing the local snapshot."""
import re
import shutil
from pathlib import Path

base = "/lando-norris-source"
out = Path("pages-dist")
if out.exists():
    if not (out / ".nojekyll").is_file() or not (out / "site.js").is_file():
        raise SystemExit("Unexpected pages-dist contents. Move that folder before building.")
    shutil.rmtree(out)
shutil.copytree("dist", out)
(out / ".nojekyll").touch()
assets = re.compile(r"""(?<=[\x22\x27\x60( ,])/(?=(?:media|gl|rive|vendor|renders|lite|courses)(?:/|["'])|(?:site\.css|site\.js|kinematics\.js|graphics-check\.js|helmet-view\.js|track-view\.js|contours\.svg|hero-bands\.svg)\b)""")
for path in out.rglob("*"):
    if path.suffix not in {".html", ".css", ".js"}:
        continue
    s = original = path.read_text()
    s = assets.sub(base + "/", s)
    if path.suffix == ".html":
        s = re.sub(r'href="/(calendar|off-track|on-track|partnerships)/?(?=["#?])',
                   'href="' + base + r'/\1/', s)
        s = s.replace('href="/"', f'href="{base}/"')
        s = s.replace("</head>", '<meta name="robots" content="noindex,nofollow"></head>')
        s = s.replace("</body>", '<a href="https://github.com/Headhunterz01/lando-norris-source" target="_blank" rel="noopener" data-taxi-ignore style="position:fixed;bottom:max(6px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:2147483647;background:#111d;color:#fff;font:11px/1.5 Arial,sans-serif;padding:2px 8px;border-radius:10px;white-space:nowrap">Unofficial study ↗</a></body>')
    if path.name == "site.js":
        s = re.sub(r"(?<=', ')/(?=(?:calendar/|off-track/|on-track/|partnerships/)?')", base + "/", s)
        s = s.replace(" ? '/' : '/'+route();", f" ? '{base}/' : '{base}/'+route()+'/';")
    if path.name == "motion.js":
        s = s.replace('pathname==="/', 'pathname==="' + base + '/')
        s = s.replace(r'pathname.replace(/\/$/,"")||"/",Q=document.querySelectorAll("a")',
                      r'pathname.replace(/\/?$/,"/"),Q=document.querySelectorAll("a")')
    if s != original:
        path.write_text(s)
