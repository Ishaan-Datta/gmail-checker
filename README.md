# Gmail Checker

An editable WXT project extracted from the Firefox package for Checker Plus for
Gmail 36.4. The JavaScript remains in its original classic-script form so its
shared globals and load order can be modified incrementally without an up-front
rewrite.

Only the English locale is retained. Mozilla package signatures, recommendation
metadata, and the packaged copyright marker are not part of the source tree.

## Development

Enter the Nix development shell. It installs the locked Bun dependencies and
provides the Firefox binary used by WXT:

```sh
nix develop "path:."
```

Start Firefox with the development extension installed and Gmail open:

```sh
bun run dev
```

Other useful commands:

```sh
bun run build
bun run lint:firefox
bun run zip:firefox
```

Build output is written to `.output/firefox-mv3`. WXT reloads the temporary
extension as files change during `bun run dev`.

## Structure

- `public/*.html` contains the original extension pages. They deliberately stay
  outside Vite's entrypoint bundling so classic scripts retain their original
  global scope and loading order.
- `public/js/` contains the original extension scripts.
- `public/css/`, `public/images/`, `public/lib/`, and `public/sounds/` contain
  runtime assets at their original URLs.
- `public/_locales/en/` contains the English messages used by the generated
  manifest.
- `wxt.config.ts` contains the Firefox MV3 manifest and preserves the original
  background-script order with a final manifest-generation hook.

The signed `checkergmail.xpi` file is only the local extraction input and is
ignored by Git.

## Planned Changes

- Remove the long-time-user message and sharing prompts.
- Add dark mode and revise the UI styling.
- Improve transitions and animation smoothness.
