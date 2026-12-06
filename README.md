# Dorn documentation site

The site publishes at [dorn-project.github.io/docs/](https://dorn-project.github.io/docs/).
Edit the content in [dorn-project/dorn](https://github.com/dorn-project/dorn/tree/main/docs),
not in this repository.

Build with Node.js 24 and a Git version that supports SHA-256 repositories.
By default, the build shallow-fetches Dorn's `main` and records the exact commit
in its page-source links. Set `DORN_REF` to a branch, full ref, or commit to
build another revision, or set `DORN_PATH` to a local Dorn checkout to preview edits.

After building, `npm run preview` serves the static site under `/docs/`.
`npm test` checks the build's links, search, and basic accessibility in Chromium.
The GitHub Pages workflow also rebuilds daily from Dorn's current `main`;
no cross-repository credentials or copy of the Markdown are needed.