# How the code is organised

```
src/                  everything that ships
  manifest.json
  lib/                shared by the background script, pages and popup
    state.js          saved state: defaults, loading, what it means right now
    sites.js          cleaning up and matching site addresses
    history.js        reading the last 7 days
    format.js         times and counts as text
    colour-bars.js    the colour allowance chart
  background/         the only place that changes saved data
    rules.js          what is allowed: sites, breaks, lock, settings
    store.js          runs changes one at a time and saves them
    visits.js         counts visits and time
    icons.js          toolbar icon of each tab
    main.js           connects browser events to the files above
  content/            runs inside web pages
    effects.js        builds the CSS
    recolour.js       turns the page's own colours gray, and dark for Dark page
    dark-page.js      finds out whether a page is already dark
    pause-screen.js   the pause screen
    time-tracking.js  counts time and visits
    main.js           applies the effects and reacts to changes
  popup/  options/  welcome/
tests/                run with npm test
docs/                 this file, and the website (index.html, style.css, demo.js, images/)
store-assets/         images for the store listing and README
```

## How a change travels

```
popup / options / welcome           web page (content/)
        | message                        | message
        v                                v
     background/main.js -> store.js + rules.js, or visits.js
                              |
                              v
                       storage.local
                              |
        +---- storage.onChanged ---------+
        v                                v
   pages redraw                 page effects update
```

## Decisions worth keeping

- **Only the background script writes.** The popup and pages send messages, so they cannot get around the focus lock or the daily allowance.
- **Rules are plain functions.** `rules.js` takes a state and a time and changes that state. It does not touch the browser, so it is easy to test.
- **Changes are queued.** Two quick clicks cannot overwrite each other.
- **Times are saved, not counted down.** The background script can be stopped at any moment. `settle()` applies whatever ran out in the meantime.
- **Gray goes on the parts, not the page.** Pictures and controls get a filter each, and `recolour.js` changes the other colours once. Firefox can reuse what it drew for a small filtered element while scrolling. A page filter, a blend layer and a `backdrop-filter` layer all took almost 4 times the GPU time of a page without effects (Firefox 151, Intel graphics). Only "Gray the whole page" still pays for that. See `buildCSS()`.
- **A colour is never changed twice.** Elements inherit colours that were already flipped or grayed. `recolour.js` remembers what it gave out and what it was before, in `originals`. Anything that needs the page's own colour, like `detectDarkPage()`, has to go through `originalColour()`.

## Plain scripts share one scope

There are no modules or bundler. Files loaded together see each other's names, so the order in `manifest.json` and in each HTML page matters: `lib/` first, `main.js` last. Add new files there too. A name can only be declared once among files that load together.

## Things that must not change

- The add-on ID in `manifest.json`. Firefox would treat a new ID as a different extension, and people would stop getting updates.
- The names of saved settings in `lib/state.js`, unless `migrate()` in `store.js` converts the old ones.
