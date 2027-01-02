# Monster models

Each script here models one monster in Blender (`pip install bpy`), bakes its soft shade into the corners and writes it as JSON:

```
python3 wolf.py out/wolf.json          # lizard, bones, rimehorn, unraveller the same way
python3 pack.py out ../../mobs-data.js  # all of them into the file that the game loads
```

`kit.py` holds the tools they share: tubes, shells, locks of fur, crystals, and blobs that melt together into one body.
`mobs.js` puts the parts on joints and moves them.
