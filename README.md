# First Brick

Build your own house in the browser. Pick your land, then place every room, wall, door, window, roof, piece of furniture and garden item yourself. No install, no account, no server.

- **Land**: flat plot, hillside, riverside, beach, village, city street, coffee estate or lakeside, in Indian plot sizes (30 × 40 ft up to a farm house).
- **Build**: rooms (with a front door if you like), walls, low walls, compound walls, railings, fences, glass and jaali walls; doors, double doors, arches, glass doors, windows, windows with grills, long windows, jaali windows and ventilators; pitched, hipped, sloping, flat terrace and pergola roofs; verandahs, balconies and courtyards; stairs and up to four floors. Copy a whole floor to the one above in one tap.
- **Details**: sunshades over outside windows and doors, ridge tiles, stone cladding, Chettinad checks, terracotta and mosaic floors.
- **Furnish**: over 95 items for the living room, bedroom, kitchen, bath, pooja room, garden and festivals, from a ceiling fan, a steel almirah and a bunk bed to a tractor, an auto rickshaw, a hammock and a cow. Move, turn, copy, recolour and delete anything.
- **Festivals**: Diwali, Christmas, Sankranti, Onam and Eid. One tap puts string lights on every outside wall and roof edge, a toran, wreath, garland or lantern over every outside door, and diyas, sugarcane, lamps or lanterns beside them. Place kandils, rangoli, kolam, pookalam, a Christmas tree and more.
- **Celebrate**: night falls, the lights twinkle, fireworks burst over the house and flower pots spark at the gate, with sound.
- **Clouds, particles and reflections**: soft volumetric-looking clouds (Balanced and up, High and up on phones), pollen drifting in the sun and fireflies at night (where leaves move), and screen space reflections on shiny floors and water (Ultra on computers).
- **Watch it being built**: hold the button to build your house step by step, from white blueprint lines to the poured slab, brick walls, the roof, plaster and tile, then the furnished home. It plays after Describe your home, or from Look, Show.
- **Render**: in Photo mode, the Dollhouse view or Look, Show. It traces real bouncing light for a few seconds (three-gpu-pathtracer) and saves a still picture. Light quality and up.
- **Walk inside, room by room**: rooms are named from what is in them (Bedroom, Kitchen, Bathroom) and you can step straight into one.
- **Dollhouse view**: lifts the roof and upper floors off so you look down into the rooms, in soft studio light on a cream base, with a slider for the light by time of day, turning slowly until you touch it. It opens at the end of Watch it being built, or from Look, Show.
- **Clear screen**: the options panel folds down to just the tabs (tap the handle or the open tab), the side rail is slim and see-through with extra buttons behind a More button, and the eye button hides everything for a clear view.
- **Controls**: a slim rail of buttons on the right edge: drone view straight down, cut-away, zoom in and out, reset, four small arrows that slide the house up, down, left or right on the screen, and a small knob that turns the view gently (in drone view it moves the map). Arrow keys and + / − on a laptop, plus the usual drag and pinch.
- **Weather**: clear, cloudy or monsoon rain with thunder and lightning, and a time-lapse that plays the whole day.
- **Look**: a sky that changes from sunrise to sunset to a starry night, glowing lamps and windows after dark, cut-away walls, drone view, double tap to look closer, walk inside, and a Quality row (Auto, Lightest to Ultra).
- **Describe your home**: type what you want ("3BHK Kerala style house with a pooja room and a car near the beach") and it is built for you: bedrooms with their own bathrooms, living, dining, kitchen, pooja, study, home theatre, utility, guest bath, floors and stairs, verandah and balcony, style, wall colour, floor, roof, furniture and garden pieces, the land and a festival. It reads the words it knows, with no AI service, and everything it builds can be changed.
- **Himalayas**: a mountain meadow with Himalayan pines, boulders, snowy peaks all around and mountain haze.
- **Land and nature**: rounded trees with curved trunks (leafy, coffee-estate oak or coconut palm by site), rolling ground with greener and drier patches and worn earth near the plot, thousands of grass blades with wild flowers.
- **Photo mode**: hides the buttons, lets you pick the time of day, and saves a picture with your house's name on it.
- **Goals**: 13 small goals for new builders.
- **Saves** in the player's own browser, with several houses (each with a small picture) and file download.

## Smooth on any device

Rendering only happens when something changes (only a celebration and rain draw every frame). Each house is drawn with a handful of merged meshes. Edges are smoothed on every device, walls are softly shaded toward the floor, and a soft shadow sits under the house when real shadows are off. On High and Ultra the sky lights and reflects off marble, brass, glass and water. Quality starts light and steps up only when the device keeps a smooth frame rate, and steps down if it gets slow. On High and Ultra there is also a soft glow on lights, leaves and grass that sway in the wind, rippling reflective water, and warm lamps in the biggest rooms after dark. From Light up, brick, wooden floors, the lawn and water use real photographed textures, Mangalore and clay roofs are laid with rows of real curved tiles, and the sofa, armchair, chair, potted plant and garden trees are real 3D models (see CREDITS.md). From Light up there is a real atmospheric sky (sunlight scattering), shiny-or-matt materials with depth maps, real shadows, timber rafters under the eaves, and soft contact shadows under furniture and along the foot of every wall. From Balanced up, light and reflections come from real photographed skies (CC0 HDRIs) that change with the time of day, and Ultra (and High on a computer) adds soft shading in corners and under furniture. Plain walls and stone floors get a fine plaster or stone grain from Light up, real shadows start at Light, and Balanced adds shiny marble, brass and glass with reflections. Players can also pick a level in Menu, Picture quality.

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
| `src/world.js` | Renderer, camera, light, sky, land, night glows, fireworks, glow (bloom) and adaptive quality |
| `src/describe.js` | Reads a description and builds the house from it |
| `src/nature.js` | Rounded trees and palms, and the wind that sways their leaves |
| `src/app.js` | Tools, touch and mouse, menus, walking, celebrating and photo mode |
| `src/proc.js` | Pictures drawn in the browser: tiles, stone, rangoli, kolam, pookalam, glows, sun, moon, clouds |
| `src/sound.js` | Small sounds made with Web Audio, no sound files |
| `src/goals.js` | Goals for new builders |
