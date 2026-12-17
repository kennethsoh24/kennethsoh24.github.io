#!/usr/bin/env python3
"""Builds the public release page (chess/release/) from the beta: same code, release flag on.
The flag turns on the playbook's first-run polish: positioning line, Quick match, Pure / Fantasy mode
(fantasy unrated, low traps by default), intro once, system language, Share, debug tools and BETA tag hidden."""
import pathlib, re
root = pathlib.Path(__file__).resolve().parents[1]
import sys
if (root / 'release/FROZEN').exists() and '--bugfix' not in sys.argv:   # Release 1.0 is frozen: rebuilding it is a deliberate bug-fix step
    sys.exit('release is frozen (chess/release/FROZEN): run with --bugfix for a 1.0 bug fix; new work goes to chess/beta11/')
s = (root / 'beta/index.html').read_text()
POS = 'Gear up. Watch your step.'
URL = 'https://kennethsoh24.github.io/chess/release/'
def rep(a, b):
    global s
    assert s.count(a) == 1, a
    s = s.replace(a, b)
BUILD = re.search(r"window\.CF_BUILD = '(\d+)'", s).group(1)   # the single source of the build number
VER = '1.0'   # the public release line (frozen: bug fixes only)
rep("<script>window.CF_RELEASE = false; window.CF_VER = 'Beta';</script>", f"<script>window.CF_RELEASE = true; window.CF_VER = 'Release {VER}';</script>")
rep('<title>Chess Fantasia BETA</title>', '<title>Chess Fantasia — Mecha Chess Roguelite</title>')
rep('<base href="../">   <!-- the beta shares the main game\'s assets, engine and models -->', '<base href="../">   <!-- the release shares the main game\'s assets, engine and models -->')
s = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{POS} Mecha chess roguelite: every piece transforms into a mech, the board sets traps, and a 10-floor Tower tests your army. Free on phone and desktop.">', s, count=1)
rep('<meta property="og:image" content="assets/keyart.jpg">',
    f'<meta property="og:title" content="Chess Fantasia — Mecha Chess Roguelite">\n<meta property="og:description" content="{POS}">\n'
    f'<meta property="og:type" content="website">\n<meta property="og:url" content="{URL}">\n'
    '<meta property="og:image" content="https://kennethsoh24.github.io/chess/assets/keyart.jpg">\n<meta name="twitter:card" content="summary_large_image">')
rep('<span class="not-dc">Every piece transforms.</span>', f'<span class="not-dc">{POS}</span>')
(root / 'release/index.html').write_text(s)
(root / 'beta/version.txt').write_text(BUILD + '\n')
(root / 'release/version.txt').write_text(BUILD + '\n')
print('release', VER, 'built from beta build', BUILD)
