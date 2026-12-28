# Fret

A tuner and chord trainer for guitar, built as an iPhone PWA.

- **Tuner**: chromatic, auto-detects the string; tap a string to lock onto it.
- **Chords**: 31 chords (open, power, sevenths, sus, barre) with finger diagrams.
  - **Check strum**: strum once; it estimates which strings are wrong.
  - **String by string**: pluck each string when asked; exact per-finger feedback
    ("Your middle finger is on fret 1. Move it toward the body to fret 2.").

## Security & privacy

- **Zero runtime dependencies.** No npm packages, no CDN, no trackers. Pitch detection is
  YIN (de Cheveigné & Kawahara, 2002), chord analysis is a plain FFT, all in `js/`.
- **Nothing leaves the phone.** Mic audio is analysed in memory and discarded. The CSP
  (`default-src 'none'; connect-src 'self'`) means the page cannot send data anywhere, even
  if something went wrong.
- The mic is released whenever the app goes to the background. Tap "Mic on" to stop it.
- `_headers` sets strict security headers on Netlify / Cloudflare Pages.

## Run locally (desktop)

    npm run serve        # http://localhost:8080
    npm test             # synthetic-audio tests for the detectors

## Put it on your iPhone

The mic only works over HTTPS. Easiest options (all free, static hosting):

1. **Netlify Drop**: drag this folder onto https://app.netlify.com/drop
2. **Cloudflare Pages** or **GitHub Pages**: push this folder, publish the root.

Then on the iPhone: open the URL in Safari → Share → **Add to Home Screen**.

Tips: play through an amp near the phone, or pluck an unplugged electric close to the mic.
Tune first: chord checks assume standard tuning.

## Changing the look

All colours and the font are tokens at the top of `css/style.css`.

## Adding things later

- Chords: `js/chords-data.js` (shape strings like `'x32010'`).
- Songs / play-along: add a view in `index.html`, a module in `js/`, and a tab in `nav.tabs`.
  `analyzer.js` and `listen.js` are reusable for checking chord changes in time.
- After changing files, bump `CACHE` in `sw.js` so installed copies update.
