# Makes the one-file preview: the launcher's page with its fonts inside it and the stand-in program before its script.
import base64, sys
import os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'installer')
s = open(f'{root}/launcher.html').read()
for name in ('outfit', 'figtree'):
    data = base64.b64encode(open(f'{root}/fonts/{name}.woff2', 'rb').read()).decode()
    old = f'url("/font/{name}.woff2")'
    assert s.count(old) == 1, name
    s = s.replace(old, f'url("data:font/woff2;base64,{data}")')
s = s.replace('{{LAUNCHER_VERSION}}', '1.9.4').replace('{{LAUNCHER_COMMIT}}', '765c3fb')
demo = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'demo.js')).read()
marker = '  <script>\n    const $ = (id) => document.getElementById(id);'
assert s.count(marker) == 1
s = s.replace(marker, '  <script>\n' + demo + '  </script>\n' + marker)
title = '<title>Nirnside Launcher</title>'
assert s.count(title) == 1
s = s.replace(title, '<title>Nirnside launcher preview</title>\n  <meta name="claude:search" content="A working preview of the new Nirnside launcher window: a night sky with a turning orrery whose outer ring fills as an install or update runs, a headline, a what is new panel and one large button. A strip at the top switches between a normal start, an update, a first install and an error. Dark, animated, a game-launcher style start screen." />')
open(sys.argv[1], 'w').write(s)
print(len(s))
