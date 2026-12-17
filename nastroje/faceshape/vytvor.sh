cd /tmp/mp && python3 exp.py >/dev/null && python3 - <<'P'
import json
d=json.load(open('/tmp/mp/plus.json'))
open('/home/claude/maskaneboplacka/src/plus-data.js','w').write("// Anatomická hlava pro Faceshape: body na hlavě MakeHuman (CC0 1.0, static.makehumancommunity.org) a jejich posuny pro jednotlivé tvary a výrazy.\n// n: jména bodů, p: klidová poloha v mm (pravá půlka), d: posuny [největší posun v mm, base64 Int8 po třech na bod]\nexport const HEAD = "+json.dumps(d,separators=(',',':'))+";\n")
P
