# First Brick

Build your own house in the browser. Pick your land, then place every room, wall, door, window, roof, piece of furniture and garden item yourself. No install, no account, no server.

- **Land**: flat plot, hillside, riverside, beach, village or city street, in Indian plot sizes (30 × 40 ft up to a farm house).
- **Build**: rooms, walls, low walls, compound walls, railings, fences, glass and jaali walls; doors, double doors, arches, glass doors, windows, jaali windows and ventilators; pitched, hipped, sloping and flat terrace roofs; verandahs, balconies and courtyards; stairs and up to four floors.
- **Furnish**: 45 items for the living room, bedroom, kitchen, bath, pooja room and garden. Move, turn, copy, recolour and delete anything.
- **Look**: day to night, cut-away walls, view from above, and walk inside.
- **Saves** in the player's own browser, with several houses and file download.

## Smooth on any device

Rendering only happens when something changes. Each house is drawn with a handful of merged meshes. Quality starts light and steps up only when the device keeps a smooth frame rate, and steps down if it gets slow. Players can also pick a level in Menu, Picture quality.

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
| `src/world.js` | Renderer, camera, light, land and adaptive quality |
| `src/app.js` | Tools, touch and mouse, menus and walking |
