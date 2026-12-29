# First Brick

Build your own house in the browser. Pick your land, then place every room, wall, door, window, roof, piece of furniture and garden item yourself. No install, no account, no server.

- **Land**: flat plot, hillside, riverside, beach, village, city street, coffee estate or lakeside, in Indian plot sizes (30 × 40 ft up to a farm house).
- **Build**: rooms (with a front door if you like), walls, low walls, compound walls, railings, fences, glass and jaali walls; doors, double doors, arches, glass doors, windows, windows with grills, long windows, jaali windows and ventilators; pitched, hipped, sloping, flat terrace and pergola roofs; verandahs, balconies and courtyards; stairs and up to four floors. Copy a whole floor to the one above in one tap.
- **Details**: sunshades over outside windows and doors, ridge tiles, stone cladding, Chettinad checks, terracotta and mosaic floors.
- **Furnish**: over 95 items for the living room, bedroom, kitchen, bath, pooja room, garden and festivals, from a ceiling fan, a steel almirah and a bunk bed to a tractor, an auto rickshaw, a hammock and a cow. Move, turn, copy, recolour and delete anything.
- **Festivals**: Diwali, Christmas, Sankranti, Onam and Eid. One tap puts string lights on every outside wall and roof edge, a toran, wreath, garland or lantern over every outside door, and diyas, sugarcane, lamps or lanterns beside them. Place kandils, rangoli, kolam, pookalam, a Christmas tree and more.
- **Celebrate**: night falls, the lights twinkle, fireworks burst over the house and flower pots spark at the gate, with sound.
- **Controls**: a one-thumb view pad on screen (drag the knob to turn and tilt, hold + or − to zoom, switch it to move the view, tap the house to reset), arrow keys and + / − on a laptop, plus the usual drag and pinch.
- **Weather**: clear, cloudy or monsoon rain with thunder and lightning, and a time-lapse that plays the whole day.
- **Look**: a sky that changes from sunrise to sunset to a starry night, glowing lamps and windows after dark, cut-away walls, view from above, double tap to look closer, and walk inside.
- **Photo mode**: hides the buttons, lets you pick the time of day, and saves a picture with your house's name on it.
- **Goals**: 13 small goals for new builders.
- **Saves** in the player's own browser, with several houses (each with a small picture) and file download.

## Smooth on any device

Rendering only happens when something changes (only a celebration and rain draw every frame). Each house is drawn with a handful of merged meshes. Edges are smoothed on every device, walls are softly shaded toward the floor, and a soft shadow sits under the house when real shadows are off. On High and Ultra the sky lights and reflects off marble, brass, glass and water. Quality starts light and steps up only when the device keeps a smooth frame rate, and steps down if it gets slow. Players can also pick a level in Menu, Picture quality.

## Run it on your computer

Plain HTML and JavaScript with no build step. It needs a local server because browsers block modules opened as files:

```
npx serve .
```

## Files

| File | What it does |
| --- | --- |
| `src/catalog.js` | Materials, wall kinds, doors and windows, roofs, land, items |
| `src/state.js` | The house as data, building actions, undo and saving |
| `src/geom.js` | Fast geometry building and merging |
| `src/house.js` | Turns the house data into meshes |
| `src/world.js` | Renderer, camera, light, sky, land, night glows, fireworks and adaptive quality |
| `src/app.js` | Tools, touch and mouse, menus, walking, celebrating and photo mode |
| `src/proc.js` | Pictures drawn in the browser: tiles, stone, rangoli, kolam, pookalam, glows, sun, moon, clouds |
| `src/sound.js` | Small sounds made with Web Audio, no sound files |
| `src/goals.js` | Goals for new builders |
