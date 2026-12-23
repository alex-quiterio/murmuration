// Who flies, where, and who hunts them. Each bird here is known to murmurate. Each has its own way of flying, given as
// settings for the flock model in core/flock.c, and each place has its own air, hunters, light and music.
export const BIRDS = {
  starling: {
    name: 'Starling', latin: 'Sturnus vulgaris', home: 'marsh', art: 0, size: 1,
    line: 'The classic. Rolls into its turns, glides between bursts, and pours into the reeds at dark.',
    length: 21, weight: 80, turn: 'bird by bird',
    spacing: .93, hy: 62, ring: .20, set: { V0: 12, floor: 16, ceil: 125, range: 135, air: 1.05, coh: 1.7, edgec: 4.6, ali: 15, copy: .34, mass: 7.5, sep: 21, beat: 9.2, glide: 1, lag: .058, lim: 19, rollr: 8.5, vlo: 6.5, vhi: 21, veer: 0, jink: 0, wheel: 0 },
  },
  dunlin: {
    name: 'Dunlin', latin: 'Calidris alpina', home: 'flats', art: 1, size: .94,
    line: 'Fast, low and tight. White below and brown above, so the whole flock flashes as it rolls.',
    length: 18, weight: 48, turn: 'about three times faster than reflexes',
    spacing: .82, hy: 27, ring: .24, set: { V0: 15.5, floor: 0, ceil: 80, range: 112, air: .75, coh: 1.8, edgec: 5.2, ali: 19, copy: .42, mass: 8.5, sep: 22, beat: 12.5, glide: 0, lag: .012, lim: 27, rollr: 13, vlo: 9, vhi: 26, veer: 0, jink: 0, wheel: 0 },
  },
  budgie: {
    name: 'Budgerigar', latin: 'Melopsittacus undulatus', home: 'desert', art: 2, size: .86,
    line: 'Quick and never still. Jinks without warning, and always dodges to the right.',
    length: 18, weight: 30, turn: 'bird by bird, with sudden jinks',
    spacing: .88, hy: 46, ring: .24, set: { V0: 11.4, floor: 10, ceil: 175, range: 118, air: 1.25, coh: 1.6, edgec: 4.1, ali: 14, copy: .34, mass: 8, sep: 25, beat: 12.5, glide: .7, lag: .05, lim: 26, rollr: 12.5, vlo: 5.5, vhi: 21, veer: .45, jink: .004, wheel: 0 },
  },
  quelea: {
    name: 'Red-billed quelea', latin: 'Quelea quelea', home: 'savanna', art: 3, size: .68,
    line: 'The most numerous wild bird on Earth. The flock rolls like smoke: the back keeps climbing over the front.',
    length: 12, weight: 19, turn: 'as a rolling wave',
    spacing: .42, hy: 38, ring: .22, set: { V0: 10.8, floor: 10, ceil: 130, range: 125, air: .95, coh: 1.4, edgec: 4.0, ali: 15.5, copy: .36, mass: 8.5, sep: 27, beat: 16, glide: .3, lag: .045, lim: 22, rollr: 11, vlo: 5.5, vhi: 19, veer: 0, jink: 0, wheel: .2 },
  },
};
// R: how wide it circles, H: height above or below the flock while it waits, tries: how often it comes round again before it climbs away
export const HUNTERS = {
  peregrine: { name: 'Peregrine', short: 'Falcon', key: 'peregrine', n: 1, R: 105, H: [58], sp: 25, dive: 15, k: 3.4, m: 60, tries: 1, gap: 0, size: 2.6, art: 0, warn: 'A peregrine. Stay in the crowd.', watch: 'A peregrine. Watch the dark waves run ahead of it.', how: 'It stoops from above.' },
  merlin: { name: 'Merlin', short: 'Merlin', key: 'merlin', n: 1, R: 118, H: [-14], sp: 22, dive: 6, k: 4.4, m: 46, tries: 4, gap: 0, size: 1.55, art: 1, warn: 'A merlin, low and behind you. It wants the bird that falls out of line.', watch: 'A merlin. It comes in low and keeps coming.', how: 'It chases low and does not let go.' },
  blackfalcon: { name: 'Black falcons', short: 'Falcons', key: 'blackfalcon', n: 2, R: 112, H: [-18, 62], sp: 24, dive: 13, k: 3.3, m: 56, tries: 1, gap: 1.7, size: 2.7, art: 2, warn: 'Two black falcons. One flushes, the other waits above.', watch: 'Black falcons, one low and one high.', how: 'They hunt as a pair, one low, one high.' },
  lanner: { name: 'Lanner falcons', short: 'Falcons', key: 'lanner', n: 2, R: 128, H: [4, 20], sp: 24, dive: 9, k: 3.8, m: 54, tries: 2, gap: .5, size: 2.5, art: 3, warn: 'Two lanners, level with you, from both sides.', watch: 'Lanner falcons. They cut straight through the middle.', how: 'They cut through level, from both sides.' },
};
export const PLACES = {
  marsh: { name: 'Ham Wall, Somerset', short: 'Somerset marsh', hunter: 'peregrine', song: 'marsh', air: 'Still winter air', el: [3.4, -5], start: 1.1, sunset: 16 * 60 + 5, perHour: 6.75, set: { landy: 1.9 }, roost: [298, -18, 40], shot: 84, night: 'Too dark to fly. One by one they drop into the reeds.' },
  flats: { name: 'The Wash, Norfolk', short: 'Tidal flats', hunter: 'merlin', song: 'flats', air: 'Wind off the sea, in gusts', el: [3.0, -5], start: .35, sunset: 15 * 60 + 43, perHour: 6.23, set: { windx: 4.6, windz: -3.2, gust: 1, landy: .25 }, roost: [60, 40, 16], fall: 2.4, shot: 78, night: 'Too dark to fly. They settle along the tide line, shoulder to shoulder.' },
  desert: { name: 'West MacDonnell Ranges, Australia', short: 'Desert waterhole', hunter: 'blackfalcon', song: 'desert', air: 'Hot ground, strong thermals', el: [6, -5], start: 4.6, sunset: 19 * 60 + 25, perHour: 12.5, set: { landy: 1.2 }, roost: [52, 52, 34], shot: 52, night: 'Too dark to fly. They come down by the water, all at once.', warm: [[-62, -40, 36, 6.5], [62, 74, 32, 5.5], [78, -66, 40, 6]] },
  savanna: { name: 'Tsavo West, Kenya', short: 'Savanna', hunter: 'lanner', song: 'sea', air: 'Dust, and the last warm air of the day', el: [5, -5], start: 2.4, sunset: 18 * 60 + 34, perHour: 13.75, set: { landy: 1.6 }, roost: [-70, 70, 30], shot: 76, night: 'Too dark to fly. They pour into the thorn trees.', warm: [[66, -48, 38, 4.2], [-24, 88, 34, 3.8]] },
};
