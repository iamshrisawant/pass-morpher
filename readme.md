# pass-morpher

A tiny offline tool that morphs a phrase you can remember into strong password candidates.

No backend, no accounts, no analytics, no network requests. Everything runs in your browser, and your phrase and generated passwords are never stored.

## Use it

- Open `index.html` directly in any modern browser.
- Or install the hosted PWA at https://iamshrisawant.github.io/pass-morpher/.
- Or download `pass-morpher.html` from a release for a single-file offline copy.

On a phone, open the hosted app and use "Add to Home Screen". It works offline after the first visit.

## How it works

- Type a base phrase; two or more words work best.
- Pick a preset: which lookalike groups get substituted.
- Pick a policy: minimum/maximum length, required character classes, banned characters.
- Up to five deterministic candidates are shown, ranked by estimated strength, each with a hint describing how it was built.
- Edit any suggestion inline if it replaces more than you like: strength and policy compliance update as you type, and Copy always copies your edited version.

The same phrase, preset, and policy always produce the same suggestions.

A preset is a list of visual-similarity groups, e.g. `s, S, 5, $` or `1, I, l`. Characters are ranked lowercase, uppercase, digit, symbol, and the engine only swaps toward a stronger member - so `s` can become `$` or `5`, but `$` never becomes `s`. Matching is exact, so `I` can map to `1` while `i` maps to `!`.

A policy is a list of rules such as minimum length, required character classes, or banned characters. Both presets and policies are fully editable in the Customize panel.

## Privacy

- All logic runs client-side; the app makes no network requests.
- Presets and policies are saved in localStorage; phrases and passwords never are.
- Exported preset JSON reveals your substitution style - keep it private.
- This is a generator, not a password manager. Store the passwords you keep somewhere safe, like a password manager.

## Development

Requirements: bash, `gjs` for tests, `awk` for the build, and Python 3 with Pillow only for regenerating icons.

- Run tests: `./tests/run.sh`
- Build: `./scripts/build.sh` - outputs `dist/site/` (the installable PWA) and `dist/pass-morpher.html` (single file)
- Regenerate icons: `python3 scripts/make-icons.py`
- Deploy: push to `main`; `.github/workflows/deploy.yml` publishes `dist/site` to GitHub Pages (enable Pages with "GitHub Actions" as the source in the repo settings).

The service worker uses network-first caching with an offline fallback, so installed clients pick up new releases automatically on their next visit - no manual cache version bumps needed.

The runtime has no dependencies: `index.html`, `style.css`, and `app.js` are the whole app.

## License

MIT
