# Family Christmas Card

Play it: https://animanathome.github.io/family-christmas-card/

Standalone Interactive export from Mabel. Every push to `main` builds and deploys to GitHub Pages (`.github/workflows/pages.yml`).

## Run locally

```bash
pnpm install
pnpm dev
```

## Production build

```bash
pnpm build
pnpm preview
```

The generated `src/block/` tree contains the compiled Interactive modules and bundled Runtime kit
dependencies while retaining the authored module paths. Babylon packages are installed from npm.
The original Block store source and configuration are preserved under `workspace/`; media
dependencies are local under `public/assets/`.

Re-export after changing the Interactive in the Engine editor. Editing `workspace/` alone does not
regenerate `src/block/`.
