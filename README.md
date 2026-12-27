<p align="center"><img src="src/icons/icon-128.svg" alt="" width="88" height="88" /></p>

<h1 align="center">Grayscale Manager</h1>

<p align="center">Keeps distracting sites gray, with short colour breaks when you need them.</p>

<p align="center"><a href="https://addons.mozilla.org/firefox/addon/site-grayscale-manager/"><strong>Get it for Firefox</strong></a> · <a href="https://lucifer955.github.io/grayscale-manager/">Website</a></p>

![A photo site turned gray, next to the popup showing 10 minutes of colour left](store-assets/screenshot-1-always-gray.png)

Colour is part of what makes some sites hard to leave. Pick those sites and they stay gray. They still work, with less to pull you in.

## What it does

- **Always gray:** sites on your list are gray every time. Other sites are left alone.
- **Colour breaks:** give a reason, wait 10 seconds and get a few minutes of colour. The daily allowance is 15 minutes by default.
- **Pause screen:** from the fifth visit of the day, it shows your visits so far and asks before you go on.
- **Focus lock:** closes colour breaks and settings for a set time. The emergency unlock takes 5 minutes.
- **Dark page:** flips a bright site to white text on black and dims its pictures.
- **Slow to undo:** removing a site or making colour easier to get takes 30 seconds to confirm.

| Colour break | Pause screen |
| --- | --- |
| ![A colour break with 4:10 left on the clock](store-assets/screenshot-2-colour-break.png) | ![The pause screen](store-assets/screenshot-3-pause-screen.png) |

## Privacy

Nothing is sent anywhere. Your sites, settings and the last 7 days of time and visits stay in your browser, and settings has a button to clear the history. Private windows are not counted.

| Permission | Why it is needed |
| --- | --- |
| Access to all websites | You can add any site, so it has to run on all of them. Pages that are not on your list are not changed or counted. |
| `tabs` | To see the address of a tab, for the popup and the toolbar icon. |
| `storage` | To save your list, settings and history in the browser. |
| `alarms` | To end colour breaks and focus locks on time. |

## Development

It is plain JavaScript with no dependencies and no build step. You need Firefox 140 or newer, and Node.js 22 or newer for the commands.

```sh
npm start        # open Firefox with the extension loaded
npm test         # run the tests
npm run lint     # check it against the Firefox add-on rules
npm run build    # make the ZIP for addons.mozilla.org in artifacts/
```

You can also load it by hand: open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and select `src/manifest.json`.

[How the code is organised](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

[Mozilla Public License 2.0](LICENSE)
