# First Brick

A set of 3D building games that run in the browser. No install, no account, no server.

- **Design a home**: draw rooms on up to three floors, on a flat plot, a hillside or a riverbank. Furnish it, change the light, walk inside.
- **House rescue**: clear, wash, repair and furnish a ruin.
- **Guest house**: build rooms, a cafe and a shop, open the doors, earn stars.
- **My town**: roads, homes, shops, services and people.
- **Crane rush**: stack storeys before dark.
- **Brick by brick**: hold the button and raise your house by hand.

## Run it on your computer

It is plain HTML and JavaScript with no build step, but it needs a local server because browsers block modules opened as files:

```
npx serve .
```

## Files

| File | What it does |
| --- | --- |
| `plan.js` | Rooms, walls, stairs, sites, ready-made homes, saving |
| `build.js` | Turns a plan into bricks, windows, roofs and floors |
| `kit.js` | Furniture and automatic furnishing |
| `view.js` | Light, sky, water, trees, camera effects |
| `main.js` | Tools, menus, walking, construction |
| `rescue.js`, `inn.js`, `town.js`, `crane.js`, `people.js` | The other games |

Progress is saved in the player's own browser. See `CREDITS.md` for models, trees and fonts.
