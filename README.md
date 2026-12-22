# Overlap

Slide across the day to find a meeting time that suits every city.

**Try it:** https://oma-afox.github.io/arthur-fox-consulting/experiments/overlap/

## How it works

Add cities, pick a date and drag the slider. The best time is the one that is kindest to whoever has it worst. Daylight saving is handled by the browser. The cities, date and time are kept in the page address, so you can share it.

## Files

Plain HTML, CSS and JavaScript. There is nothing to install or build.

- `zones.js`: the time zone sums and the best-time choice, with tests in `zones.test.mjs`.
- `main.js`: the page.

## Run it

```bash
npx serve .
node --test
```

## Publishing

This repo has no website of its own. [arthur-fox-consulting](https://github.com/OMA-AFOX/arthur-fox-consulting) copies the `main` branch into `/experiments/overlap/` when it is deployed, so changes here go live the next time that site is published. Keep links relative.

## Next

This is a first version. Ideas for making it better:

- Set your own working hours for each city
- Add to calendar
- Drag anywhere on the strips
