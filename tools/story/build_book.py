"""story/*.txt -> src/story/book.js (lo que se lee en el juego)"""

import json, os, re, glob

os.chdir(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
L = {}
for f in sorted(glob.glob('story/libro_*.txt')) + ['story/nombres.txt']:
    for b in open(f).read().split('@@ ')[1:]:
        id, t = b.split('\n', 1)
        L[id.strip()] = [p.strip() for p in t.strip().split('\n\n')]
open('src/story/book.js', 'w').write(
    '// El Libro de Horas completo. Lo genera tools/story/build_book.py desde story/.\nexport const LIBRO = '
    + json.dumps(L, ensure_ascii=False, indent=0)
    + ';\n'
)
print({k: sum(len(p.split()) for p in v) for k, v in L.items()})
