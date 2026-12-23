# How the art was made

The finished files are already in `web/data`, so you only need this folder to change the birds, trees, reeds, skies or land. These are working scripts. Run them from the top folder of the repo.

You need Python 3 with `numpy`, `scipy`, `pillow` and `requests`, plus Blender's `bpy` module for the scripts in `blender/`. Make the scratch folders first: `mkdir -p art/out art/map/out`.

## Land (`map/`)

- `terrain.py` downloads the elevation around Ham Wall.
- `land.py` turns the map extracts in `map/osm/` into the ground masks, tree positions and hills of the marsh.
- `species.py` decides which tree grows where.
- `ranges.py` and `kili.py` make the hills of the other three places.
- `blobs.py` packs the tables in `bin/` into the scripts the page loads.

## Birds, trees and reeds (`blender/`)

- `bird.py` builds the bird in three levels of detail and saves `starling.blend`.
- `trees.py` grows the winter trees and photographs them from all sides. `packtrees.py` packs the pictures.
- `twigs.py` makes the detailed trees nearest the camera. It reads `trees2.py`, a later version of `trees.py` that also grew trees 6 to 9. That version isn't in this repo yet, so `twigs.py` doesn't run on its own.
- `reeds.py` does the same for the reeds, with `packtuft.py`.

## Skies (`sky/`)

- `sky.cpp` renders the atmosphere tables and the cloud panoramas.
- `pack.py` turns them into the files the page loads. `view.py` and `crop.py` are for checking the result.
