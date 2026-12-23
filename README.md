# Murmuration Simulator

**Birds of a feather.** Fly as one of ten thousand birds at sunset, then pull back and steer the whole flock. It runs in your browser.

**[Fly it here](https://alex-quiterio.github.io/murmuration/)**

![Ten thousand starlings over a marsh at sunset](docs/whole-flock.jpg)

## Four birds, four places

| Bird | Place | Hunter | How it differs |
| --- | --- | --- | --- |
| Starling | Ham Wall, Somerset | Peregrine | Rolls into its turns, glides between bursts |
| Dunlin | The Wash, Norfolk | Merlin | Fast, low and tight; passes a turn on faster than it could react |
| Budgerigar | West MacDonnell Ranges, Australia | Two black falcons | Jinks without warning, dodges to the right |
| Red-billed quelea | Tsavo West, Kenya | Two lanner falcons | The flock rolls forward like smoke |

![A starling banking over the marsh](docs/one-bird.jpg)

## How to fly

You start as one bird. For the first five seconds you just fly.

1. **Get in the ring.** A blue ring shows where your seven nearest birds are heading, and it slides away whenever they turn. Steer until your bird is inside.
2. **Reach full coherence.** While you stay inside, the ring fills with gold and the wings, light and music fall into step.
3. **Lead.** Press and hold, and the flock goes where you steer. Leading spends the gold.
4. **Let go to follow.** The ring moves with the seven again, and staying inside fills it back up. Drift out, or stop steering, and you lose coherence.

Hunters turn up on their own every minute or two, after a ten second warning. They take birds that are alone at the edge, so stay in the crowd.

## Controls

| | Mouse and keyboard | Phone and tablet |
| --- | --- | --- |
| Steer your bird | Move the mouse, arrow keys or WASD | Drag |
| Lead | Hold the mouse button or the space bar | Hold the Lead button |
| Go from one bird to the whole flock | Scroll, or drag the scale on the right | Pinch in; spread two fingers to come back |
| Turn the flock | Stroke across the birds | Stroke across the birds |
| Draw the flock in | Press and hold, or hold the space bar | Press and hold |
| Look around | Right-drag | |

On a phone, the hunter, time of day, birds, sound and help are behind the menu button at the top right.

**Keys:** `1` one bird, `7` your neighbours, `0` everyone, `Tab` swap, `F` hunter, `B` birds, `M` the working, `X` sound, `C` hide the controls, `H` help.

## Run it yourself

You need [Node](https://nodejs.org) 20.11 or later.

```sh
npm start            # serves web/ at http://localhost:8000, nothing to install
```

To build the small, cacheable version for a website:

```sh
npm install
npm run build                                      # writes dist/
npm run preview                                    # serves dist/ at http://localhost:8000
npm run build -- https://example.com/some/folder   # for a real address, folder included
```

`dist/` is plain static files. Any host will do.

Every push to `main` builds the site and deploys it to GitHub Pages (`.github/workflows/pages.yml`).

## How it works

- **The flock** is C compiled to WebAssembly with SIMD (`core/flock.c`). Every 50 ms or so each bird finds its seven nearest neighbours, feels the pull of the group, and may take up a neighbour's change of mind. Sixty times a second it flies, and it can only turn by rolling first.
- **The picture** is WebGL through three.js, with custom shaders for the birds, reeds, water, ground and sky.
- **The music** is made live in the browser. Each of your seven neighbours is one voice in the chord. There are no recordings.
- **The places** start from real map and elevation data. Birds, trees and reeds were made in Blender by script. The skies come from a small atmosphere and cloud renderer.

![A budgerigar over the Australian desert](docs/pick-budgerigar.jpg)

### What is real

- Seven neighbours by rank, whatever the distance: Ballerini et al., 2008
- Flight and social forces: Hildenbrandt, Carere and Hemelrijk, 2010
- How turns travel: Attanasi et al., 2014
- Alarm waves: Procaccini et al., 2011
- Dunlin passing a turn on faster than their reflexes: Potts, 1984
- Budgerigars dodging right: Schiffner et al., 2016

The remaining settings are estimates for each bird. The music and the wings beating in time around you are inventions.

## What is where

| Folder | What it holds |
| --- | --- |
| `web/` | The page itself. Works as it is, with no build step |
| `core/` | The flock in C. `npm run flock` recompiles it (needs `clang` with the wasm32 target, and `lld`) |
| `tools/` | Local server, website build, and tests that run the flock without pictures, such as `node tools/kindtest.mjs dunlin` |
| `static/` | Icons, share image and 404 page for the website build |
| `art/` | Scripts and data behind the birds, trees, reeds, skies and land. See [art/README.md](art/README.md) |

## Credits

Built with Claude Opus 5.6. Map data © OpenStreetMap contributors. Other data, code and fonts are listed in [CREDITS.md](CREDITS.md).

## License

[MIT](LICENSE) for the code and original art. The map data, elevation data, three.js and the font keep their own terms, listed in [CREDITS.md](CREDITS.md).
