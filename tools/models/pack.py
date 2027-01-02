"""Puts the packed monsters together: python3 pack.py folder-with-json ../../mobs-data.js"""
import json, os, sys
src, out = sys.argv[1], sys.argv[2]
d = {f[:-5]: json.load(open(os.path.join(src, f))) for f in sorted(os.listdir(src)) if f.endswith('.json')}
open(out, 'w').write("// Made by tools/models (Blender). Don't edit by hand\nwindow.MOB_DATA=" + json.dumps(d, separators=(',', ':')) + ';\n')
print(list(d), os.path.getsize(out) // 1024, 'KB')
