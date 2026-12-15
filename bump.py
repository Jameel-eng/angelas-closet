# Stamp a new build id on every local file reference so phones load fresh copies.
# Run before each publish:  python3 bump.py
import re, time, pathlib
B = time.strftime('%Y%m%d%H%M%S')
root = pathlib.Path(__file__).parent
for p in [root/'index.html', *root.glob('js/*.js')]:
    s = p.read_text()
    s = re.sub(r"""((?:from |src=|href=)["'](?:\./|js/|css/)[\w./-]+?\.(?:js|css))(?:\?v=\w+)?(["'])""", rf"\1?v={B}\2", s)
    s = re.sub(r"const BUILD = '\w*';", f"const BUILD = '{B}';", s)
    p.write_text(s)
(root/'version.txt').write_text(B + '\n')
print(B)
