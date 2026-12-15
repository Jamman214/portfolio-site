# portfolio-site

Source for [joshgt.dev](https://joshgt.dev): a single static page, no build step.

## Run locally

The page loads ES modules and a texture, so it needs to be served over HTTP rather than opened as a file:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Files

- `index.html`: the page, with its styles inline
- `common.js`: theme toggle (remembered per browser), card tilt, avatar wiring
- `avatar.js`: the 3D figure, built with [three.js](https://threejs.org) (loaded from a CDN) from `skin.png`
- `favicon.png`, `josh_turner_cv.pdf`: tab icon and the downloadable CV
