# qobuz-wide

Opens the Qobuz web player in windows narrower than 1024px, such as an in-car browser, by rendering it in a wider frame and scaling it down.

Unofficial and not affiliated with Qobuz. No player code is stored here: the page loads it from Qobuz, and you need your own Qobuz subscription. Sign-in happens on qobuz.com.

- `version.json` holds the current player script path. A scheduled workflow updates it.
- `sw.js` keeps the player's files and public catalogue answers on the device, so the page opens faster. These pages themselves are always checked for a newer version.
- `fonts/` and `icons.svg` hold substitute icons built from [Material Icons](https://github.com/google/material-design-icons) (Apache License 2.0), remapped to the character codes and names the player uses.
