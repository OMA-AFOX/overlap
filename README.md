# Overlap

Find a meeting time that suits every city, on a globe that shows who is awake.

**Try it:** https://afox.im/experiments/overlap/

## How it works

Add cities, pick a date and drag along the day. The globe shows where it is light and dark at that moment. Each city can have its own working hours, and the best time is the one that is kindest to whoever has it worst. Send the result as a calendar file or a Google Calendar link. Each city shows when it’s light, and a line sums up how much of the world is asleep. Daylight saving is handled by the browser. The cities, date and time are kept in the page address, so you can share it.

## Files

HTML, CSS and JavaScript. There is nothing to install or build.

- `zones.js`: the time zone sums, the best-time choice, the position of the sun and the calendar invite, with tests in `zones.test.mjs`.
- `globe.js`: the 3D globe.
- `places.js`: 427 cities, from the public time zone database, and the land dots, from [Natural Earth](https://www.naturalearthdata.com) (public domain).
- `main.js`: the page.
- `vendor/three.js`: a cut-down build of [three.js](https://threejs.org) (MIT licence).

## Run it

```bash
npx serve .
node --test
```

## Publishing

This repo has no website of its own. [arthur-fox-consulting](https://github.com/OMA-AFOX/arthur-fox-consulting) copies the `main` branch into `/experiments/overlap/` when it is deployed, so changes here go live the next time that site is published. Keep links relative.

## Next

Ideas for making it better:

- Public holidays
- Several dates at once
- Smaller towns
