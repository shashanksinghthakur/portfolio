# X campaign portfolio

Public portfolio of X campaign work for Covalent, GPUNET, and Avitus.

- Live site (after DNS): https://portfolio.wolfitis.xyz
- GitHub Pages URL: https://shashanksinghthakur.github.io/portfolio/

Open `index.html` to choose a company. The site is static HTML, CSS, and JS and works offline once cloned.

## Updating the site

Edits are made in the build source (`src/` in this repo, or `/workspace/portfolio-src` on the build machine), then regenerated and copied into the repo root:

1. Edit templates, CSS, or JS in `src/`.
2. Run `src/build.py` (it reads company data from `/workspace/<company>/` and writes a full site to `/workspace/portfolio-site/`).
3. Produce a lite copy if needed, then copy the generated pages, `css/`, `js/`, `data/`, `fonts/`, and `media/` into this repo root. Leave `CNAME`, `.nojekyll`, `README.md`, and `src/` in place.
4. Commit and push to `main`:

```bash
cd /workspace/portfolio-repo
git add -A
git status
git commit -m "Update portfolio site"
git push origin main
```

GitHub Pages publishes from the `main` branch root. The site usually updates within a minute or two.

## Custom domain

Point a CNAME record for host `portfolio` on `wolfitis.xyz` at `shashanksinghthakur.github.io`. HTTPS can be enforced in the repo's Pages settings after the DNS record has propagated.
